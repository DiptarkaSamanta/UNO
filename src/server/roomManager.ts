import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import { decideBotMove, decideBotWild4Challenge, shouldBotCatchUno } from '../game/bot.ts';
import { getCardFace, getOppositeSide, getPartnerIndex, startNewRound } from '../game/engine.ts';
import type {
  ClientGameAction,
  ClientWsMessage,
  GameSoundCue,
  RoomMatchSettings,
  RoomPublicLobby,
  RoomSeatInfo,
  RoomSeatMode,
  ServerWsMessage,
} from '../game/multiplayerTypes.ts';
import {
  applyCardPlayReducer,
  callUnoReducer,
  cancelFlexChoiceReducer,
  cancelTargetPlayReducer,
  cancelWildPlayReducer,
  catchUnoReducer,
  executeDrawCardReducer,
  flexChoiceReducer,
  keepDrawnCardReducer,
  playDrawnCardReducer,
  selectTargetPlayerReducer,
  selectWildColorReducer,
  sortHandReducer,
  wild4ChallengeDecisionReducer,
} from '../game/reducer.ts';
import { PARTNER_QUICK_SIGNALS } from '../game/types.ts';
import type {
  AvatarId,
  BotDifficulty,
  GameSpeed,
  GameState,
  LobbySettings,
  PartnerSignalKind,
  SeatConfig,
  UnoCard,
} from '../game/types.ts';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEFAULT_BOT_NAMES = ['Elena', 'Marcus', 'Priya', 'Devon', 'Sora', 'Lucas'];
const DEFAULT_AVATARS: AvatarId[] = ['ace', 'nova', 'leo', 'maya', 'kai', 'zara', 'robo', 'fox'];

const BOT_DELAY_MS: Record<GameSpeed, number> = {
  relaxed: 1200,
  normal: 800,
  fast: 450,
};

interface InternalSeat {
  seatIndex: number;
  mode: RoomSeatMode;
  token: string | null;
  ws: WebSocket | null;
  connected: boolean;
  name: string;
  avatar: AvatarId;
  difficulty: BotDifficulty;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

interface RoomInstance {
  code: string;
  hostSeatIndex: number;
  status: 'LOBBY' | 'IN_GAME';
  settings: RoomMatchSettings;
  seats: InternalSeat[];
  gameState: GameState | null;
  pendingBotSignals: Record<number, PartnerSignalKind>;
  botTimer: ReturnType<typeof setTimeout> | null;
  catchUnoTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

interface ClientBinding {
  roomCode: string;
  seatIndex: number;
}

function makeRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      const idx = crypto.randomInt(0, ROOM_CODE_CHARS.length);
      code += ROOM_CODE_CHARS[idx];
    }
    if (!existing.has(code)) return code;
  }
  return `U${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function makeToken(): string {
  return crypto.randomUUID();
}

function sanitizeCardHidden(id: string): UnoCard {
  return {
    id,
    color: 'black',
    value: '0',
    points: 0,
    discardTilt: 0,
    discardOffsetX: 0,
    discardOffsetY: 0,
  };
}

function sanitizeCardForFlipOpponent(card: UnoCard, visibleSide: 'light' | 'dark'): UnoCard {
  const face = getCardFace(card, visibleSide);
  if (visibleSide === 'dark') {
    return {
      id: card.id,
      color: 'black',
      value: '0',
      points: 0,
      darkFace: { ...face },
      discardTilt: card.discardTilt,
      discardOffsetX: card.discardOffsetX,
      discardOffsetY: card.discardOffsetY,
    };
  }
  return {
    id: card.id,
    color: face.color,
    value: face.value,
    points: face.points,
    discardTilt: card.discardTilt,
    discardOffsetX: card.discardOffsetX,
    discardOffsetY: card.discardOffsetY,
  };
}

function sanitizeGameStateForSeat(state: GameState, seatIndex: number): GameState {
  const isRoundOver = state.phase === 'ROUND_OVER' || state.phase === 'MATCH_OVER';
  const partnerIdx = getPartnerIndex(seatIndex, state.gameMode, state.players.length);
  const oppositeSide = getOppositeSide(state.activeSide);

  const sanitizedPlayers = state.players.map((player, idx) => {
    const canSeeFullHand =
      isRoundOver ||
      idx === seatIndex ||
      (state.gameMode === 'teams2v2' && partnerIdx === idx);

    if (canSeeFullHand) {
      return player;
    }

    if (state.gameMode === 'flip') {
      return {
        ...player,
        hand: player.hand.map((c) => sanitizeCardForFlipOpponent(c, oppositeSide)),
      };
    }

    return {
      ...player,
      hand: player.hand.map((_, cIdx) => sanitizeCardHidden(`hidden-${idx}-${cIdx}`)),
    };
  });

  const sanitizedDrawPile = state.drawPile.map((_, i) => sanitizeCardHidden(`deck-${i}`));

  return {
    ...state,
    viewingPlayerIndex: seatIndex,
    players: sanitizedPlayers,
    drawPile: sanitizedDrawPile,
    pendingWild4BluffInfo: null,
    wild4Challenge: state.wild4Challenge
      ? { ...state.wild4Challenge, matchingCardsHeld: [] }
      : null,
  };
}

export class RoomManager {
  private rooms = new Map<string, RoomInstance>();
  private clients = new Map<WebSocket, ClientBinding>();

  private send(ws: WebSocket | null, payload: ServerWsMessage): void {
    if (!ws || ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify(payload));
  }

  private sendError(ws: WebSocket, message: string, fatal = false): void {
    this.send(ws, { type: 'room:error', message, fatal });
  }

  private getEffectiveCount(settings: RoomMatchSettings): 2 | 3 | 4 {
    return settings.gameMode === 'teams2v2' ? 4 : settings.playerCount;
  }

  private buildPublicLobby(room: RoomInstance): RoomPublicLobby {
    const count = this.getEffectiveCount(room.settings);
    const is2v2 = room.settings.gameMode === 'teams2v2';
    const seats: RoomSeatInfo[] = room.seats.slice(0, count).map((s) => ({
      seatIndex: s.seatIndex,
      mode: s.mode,
      occupied: s.mode === 'bot' ? true : s.token !== null,
      connected: s.mode === 'bot' ? true : s.connected,
      isHost: s.seatIndex === room.hostSeatIndex,
      name: s.name,
      avatar: s.avatar,
      difficulty: s.difficulty,
      team: is2v2 ? (s.seatIndex % 2 === 0 ? 'A' : 'B') : undefined,
    }));

    return {
      code: room.code,
      status: room.status,
      hostSeatIndex: room.hostSeatIndex,
      seats,
      settings: room.settings,
    };
  }

  private toLobbySettings(room: RoomInstance): LobbySettings {
    const count = this.getEffectiveCount(room.settings);
    const seats: SeatConfig[] = room.seats.slice(0, count).map((s) => ({
      id: `seat-${s.seatIndex + 1}`,
      name: s.name.trim() || (s.mode === 'bot' ? `Bot ${s.seatIndex + 1}` : `Player ${s.seatIndex + 1}`),
      type: s.mode,
      difficulty: s.difficulty,
      avatar: s.avatar,
    }));
    return {
      gameMode: room.settings.gameMode,
      playerCount: count,
      seats,
      allowStacking: room.settings.allowStacking,
      targetScore: room.settings.targetScore,
      gameSpeed: room.settings.gameSpeed,
      tableTheme: room.settings.tableTheme,
      colorblindSymbols: false,
      soundEnabled: true,
      reducedMotion: false,
    };
  }

  private broadcastState(room: RoomInstance, sounds?: GameSoundCue[]): void {
    const lobby = this.buildPublicLobby(room);
    for (const seat of room.seats) {
      if (seat.mode === 'human' && seat.ws && seat.ws.readyState === seat.ws.OPEN) {
        const sanitizedState = room.gameState
          ? sanitizeGameStateForSeat(room.gameState, seat.seatIndex)
          : null;
        this.send(seat.ws, {
          type: 'room:state',
          lobby,
          gameState: sanitizedState,
          mySeatIndex: seat.seatIndex,
          sounds,
        });
      }
    }
  }

  private clearTimers(room: RoomInstance): void {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (room.catchUnoTimer) {
      clearTimeout(room.catchUnoTimer);
      room.catchUnoTimer = null;
    }
  }

  private scheduleBotAndUnoTimers(room: RoomInstance): void {
    this.clearTimers(room);
    if (room.status !== 'IN_GAME' || !room.gameState) return;
    const state = room.gameState;

    if (state.phase === 'PLAYING') {
      const current = state.players[state.currentPlayerIndex];
      if (current && current.type === 'bot') {
        const delay = BOT_DELAY_MS[room.settings.gameSpeed];
        room.botTimer = setTimeout(() => {
          room.botTimer = null;
          this.runBotTurn(room.code);
        }, delay);
      }

      const vulnerableIdx = state.players.findIndex(
        (p) => p.unoVulnerable && p.hand.length === 1
      );
      if (vulnerableIdx >= 0) {
        const vulnerablePlayer = state.players[vulnerableIdx];
        const watchingBots = state.players.filter((p, idx) => {
          if (idx === vulnerableIdx || p.type !== 'bot') return false;
          if (state.gameMode === 'teams2v2' && p.team === vulnerablePlayer.team) return false;
          return true;
        });
        if (watchingBots.length > 0) {
          room.catchUnoTimer = setTimeout(() => {
            room.catchUnoTimer = null;
            this.runBotCatchUno(room.code, vulnerableIdx);
          }, 1150);
        }
      }
    } else if (state.phase === 'WILD4_CHALLENGE' && state.wild4Challenge) {
      const victimIdx = state.wild4Challenge.victimIndex;
      const victim = state.players[victimIdx];
      if (victim && victim.type === 'bot') {
        const offender = state.players[state.wild4Challenge.offenderIndex];
        const delay = BOT_DELAY_MS[room.settings.gameSpeed] + 250;
        room.botTimer = setTimeout(() => {
          room.botTimer = null;
          if (room.status !== 'IN_GAME' || !room.gameState) return;
          if (room.gameState.phase !== 'WILD4_CHALLENGE' || !room.gameState.wild4Challenge) return;
          const shouldChallenge = decideBotWild4Challenge(
            victim.difficulty,
            offender?.hand.length ?? 4
          );
          const res = wild4ChallengeDecisionReducer(
            room.gameState,
            victimIdx,
            shouldChallenge,
            true
          );
          room.gameState = res.state;
          this.broadcastState(room, res.sounds);
          this.scheduleBotAndUnoTimers(room);
        }, delay);
      }
    }
  }

  private runBotTurn(code: string): void {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'IN_GAME' || !room.gameState) return;
    if (room.gameState.phase !== 'PLAYING') return;

    const botIdx = room.gameState.currentPlayerIndex;
    const activeBot = room.gameState.players[botIdx];
    if (!activeBot || activeBot.type !== 'bot') return;

    const queuedSignal = room.pendingBotSignals[botIdx] ?? null;
    delete room.pendingBotSignals[botIdx];

    const options = {
      allowStacking: room.settings.allowStacking,
      targetScore: room.settings.targetScore,
      isRemoteRoom: true,
    };

    const decision = decideBotMove(room.gameState, botIdx, queuedSignal);
    const res =
      decision.action === 'play' && decision.card
        ? applyCardPlayReducer(
            room.gameState,
            botIdx,
            decision.card,
            options,
            decision.chosenColor,
            decision.callUno,
            decision.chosenTargetIndex,
            decision.useFlex
          )
        : executeDrawCardReducer(room.gameState, botIdx, options);

    room.gameState = res.state;
    this.broadcastState(room, res.sounds);
    this.scheduleBotAndUnoTimers(room);
  }

  private runBotCatchUno(code: string, vulnerableIdx: number): void {
    const room = this.rooms.get(code);
    if (!room || room.status !== 'IN_GAME' || !room.gameState) return;
    if (room.gameState.phase !== 'PLAYING') return;

    const vulnerablePlayer = room.gameState.players[vulnerableIdx];
    if (!vulnerablePlayer || !vulnerablePlayer.unoVulnerable || vulnerablePlayer.hand.length !== 1) {
      return;
    }

    const watchingBots = room.gameState.players
      .map((p, idx) => ({ p, idx }))
      .filter(({ p, idx }) => {
        if (idx === vulnerableIdx || p.type !== 'bot') return false;
        if (room.gameState?.gameMode === 'teams2v2' && p.team === vulnerablePlayer.team) {
          return false;
        }
        return true;
      });

    if (watchingBots.length === 0) return;

    const rank: Record<BotDifficulty, number> = { casual: 0, standard: 1, sharp: 2 };
    const sharpest = watchingBots.reduce(
      (best, cur) => (rank[cur.p.difficulty] > rank[best.p.difficulty] ? cur : best),
      watchingBots[0]
    );

    if (shouldBotCatchUno(sharpest.p.difficulty)) {
      const res = catchUnoReducer(room.gameState, sharpest.idx, vulnerableIdx);
      room.gameState = res.state;
      this.broadcastState(room, res.sounds);
      this.scheduleBotAndUnoTimers(room);
    }
  }

  private scheduleRoomCleanupIfEmpty(room: RoomInstance): void {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    const anyHumanLive = room.seats.some((s) => s.mode === 'human' && s.connected);
    if (!anyHumanLive) {
      room.cleanupTimer = setTimeout(() => {
        const current = this.rooms.get(room.code);
        if (!current) return;
        const stillLive = current.seats.some((s) => s.mode === 'human' && s.connected);
        if (!stillLive) {
          this.clearTimers(current);
          for (const s of current.seats) {
            if (s.disconnectTimer) clearTimeout(s.disconnectTimer);
          }
          this.rooms.delete(current.code);
        }
      }, 15 * 60 * 1000);
    }
  }

  private detachClient(ws: WebSocket, permanentLeave: boolean): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    this.clients.delete(ws);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;
    const seat = room.seats[binding.seatIndex];
    if (!seat || seat.ws !== ws) return;

    seat.ws = null;
    seat.connected = false;

    if (room.status === 'IN_GAME' && room.gameState) {
      if (permanentLeave) {
        // Convert permanently departed player into a standard bot so the table can finish!
        seat.token = null;
        seat.mode = 'bot';
        seat.connected = true;
        room.gameState = {
          ...room.gameState,
          players: room.gameState.players.map((p, idx) =>
            idx === seat.seatIndex
              ? { ...p, type: 'bot', remoteDisconnected: false, name: `${p.name} (Bot)` }
              : p
          ),
          banner: {
            id: Date.now(),
            text: `${seat.name} left the room — Bot took over their seat`,
            accent: 'neutral',
          },
        };
        if (seat.seatIndex === room.hostSeatIndex) {
          const nextHuman = room.seats.find(
            (s) => s.seatIndex !== seat.seatIndex && s.mode === 'human' && s.token !== null
          );
          if (nextHuman) room.hostSeatIndex = nextHuman.seatIndex;
        }
        this.broadcastState(room);
        this.scheduleBotAndUnoTimers(room);
      } else {
        room.gameState = {
          ...room.gameState,
          players: room.gameState.players.map((p, idx) =>
            idx === seat.seatIndex ? { ...p, remoteDisconnected: true } : p
          ),
        };
        this.broadcastState(room);
      }
      this.scheduleRoomCleanupIfEmpty(room);
      return;
    }

    // In LOBBY
    if (permanentLeave) {
      seat.token = null;
      seat.name = `Open Seat ${seat.seatIndex + 1}`;
      if (seat.seatIndex === room.hostSeatIndex) {
        const nextHost = room.seats.find(
          (s) => s.seatIndex !== seat.seatIndex && s.mode === 'human' && s.token !== null
        );
        if (nextHost) {
          room.hostSeatIndex = nextHost.seatIndex;
        } else {
          this.clearTimers(room);
          this.rooms.delete(room.code);
          return;
        }
      }
      this.broadcastState(room);
      this.scheduleRoomCleanupIfEmpty(room);
      return;
    }

    // Temporary disconnect in lobby: keep seat reserved 35s for browser refresh
    if (seat.disconnectTimer) clearTimeout(seat.disconnectTimer);
    seat.disconnectTimer = setTimeout(() => {
      seat.disconnectTimer = null;
      if (room.status === 'LOBBY' && !seat.connected && seat.seatIndex !== room.hostSeatIndex) {
        seat.token = null;
        seat.name = `Open Seat ${seat.seatIndex + 1}`;
        this.broadcastState(room);
      }
    }, 35000);

    this.broadcastState(room);
    this.scheduleRoomCleanupIfEmpty(room);
  }

  handleDisconnect(ws: WebSocket): void {
    this.detachClient(ws, false);
  }

  handleMessage(ws: WebSocket, raw: string): void {
    let msg: ClientWsMessage;
    try {
      msg = JSON.parse(raw) as ClientWsMessage;
    } catch {
      this.sendError(ws, 'Invalid message payload.');
      return;
    }

    switch (msg.type) {
      case 'room:create':
        this.handleCreateRoom(ws, msg);
        break;
      case 'room:join':
        this.handleJoinRoom(ws, msg);
        break;
      case 'room:rejoin':
        this.handleRejoinRoom(ws, msg);
        break;
      case 'room:update_config':
        this.handleUpdateConfig(ws, msg);
        break;
      case 'room:update_me':
        this.handleUpdateMe(ws, msg);
        break;
      case 'room:switch_seat':
        this.handleSwitchSeat(ws, msg.targetSeatIndex);
        break;
      case 'room:start_game':
        this.handleStartGame(ws);
        break;
      case 'room:next_round':
        this.handleNextRound(ws);
        break;
      case 'room:new_match':
        this.handleNewMatch(ws);
        break;
      case 'room:return_to_lobby':
        this.handleReturnToLobby(ws);
        break;
      case 'room:leave':
        this.detachClient(ws, true);
        this.send(ws, { type: 'room:left' });
        break;
      case 'game:action':
        this.handleGameAction(ws, msg.action);
        break;
      default:
        break;
    }
  }

  private handleCreateRoom(
    ws: WebSocket,
    msg: Extract<ClientWsMessage, { type: 'room:create' }>
  ): void {
    this.detachClient(ws, true);

    const code = makeRoomCode(new Set(this.rooms.keys()));
    const hostToken = makeToken();
    const effectiveCount: 2 | 3 | 4 =
      msg.settings.gameMode === 'teams2v2' ? 4 : msg.settings.playerCount;

    const seats: InternalSeat[] = [0, 1, 2, 3].map((idx) => {
      if (idx === 0) {
        return {
          seatIndex: 0,
          mode: 'human',
          token: hostToken,
          ws,
          connected: true,
          name: msg.hostName.trim().slice(0, 18) || 'Host',
          avatar: msg.hostAvatar || 'ace',
          difficulty: 'standard',
          disconnectTimer: null,
        };
      }
      const reqMode: RoomSeatMode = msg.seatModes[idx] === 'bot' ? 'bot' : 'human';
      const reqDiff: BotDifficulty = msg.seatDifficulties?.[idx] ?? 'standard';
      return {
        seatIndex: idx,
        mode: reqMode,
        token: null,
        ws: null,
        connected: reqMode === 'bot',
        name:
          reqMode === 'bot'
            ? `${DEFAULT_BOT_NAMES[idx % DEFAULT_BOT_NAMES.length]}`
            : `Open Seat ${idx + 1}`,
        avatar: DEFAULT_AVATARS[idx % DEFAULT_AVATARS.length],
        difficulty: reqDiff,
        disconnectTimer: null,
      };
    });

    const room: RoomInstance = {
      code,
      hostSeatIndex: 0,
      status: 'LOBBY',
      settings: {
        ...msg.settings,
        playerCount: effectiveCount,
      },
      seats,
      gameState: null,
      pendingBotSignals: {},
      botTimer: null,
      catchUnoTimer: null,
      cleanupTimer: null,
    };

    this.rooms.set(code, room);
    this.clients.set(ws, { roomCode: code, seatIndex: 0 });

    this.send(ws, {
      type: 'room:joined',
      code,
      token: hostToken,
      mySeatIndex: 0,
      lobby: this.buildPublicLobby(room),
      gameState: null,
    });
  }

  private handleJoinRoom(
    ws: WebSocket,
    msg: Extract<ClientWsMessage, { type: 'room:join' }>
  ): void {
    const cleanCode = msg.code.trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) {
      this.sendError(ws, `Room "${cleanCode}" not found. Check the 6-character code.`, true);
      return;
    }

    // Reclaim existing seat if token matches
    if (msg.token) {
      const existingSeat = room.seats.find((s) => s.token === msg.token);
      if (existingSeat) {
        this.bindReconnectedSeat(ws, room, existingSeat);
        return;
      }
    }

    if (room.status !== 'LOBBY') {
      this.sendError(ws, `Match in room ${cleanCode} has already started.`, true);
      return;
    }

    const count = this.getEffectiveCount(room.settings);
    const openSeat = room.seats
      .slice(0, count)
      .find((s) => s.mode === 'human' && s.token === null);

    if (!openSeat) {
      this.sendError(
        ws,
        `Room ${cleanCode} is currently full. Ask the host to add a player slot or free a bot seat.`,
        true
      );
      return;
    }

    this.detachClient(ws, true);

    const token = makeToken();
    openSeat.token = token;
    openSeat.ws = ws;
    openSeat.connected = true;
    openSeat.name = msg.playerName.trim().slice(0, 18) || `Player ${openSeat.seatIndex + 1}`;
    openSeat.avatar = msg.playerAvatar || DEFAULT_AVATARS[openSeat.seatIndex % DEFAULT_AVATARS.length];
    if (openSeat.disconnectTimer) {
      clearTimeout(openSeat.disconnectTimer);
      openSeat.disconnectTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    this.clients.set(ws, { roomCode: cleanCode, seatIndex: openSeat.seatIndex });

    this.send(ws, {
      type: 'room:joined',
      code: cleanCode,
      token,
      mySeatIndex: openSeat.seatIndex,
      lobby: this.buildPublicLobby(room),
      gameState: null,
    });
    this.broadcastState(room);
  }

  private handleRejoinRoom(
    ws: WebSocket,
    msg: Extract<ClientWsMessage, { type: 'room:rejoin' }>
  ): void {
    const cleanCode = msg.code.trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) {
      this.sendError(ws, 'Previous room expired.', true);
      return;
    }
    const seat = room.seats.find((s) => s.token === msg.token);
    if (!seat) {
      this.sendError(ws, 'Session seat is no longer available.', true);
      return;
    }
    this.bindReconnectedSeat(ws, room, seat);
  }

  private bindReconnectedSeat(ws: WebSocket, room: RoomInstance, seat: InternalSeat): void {
    this.detachClient(ws, true);
    if (seat.ws && seat.ws !== ws) {
      this.clients.delete(seat.ws);
      try {
        seat.ws.close();
      } catch {
        // ignore
      }
    }
    if (seat.disconnectTimer) {
      clearTimeout(seat.disconnectTimer);
      seat.disconnectTimer = null;
    }
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    seat.ws = ws;
    seat.connected = true;
    this.clients.set(ws, { roomCode: room.code, seatIndex: seat.seatIndex });

    if (room.gameState) {
      room.gameState = {
        ...room.gameState,
        players: room.gameState.players.map((p, idx) =>
          idx === seat.seatIndex ? { ...p, remoteDisconnected: false } : p
        ),
      };
    }

    this.send(ws, {
      type: 'room:joined',
      code: room.code,
      token: seat.token!,
      mySeatIndex: seat.seatIndex,
      lobby: this.buildPublicLobby(room),
      gameState: room.gameState
        ? sanitizeGameStateForSeat(room.gameState, seat.seatIndex)
        : null,
    });
    this.broadcastState(room);
  }

  private handleUpdateConfig(
    ws: WebSocket,
    msg: Extract<ClientWsMessage, { type: 'room:update_config' }>
  ): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || binding.seatIndex !== room.hostSeatIndex || room.status !== 'LOBBY') return;

    if (msg.settings) {
      const nextMode = msg.settings.gameMode ?? room.settings.gameMode;
      const nextCount: 2 | 3 | 4 =
        nextMode === 'teams2v2'
          ? 4
          : msg.settings.playerCount ?? room.settings.playerCount;

      // If reducing player count would evict a connected friend, return an error or nudge
      const countDroppedHumans = room.seats
        .slice(nextCount)
        .some((s) => s.mode === 'human' && s.token !== null);
      if (countDroppedHumans) {
        this.sendError(ws, 'Cannot reduce player count while friends are seated in those slots.');
        return;
      }

      room.settings = {
        ...room.settings,
        ...msg.settings,
        gameMode: nextMode,
        playerCount: nextCount,
      };
    }

    if (msg.seatMode) {
      const { seatIndex, mode, difficulty } = msg.seatMode;
      const target = room.seats[seatIndex];
      if (target && seatIndex !== room.hostSeatIndex) {
        if (mode === 'bot' && target.mode === 'human' && target.token !== null) {
          this.sendError(ws, 'That seat is occupied by a joined friend.');
          return;
        }
        target.mode = mode;
        if (difficulty) target.difficulty = difficulty;
        if (mode === 'bot') {
          target.connected = true;
          target.token = null;
          target.ws = null;
          if (target.name.startsWith('Open Seat')) {
            target.name = DEFAULT_BOT_NAMES[seatIndex % DEFAULT_BOT_NAMES.length];
          }
        } else if (target.token === null) {
          target.connected = false;
          target.name = `Open Seat ${seatIndex + 1}`;
        }
      }
    }

    if (msg.fillEmptyWithBots) {
      const count = this.getEffectiveCount(room.settings);
      for (const s of room.seats.slice(0, count)) {
        if (s.mode === 'human' && s.token === null) {
          s.mode = 'bot';
          s.connected = true;
          s.name = DEFAULT_BOT_NAMES[s.seatIndex % DEFAULT_BOT_NAMES.length];
        }
      }
    }

    this.broadcastState(room);
  }

  private handleUpdateMe(
    ws: WebSocket,
    msg: Extract<ClientWsMessage, { type: 'room:update_me' }>
  ): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== 'LOBBY') return;

    const seat = room.seats[binding.seatIndex];
    if (!seat) return;
    if (msg.name !== undefined) {
      seat.name = msg.name.trim().slice(0, 18) || `Player ${seat.seatIndex + 1}`;
    }
    if (msg.avatar !== undefined) {
      seat.avatar = msg.avatar;
    }
    this.broadcastState(room);
  }

  private handleSwitchSeat(ws: WebSocket, targetSeatIndex: number): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== 'LOBBY') return;

    const count = this.getEffectiveCount(room.settings);
    if (targetSeatIndex < 0 || targetSeatIndex >= count || targetSeatIndex === binding.seatIndex) {
      return;
    }
    const fromSeat = room.seats[binding.seatIndex];
    const toSeat = room.seats[targetSeatIndex];
    if (!fromSeat || !toSeat) return;
    if (toSeat.mode !== 'human' || toSeat.token !== null) {
      this.sendError(ws, 'You can only move into an open human seat.');
      return;
    }

    // Swap player identity into target seat and leave old seat open
    toSeat.token = fromSeat.token;
    toSeat.ws = fromSeat.ws;
    toSeat.connected = true;
    toSeat.name = fromSeat.name;
    toSeat.avatar = fromSeat.avatar;

    fromSeat.token = null;
    fromSeat.ws = null;
    fromSeat.connected = false;
    fromSeat.name = `Open Seat ${fromSeat.seatIndex + 1}`;

    if (room.hostSeatIndex === fromSeat.seatIndex) {
      room.hostSeatIndex = toSeat.seatIndex;
    }
    this.clients.set(ws, { roomCode: room.code, seatIndex: toSeat.seatIndex });
    this.broadcastState(room);
  }

  private handleStartGame(ws: WebSocket): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || binding.seatIndex !== room.hostSeatIndex) return;

    const count = this.getEffectiveCount(room.settings);
    const activeSeats = room.seats.slice(0, count);
    const openHumanSeats = activeSeats.filter((s) => s.mode === 'human' && s.token === null);

    if (openHumanSeats.length > 0) {
      this.sendError(
        ws,
        `${openHumanSeats.length} human seat${openHumanSeats.length > 1 ? 's are' : ' is'} still waiting. Wait for friends to join or click "Fill Open Seats with Bots".`
      );
      return;
    }

    room.status = 'IN_GAME';
    room.pendingBotSignals = {};
    room.gameState = startNewRound(this.toLobbySettings(room), undefined, 1, 0, true);
    this.broadcastState(room, ['click']);
    this.scheduleBotAndUnoTimers(room);
  }

  private handleNextRound(ws: WebSocket): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || binding.seatIndex !== room.hostSeatIndex || !room.gameState) return;
    if (room.gameState.phase !== 'ROUND_OVER') return;

    room.pendingBotSignals = {};
    room.gameState = startNewRound(
      this.toLobbySettings(room),
      room.gameState.players,
      room.gameState.roundNumber + 1,
      room.gameState.dealerIndex + 1,
      true
    );
    this.broadcastState(room, ['click']);
    this.scheduleBotAndUnoTimers(room);
  }

  private handleNewMatch(ws: WebSocket): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || binding.seatIndex !== room.hostSeatIndex) return;

    room.pendingBotSignals = {};
    room.gameState = startNewRound(this.toLobbySettings(room), undefined, 1, 0, true);
    this.broadcastState(room, ['click']);
    this.scheduleBotAndUnoTimers(room);
  }

  private handleReturnToLobby(ws: WebSocket): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || binding.seatIndex !== room.hostSeatIndex) return;

    this.clearTimers(room);
    room.status = 'LOBBY';
    room.gameState = null;
    room.pendingBotSignals = {};
    this.broadcastState(room, ['click']);
  }

  private handleGameAction(ws: WebSocket, action: ClientGameAction): void {
    const binding = this.clients.get(ws);
    if (!binding) return;
    const room = this.rooms.get(binding.roomCode);
    if (!room || room.status !== 'IN_GAME' || !room.gameState) return;

    const seatIdx = binding.seatIndex;
    const state = room.gameState;
    const options = {
      allowStacking: room.settings.allowStacking,
      targetScore: room.settings.targetScore,
      isRemoteRoom: true,
    };

    if (action.type === 'signal') {
      const signalDef = PARTNER_QUICK_SIGNALS.find((s) => s.kind === action.kind);
      if (!signalDef) return;
      const msg = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        senderIndex: seatIdx,
        kind: action.kind,
        text: signalDef.label,
      };
      for (const s of room.seats) {
        if (s.mode === 'human' && s.ws && s.ws.readyState === s.ws.OPEN) {
          this.send(s.ws, { type: 'room:signal', signal: msg });
        }
      }
      const partnerIdx = getPartnerIndex(seatIdx, state.gameMode, state.players.length);
      if (partnerIdx !== null && state.players[partnerIdx]?.type === 'bot') {
        room.pendingBotSignals[partnerIdx] = action.kind;
        const ackText = action.kind === 'nice' ? 'Thanks!' : 'Got it!';
        setTimeout(() => {
          for (const s of room.seats) {
            if (s.mode === 'human' && s.ws && s.ws.readyState === s.ws.OPEN) {
              this.send(s.ws, {
                type: 'room:signal',
                signal: {
                  id: Date.now() + Math.floor(Math.random() * 1000),
                  senderIndex: partnerIdx,
                  kind: 'nice',
                  text: ackText,
                },
              });
            }
          }
        }, 550);
      }
      return;
    }

    let res: { state: GameState; sounds: GameSoundCue[] } | null = null;

    switch (action.type) {
      case 'play_card': {
        const card = state.players[seatIdx]?.hand.find((c) => c.id === action.cardId);
        if (!card) return;
        res = applyCardPlayReducer(state, seatIdx, card, options);
        break;
      }
      case 'draw_card':
        res = executeDrawCardReducer(state, seatIdx, options);
        break;
      case 'play_drawn':
        res = playDrawnCardReducer(state, seatIdx, options);
        break;
      case 'keep_drawn':
        res = keepDrawnCardReducer(state, seatIdx, true);
        break;
      case 'select_wild_color':
        res = selectWildColorReducer(state, seatIdx, action.color, options);
        break;
      case 'cancel_wild':
        res = cancelWildPlayReducer(state, seatIdx);
        break;
      case 'select_target':
        res = selectTargetPlayerReducer(state, seatIdx, action.targetIndex, options);
        break;
      case 'cancel_target':
        res = cancelTargetPlayReducer(state, seatIdx);
        break;
      case 'flex_choice':
        res = flexChoiceReducer(state, seatIdx, action.useFlex, options);
        break;
      case 'cancel_flex':
        res = cancelFlexChoiceReducer(state, seatIdx);
        break;
      case 'wild4_challenge':
        res = wild4ChallengeDecisionReducer(state, seatIdx, action.challengeBluff, true);
        break;
      case 'call_uno':
        res = callUnoReducer(state, seatIdx);
        break;
      case 'catch_uno':
        res = catchUnoReducer(state, seatIdx, action.targetIndex);
        break;
      case 'sort_hand':
        res = sortHandReducer(state, seatIdx);
        break;
    }

    if (!res || res.state === state) return;
    room.gameState = res.state;
    this.broadcastState(room, res.sounds);
    this.scheduleBotAndUnoTimers(room);
  }
}
