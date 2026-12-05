import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  Globe,
  Link2,
  LogOut,
  Play,
  RefreshCw,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  RoomMatchSettings,
  RoomPresetId,
  RoomPublicLobby,
  RoomSeatMode,
} from '../game/multiplayerTypes';
import unoTableFeltImg from '../assets/images/uno_table_felt_1796381733184.jpg';
import { getTableTheme, TABLE_THEMES } from '../game/themes';
import {
  AvatarId,
  BotDifficulty,
  FlipSide,
  GameMode,
  GameSpeed,
  LobbySettings,
  PlayerType,
  TargetScore,
  UnoCard,
} from '../game/types';
import { AVATAR_OPTIONS, PlayerAvatar } from './PlayerAvatar';
import { UnoCardView } from './UnoCardView';

export interface OnlineLobbyHandlers {
  connected: boolean;
  connecting: boolean;
  roomLobby: RoomPublicLobby | null;
  mySeatIndex: number | null;
  error: string | null;
  initialInviteCode: string;
  onClearError: () => void;
  onCreateRoom: (
    hostName: string,
    hostAvatar: AvatarId,
    settings: RoomMatchSettings,
    seatModes: RoomSeatMode[],
    seatDifficulties?: BotDifficulty[]
  ) => void;
  onJoinRoom: (code: string, playerName: string, playerAvatar: AvatarId) => void;
  onUpdateConfig: (patch: {
    settings?: Partial<RoomMatchSettings>;
    seatMode?: { seatIndex: number; mode: RoomSeatMode; difficulty?: BotDifficulty };
    fillEmptyWithBots?: boolean;
  }) => void;
  onUpdateMe: (patch: { name?: string; avatar?: AvatarId }) => void;
  onSwitchSeat: (targetSeatIndex: number) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

interface LobbyViewProps {
  settings: LobbySettings;
  onUpdateSettings: (next: LobbySettings) => void;
  onStartGame: () => void;
  onOpenRules: () => void;
  online?: OnlineLobbyHandlers;
}

const ROOM_PRESETS: Array<{
  id: RoomPresetId;
  label: string;
  desc: string;
  playerCount: 2 | 3 | 4;
  seatModes: RoomSeatMode[];
}> = [
  {
    id: '4_humans',
    label: '4 Friends',
    desc: '4 Humans · Separate Devices',
    playerCount: 4,
    seatModes: ['human', 'human', 'human', 'human'],
  },
  {
    id: '3_humans_1_bot',
    label: '3 Friends + 1 Bot',
    desc: '3 Humans + 1 AI Bot',
    playerCount: 4,
    seatModes: ['human', 'human', 'human', 'bot'],
  },
  {
    id: '2_humans_2_bots',
    label: '2 Friends + 2 Bots',
    desc: '2 Humans + 2 AI Bots',
    playerCount: 4,
    seatModes: ['human', 'bot', 'human', 'bot'],
  },
  {
    id: '2_humans',
    label: '2 Friends (1v1)',
    desc: '2 Humans Head-to-Head',
    playerCount: 2,
    seatModes: ['human', 'human', 'bot', 'bot'],
  },
  {
    id: '1_human_3_bots',
    label: '1 Host + 3 Bots',
    desc: 'Room with 3 Bots',
    playerCount: 4,
    seatModes: ['human', 'bot', 'bot', 'bot'],
  },
];

const CLASSIC_SHOWCASE_CARDS: Array<{ card: UnoCard; side: FlipSide }> = [
  {
    side: 'light',
    card: { id: 'show-1', color: 'red', value: '7', points: 7, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'show-2', color: 'blue', value: 'reverse', points: 20, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'show-3', color: 'yellow', value: 'draw2', points: 20, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'show-4', color: 'black', value: 'wild4', points: 50, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
];

const FLIP_SHOWCASE_CARDS: Array<{ card: UnoCard; side: FlipSide }> = [
  {
    side: 'light',
    card: { id: 'flip-show-1', color: 'red', value: 'flip', points: 20, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'flip-show-2', color: 'yellow', value: 'draw1', points: 10, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'dark',
    card: {
      id: 'flip-show-3',
      color: 'green',
      value: '5',
      points: 5,
      darkFace: { color: 'pink', value: 'draw5', points: 20 },
      discardTilt: 0,
      discardOffsetX: 0,
      discardOffsetY: 0,
    },
  },
  {
    side: 'dark',
    card: {
      id: 'flip-show-4',
      color: 'blue',
      value: '9',
      points: 9,
      darkFace: { color: 'black', value: 'wild_draw_color', points: 60 },
      discardTilt: 0,
      discardOffsetX: 0,
      discardOffsetY: 0,
    },
  },
];

const ALL_WILD_SHOWCASE_CARDS: Array<{ card: UnoCard; side: FlipSide }> = [
  {
    side: 'light',
    card: { id: 'aw-show-1', color: 'black', value: 'wild', points: 20, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'aw-show-2', color: 'black', value: 'wild_skip2', points: 50, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'aw-show-3', color: 'black', value: 'wild_targeted_draw2', points: 50, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'aw-show-4', color: 'black', value: 'wild_forced_swap', points: 50, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
];

const FLEX_SHOWCASE_CARDS: Array<{ card: UnoCard; side: FlipSide }> = [
  {
    side: 'light',
    card: { id: 'fx-show-1', color: 'red', value: '2', points: 2, flexColor: 'blue', discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'fx-show-2', color: 'green', value: '6', points: 6, powerFlip: true, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'fx-show-3', color: 'yellow', value: 'draw2', points: 20, flexAction: true, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
  {
    side: 'light',
    card: { id: 'fx-show-4', color: 'black', value: 'wild_all_flip', points: 50, discardTilt: 0, discardOffsetX: 0, discardOffsetY: 0 },
  },
];

export const LobbyView: React.FC<LobbyViewProps> = ({
  settings,
  onUpdateSettings,
  onStartGame,
  onOpenRules,
  online,
}) => {
  const [openAvatarSeat, setOpenAvatarSeat] = useState<number | null>(null);
  const [lobbyTab, setLobbyTab] = useState<'local' | 'online'>(() =>
    online?.roomLobby || online?.initialInviteCode ? 'online' : 'local'
  );
  const [onlineName, setOnlineName] = useState<string>(
    () => (settings.seats[0]?.name === 'You' ? 'Player 1' : settings.seats[0]?.name) || 'Player 1'
  );
  const [onlineAvatar, setOnlineAvatar] = useState<AvatarId>(
    () => settings.seats[0]?.avatar ?? 'ace'
  );
  const [onlineAvatarOpen, setOnlineAvatarOpen] = useState(false);
  const [joinCode, setJoinCode] = useState<string>(() => online?.initialInviteCode ?? '');
  const [selectedPreset, setSelectedPreset] = useState<RoomPresetId>('4_humans');
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (online?.roomLobby) {
      setLobbyTab('online');
    }
  }, [online?.roomLobby]);

  const activeRoom = online?.roomLobby ?? null;
  const activeModeForShowcase =
    lobbyTab === 'online' && activeRoom ? activeRoom.settings.gameMode : settings.gameMode;
  const is2v2 = activeModeForShowcase === 'teams2v2';
  const isFlip = activeModeForShowcase === 'flip';
  const isAllWild = activeModeForShowcase === 'all_wild';
  const isFlex = activeModeForShowcase === 'flex';
  const effectivePlayerCount = is2v2 ? 4 : settings.playerCount;
  const activeSeats = settings.seats.slice(0, effectivePlayerCount);
  const theme = getTableTheme(settings.tableTheme);
  const showcaseCards = isFlex
    ? FLEX_SHOWCASE_CARDS
    : isAllWild
    ? ALL_WILD_SHOWCASE_CARDS
    : isFlip
    ? FLIP_SHOWCASE_CARDS
    : CLASSIC_SHOWCASE_CARDS;

  const setGameMode = (mode: GameMode) => {
    onUpdateSettings({
      ...settings,
      gameMode: mode,
      playerCount: mode === 'teams2v2' ? 4 : settings.playerCount,
    });
  };

  const setPlayerCount = (count: 2 | 3 | 4) => {
    onUpdateSettings({ ...settings, playerCount: count });
  };

  const updateSeat = (
    index: number,
    patch: Partial<{ name: string; type: PlayerType; difficulty: BotDifficulty; avatar: AvatarId }>
  ) => {
    const nextSeats = settings.seats.map((seat, idx) =>
      idx === index ? { ...seat, ...patch } : seat
    );
    onUpdateSettings({ ...settings, seats: nextSeats });
  };

  const humanCount = activeSeats.filter((s) => s.type === 'human').length;

  const handleCopyText = async (kind: 'code' | 'link', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 2000);
    } catch {
      // Fallback ignored in restricted frames
    }
  };

  const handleCreateOnlineRoom = () => {
    if (!online) return;
    const preset = ROOM_PRESETS.find((p) => p.id === selectedPreset) ?? ROOM_PRESETS[0];
    const count: 2 | 3 | 4 =
      settings.gameMode === 'teams2v2' ? 4 : preset.playerCount;
    online.onCreateRoom(
      onlineName.trim() || 'Host',
      onlineAvatar,
      {
        gameMode: settings.gameMode,
        playerCount: count,
        allowStacking: settings.allowStacking,
        targetScore: settings.targetScore,
        gameSpeed: settings.gameSpeed,
        tableTheme: settings.tableTheme,
      },
      preset.seatModes,
      settings.seats.map((s) => s.difficulty)
    );
  };

  const handleJoinOnlineRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!online) return;
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) return;
    online.onJoinRoom(clean, onlineName.trim() || 'Friend', onlineAvatar);
  };

  const isRoomHost =
    Boolean(activeRoom) &&
    online?.mySeatIndex !== null &&
    activeRoom?.hostSeatIndex === online?.mySeatIndex;
  const openHumanCount = activeRoom
    ? activeRoom.seats.filter((s) => s.mode === 'human' && !s.occupied).length
    : 0;

  return (
    <div className="relative min-h-screen w-full overflow-y-auto text-slate-100 flex flex-col">
      {/* Table Felt Backdrop with Selected Theme */}
      <div
        className="fixed inset-0 -z-10 overflow-hidden transition-colors duration-300"
        style={{ backgroundColor: theme.baseBg }}
      >
        <img
          src={unoTableFeltImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover scale-105 transition-opacity duration-300 ${
            settings.tableTheme === 'emerald' ? 'opacity-55' : 'opacity-20 grayscale'
          }`}
        />
        <div className={`absolute inset-0 bg-gradient-to-br ${theme.lobbyGradient}`} />
      </div>

      {/* Clean 3-Zone Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-6 border-b border-white/10">
        <span className="font-display text-xl font-black tracking-tight text-white whitespace-nowrap shrink-0">
          UNO Tabletop
        </span>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            Rules &amp; Deck
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
            }
            aria-label={settings.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {settings.soundEnabled ? 'Sound On' : 'Sound Off'}
            </span>
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            if (lobbyTab === 'online' && online) {
              if (activeRoom) {
                if (isRoomHost && openHumanCount === 0) online.onStartGame();
              } else {
                handleCreateOnlineRoom();
              }
            } else {
              onStartGame();
            }
          }}
          disabled={lobbyTab === 'online' && Boolean(activeRoom) && (!isRoomHost || openHumanCount > 0)}
          className="px-4 py-2 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {lobbyTab === 'online'
            ? activeRoom
              ? isRoomHost
                ? 'Start Room'
                : `Room ${activeRoom.code}`
              : 'Create Room'
            : 'Deal Cards'}
        </button>
      </header>

      {/* Main 2-Column Lobby */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-7 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Hero Showcase */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-7">
          <div className="space-y-3.5">
            <p className="text-sm font-medium text-amber-300/90">
              {isFlex
                ? '112-Card Deck (104 Cards + 8 Power Cards) · Dual Colors & Flex Effects'
                : isAllWild
                ? '112 All-Wild Cards · No Colors or Numbers to Match'
                : isFlip
                ? '112 Double-Sided Cards · Light Side & Dark Side'
                : '108-Card Deck · Classic, 2v2, UNO Flip, All Wild, or UNO Flex'}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              {isFlex
                ? 'UNO Flex: Power Up Every Turn'
                : isAllWild
                ? 'UNO All Wild: Every Card Plays'
                : isFlip
                ? 'UNO Flip: Light & Dark Sides'
                : 'Classic UNO on a 3D Tabletop'}
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-md">
              {isFlex
                ? 'Use your Green ✓ Power Card to unlock alternate Flex colors on numbers or trigger Flex Skip, Flex Reverse, Flex Draw Two, and Wild All Flip.'
                : isAllWild
                ? 'Every single card is wild—play any card on any turn and time Wild Skip Two, Targeted Draw Two, and Forced Swap to outsmart opponents.'
                : isFlip
                ? 'Start on the Light Side, then play a Flip card to turn every hand and pile over to the fierce Dark Side with Draw Five, Skip Everyone, and Wild Draw Color.'
                : 'Play solo against adaptive bots, host local friends, team up in 2v2 partner vision mode, flip decks in UNO Flip, or unleash UNO Flex & All Wild.'}
            </p>
          </div>

          {/* Fanned 3D Card Showcase */}
          <div className="scene-3d py-3 flex items-center justify-center lg:justify-start pl-2">
            <div className="relative h-[160px] sm:h-[176px] w-[280px] sm:w-[315px]">
              {showcaseCards.map(({ card, side }, i) => {
                const angles = [-16, -5, 6, 17];
                const offsetsX = [0, 58, 118, 176];
                const offsetsY = [16, 4, 3, 15];
                return (
                  <div
                    key={card.id}
                    className="absolute top-0 transition-transform duration-200 ease-out hover:-translate-y-3"
                    style={{
                      left: `${offsetsX[i]}px`,
                      top: `${offsetsY[i]}px`,
                      transform: `rotate(${angles[i]}deg) rotateX(10deg)`,
                      zIndex: i + 1,
                    }}
                  >
                    <UnoCardView
                      card={card}
                      side={side}
                      size="md"
                      colorblindSymbols={settings.colorblindSymbols}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3">
            {lobbyTab === 'local' ? (
              <button
                type="button"
                onClick={onStartGame}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] rounded-xl shadow-[0_10px_28px_rgba(245,158,11,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
              >
                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                {isFlex
                  ? 'Start UNO Flex'
                  : isAllWild
                  ? 'Start UNO All Wild'
                  : isFlip
                  ? 'Start UNO Flip'
                  : is2v2
                  ? 'Start 2v2 Match'
                  : 'Start Game'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (activeRoom) {
                    if (isRoomHost && openHumanCount === 0) online?.onStartGame();
                  } else {
                    handleCreateOnlineRoom();
                  }
                }}
                disabled={Boolean(activeRoom) && (!isRoomHost || openHumanCount > 0)}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-base font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.98] rounded-xl shadow-[0_10px_28px_rgba(245,158,11,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
              >
                <Globe className="w-5 h-5" aria-hidden="true" />
                {activeRoom
                  ? isRoomHost
                    ? openHumanCount > 0
                      ? `Waiting (${openHumanCount} open)`
                      : 'Start Online Match'
                    : `In Room ${activeRoom.code}`
                  : 'Create Online Room'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[48px]"
            >
              Deck &amp; Scoring Table
            </button>
          </div>

          {/* Clean Unboxed Deck Summary */}
          <div className="pt-4 border-t border-white/10 text-xs sm:text-sm text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {isFlex ? (
              <>
                <span>64 Numbers (1–8)</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>24 Actions</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>16 Wilds + 8 Power Cards</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num text-amber-300">112 Cards</span>
              </>
            ) : isAllWild ? (
              <>
                <span>54 Wilds (20 pts)</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>58 Wild Actions (50 pts)</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num text-amber-300">112 All-Wild Cards</span>
              </>
            ) : isFlip ? (
              <>
                <span>72 Numbers</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>32 Actions (incl. 8 Flip)</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>8 Wilds</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num text-amber-300">112 Double-Sided Cards</span>
              </>
            ) : (
              <>
                <span>76 Numbers</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>24 Actions</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>8 Wilds</span>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num text-amber-300">108 Cards</span>
              </>
            )}
          </div>
        </section>

        {/* Right Column: Customizable Match Lobby */}
        <section
          aria-label="Lobby settings"
          className="lg:col-span-7 bg-[#0B1512]/78 backdrop-blur-md border border-white/12 rounded-2xl p-5 sm:p-7 space-y-6"
        >
          {/* Local vs Online Friends Mode Tabs */}
          {online && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div
                role="tablist"
                aria-label="Play mode"
                className="inline-flex items-center gap-1 p-1 bg-black/45 border border-white/10 rounded-xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyTab === 'local'}
                  onClick={() => setLobbyTab('local')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                    lobbyTab === 'local'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="w-4 h-4" aria-hidden="true" />
                  Solo &amp; Pass-and-Play
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lobbyTab === 'online'}
                  onClick={() => setLobbyTab('online')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[38px] ${
                    lobbyTab === 'online'
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" aria-hidden="true" />
                  Online Room (Friends)
                  {activeRoom && (
                    <span className="font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-black/20">
                      {activeRoom.code}
                    </span>
                  )}
                </button>
              </div>

              {lobbyTab === 'online' && (
                <span className="text-xs font-medium text-slate-400">
                  {online.connecting
                    ? 'Connecting...'
                    : online.connected
                    ? 'Server Live'
                    : 'Ready to connect'}
                </span>
              )}
            </div>
          )}

          {lobbyTab === 'online' && online ? (
            <div className="space-y-6">
              {online.error && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-950/75 border border-rose-400/40 text-sm text-rose-100"
                >
                  <span>{online.error}</span>
                  <button
                    type="button"
                    onClick={online.onClearError}
                    className="text-xs font-semibold text-rose-200 hover:text-white underline cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {!activeRoom ? (
                <>
                  {/* Step 1: Your Online Profile */}
                  <div className="space-y-3 pb-5 border-b border-white/10">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">
                        Play Remote with Friends
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                        Create a room and share the 6-character code, or join a friend&apos;s room on
                        another device. Supports 4 Friends, 3 Friends + 1 Bot, 2 Friends + 2 Bots,
                        or 1v1.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setOnlineAvatarOpen((o) => !o)}
                        aria-expanded={onlineAvatarOpen}
                        title="Choose your avatar"
                        className="cursor-pointer rounded-xl shrink-0"
                      >
                        <PlayerAvatar
                          avatarId={onlineAvatar}
                          size="sm"
                          active={onlineAvatarOpen}
                        />
                      </button>
                      <div className="flex-1 min-w-[180px]">
                        <label
                          htmlFor="online-your-name"
                          className="block text-[11px] font-medium text-slate-400 mb-1"
                        >
                          Your Display Name (click avatar to change)
                        </label>
                        <input
                          id="online-your-name"
                          type="text"
                          maxLength={18}
                          value={onlineName}
                          onChange={(e) => setOnlineName(e.target.value)}
                          placeholder="Enter your name"
                          className="w-full sm:max-w-[240px] bg-black/35 border border-white/15 focus:border-amber-400 rounded-lg px-3 py-2 text-sm font-medium text-white placeholder:text-slate-500 outline-none min-h-[40px]"
                        />
                      </div>
                    </div>

                    {onlineAvatarOpen && (
                      <div className="pt-2 pb-1 px-2 rounded-xl bg-black/35 border border-white/10 flex flex-wrap items-center gap-2">
                        {AVATAR_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setOnlineAvatar(opt.id);
                              setOnlineAvatarOpen(false);
                            }}
                            className={`flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors cursor-pointer ${
                              onlineAvatar === opt.id
                                ? 'bg-amber-400/20 ring-1 ring-amber-300'
                                : 'hover:bg-white/10'
                            }`}
                          >
                            <PlayerAvatar avatarId={opt.id} size="sm" />
                            <span className="text-[10px] font-medium text-slate-200">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Step 2: Create Room OR Join with Code */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Create Room Card */}
                    <div className="p-4 rounded-xl bg-black/30 border border-white/12 space-y-4">
                      <div>
                        <h3 className="font-display text-base font-bold text-white">
                          Create a New Room
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Pick rules &amp; player/bot mix (adjustable inside the room too).
                        </p>
                      </div>

                      {/* Mode Picker */}
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-slate-300">Game Mode</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'classic', label: 'Classic' },
                              { id: 'teams2v2', label: '2v2 Teams' },
                              { id: 'flip', label: 'UNO Flip' },
                              { id: 'all_wild', label: 'All Wild' },
                              { id: 'flex', label: 'UNO Flex' },
                            ] as Array<{ id: GameMode; label: string }>
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setGameMode(m.id)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                settings.gameMode === m.id
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white/8 text-slate-200 hover:bg-white/15'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Player + Bot Combination Presets */}
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-slate-300">
                          Friends &amp; Bots Setup
                        </span>
                        <div className="grid grid-cols-1 gap-1.5">
                          {ROOM_PRESETS.filter((p) =>
                            settings.gameMode === 'teams2v2' ? p.playerCount === 4 : true
                          ).map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setSelectedPreset(preset.id)}
                              className={`flex items-center justify-between px-3 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                                selectedPreset === preset.id
                                  ? 'bg-amber-400/18 border-amber-300 text-white'
                                  : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/8'
                              }`}
                            >
                              <span className="text-xs font-bold">{preset.label}</span>
                              <span className="text-[11px] text-slate-400">{preset.desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleCreateOnlineRoom}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm shadow-lg transition-colors cursor-pointer min-h-[42px]"
                      >
                        Create Room &amp; Get Code
                      </button>
                    </div>

                    {/* Join Room Card */}
                    <form
                      onSubmit={handleJoinOnlineRoom}
                      className="p-4 rounded-xl bg-black/30 border border-white/12 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div>
                          <h3 className="font-display text-base font-bold text-white">
                            Join Friend&apos;s Room
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Enter the 6-character code shared by the room host.
                          </p>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <label
                            htmlFor="room-code-input"
                            className="block text-xs font-medium text-slate-300"
                          >
                            Room Code
                          </label>
                          <input
                            id="room-code-input"
                            type="text"
                            maxLength={6}
                            value={joinCode}
                            onChange={(e) =>
                              setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                            }
                            placeholder="e.g. K7M4P2"
                            className="w-full bg-black/45 border border-white/20 focus:border-amber-400 rounded-xl px-4 py-3 font-mono-num text-xl font-bold tracking-[0.22em] text-center text-white placeholder:text-slate-600 placeholder:tracking-normal placeholder:text-sm outline-none uppercase"
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Tip: If your friend sent an invite link, the room code fills in
                          automatically.
                        </p>
                        <button
                          type="submit"
                          disabled={joinCode.trim().length < 4}
                          className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-display font-bold text-sm shadow-md transition-colors cursor-pointer min-h-[42px]"
                        >
                          Join Room
                        </button>
                      </div>
                    </form>
                  </div>
                </>
              ) : (
                /* Inside an Active Online Room Waiting Lobby */
                <div className="space-y-5">
                  {/* Room Code & Share Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-black/40 border border-amber-300/35">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                        Share Room Code with Friends
                      </div>
                      <div className="font-mono-num text-3xl font-black tracking-[0.2em] text-white mt-0.5">
                        {activeRoom.code}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyText('code', activeRoom.code)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer min-h-[36px]"
                      >
                        {copiedKind === 'code' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {copiedKind === 'code' ? 'Copied Code' : 'Copy Code'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            'link',
                            `${window.location.origin}${window.location.pathname}?room=${activeRoom.code}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-xs font-semibold text-amber-200 transition-colors cursor-pointer min-h-[36px]"
                      >
                        {copiedKind === 'link' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {copiedKind === 'link' ? 'Copied Link' : 'Copy Invite Link'}
                      </button>

                      <button
                        type="button"
                        onClick={online.onLeaveRoom}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/75 border border-rose-400/30 text-xs font-semibold text-rose-200 transition-colors cursor-pointer min-h-[36px]"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        Leave
                      </button>
                    </div>
                  </div>

                  {/* Host Controls: Mode & Player Count */}
                  <div className="flex flex-col gap-3 pb-4 border-b border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300">
                        {isRoomHost
                          ? 'Host Controls · Mode & Seats'
                          : 'Room Rules (controlled by Host)'}
                      </span>
                      {activeRoom.settings.gameMode !== 'teams2v2' && isRoomHost && (
                        <div className="inline-flex items-center p-0.5 bg-black/35 border border-white/10 rounded-lg">
                          {([2, 3, 4] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => online.onUpdateConfig({ settings: { playerCount: cnt } })}
                              className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                                activeRoom.settings.playerCount === cnt
                                  ? 'bg-white text-slate-950'
                                  : 'text-slate-300 hover:text-white'
                              }`}
                            >
                              {cnt}P
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {isRoomHost ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'classic', label: 'Classic' },
                            { id: 'teams2v2', label: '2v2 Teams' },
                            { id: 'flip', label: 'UNO Flip' },
                            { id: 'all_wild', label: 'All Wild' },
                            { id: 'flex', label: 'UNO Flex' },
                          ] as Array<{ id: GameMode; label: string }>
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => online.onUpdateConfig({ settings: { gameMode: m.id } })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              activeRoom.settings.gameMode === m.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-black/35 border border-white/10 text-slate-200 hover:bg-white/10'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                        <span className="font-bold text-amber-300">
                          {activeRoom.settings.gameMode === 'teams2v2'
                            ? '2v2 Teams'
                            : activeRoom.settings.gameMode === 'flip'
                            ? 'UNO Flip'
                            : activeRoom.settings.gameMode === 'all_wild'
                            ? 'UNO All Wild'
                            : activeRoom.settings.gameMode === 'flex'
                            ? 'UNO Flex'
                            : 'Classic UNO'}
                        </span>
                        <span aria-hidden="true" className="text-white/30">·</span>
                        <span>{activeRoom.seats.length} Players</span>
                        <span aria-hidden="true" className="text-white/30">·</span>
                        <span>
                          {activeRoom.settings.targetScore === 0
                            ? 'Single Round'
                            : `${activeRoom.settings.targetScore} pts target`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Live Room Seats */}
                  <div className="divide-y divide-white/8 border-y border-white/10">
                    {activeRoom.seats.map((seat) => {
                      const isMe = seat.seatIndex === online.mySeatIndex;
                      const isPickerOpen = isMe && onlineAvatarOpen;
                      return (
                        <div key={seat.seatIndex} className="py-3 space-y-2.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              {isMe ? (
                                <button
                                  type="button"
                                  onClick={() => setOnlineAvatarOpen((o) => !o)}
                                  title="Change your avatar"
                                  className="cursor-pointer rounded-xl shrink-0"
                                >
                                  <PlayerAvatar
                                    avatarId={seat.avatar}
                                    size="sm"
                                    active={isPickerOpen}
                                    teamBadge={seat.team}
                                  />
                                </button>
                              ) : (
                                <PlayerAvatar
                                  avatarId={seat.avatar}
                                  size="sm"
                                  teamBadge={seat.team}
                                />
                              )}

                              <div className="min-w-0 flex-1">
                                {isMe ? (
                                  <input
                                    type="text"
                                    maxLength={18}
                                    value={seat.name}
                                    onChange={(e) => online.onUpdateMe({ name: e.target.value })}
                                    className="w-full sm:max-w-[180px] bg-black/35 border border-white/20 focus:border-amber-400 rounded-lg px-2.5 py-1 text-sm font-semibold text-white outline-none min-h-[34px]"
                                  />
                                ) : (
                                  <div className="font-display font-bold text-sm text-white truncate">
                                    {seat.name}
                                  </div>
                                )}
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                                  {isMe && <span className="text-amber-300 font-semibold">You</span>}
                                  {seat.isHost && (
                                    <span className="text-sky-300 font-semibold">Host</span>
                                  )}
                                  {seat.mode === 'bot' ? (
                                    <span>AI Bot · {seat.difficulty}</span>
                                  ) : seat.occupied ? (
                                    <span
                                      className={
                                        seat.connected ? 'text-emerald-300' : 'text-amber-300'
                                      }
                                    >
                                      {seat.connected ? 'Connected' : 'Reconnecting...'}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 italic">
                                      Waiting for friend with code...
                                    </span>
                                  )}
                                  {seat.team && (
                                    <span className="text-slate-300">· Team {seat.team}</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {seat.mode === 'human' && !seat.occupied && !isMe && (
                                <button
                                  type="button"
                                  onClick={() => online.onSwitchSeat(seat.seatIndex)}
                                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-semibold text-white cursor-pointer min-h-[32px]"
                                >
                                  Sit Here
                                </button>
                              )}

                              {isRoomHost && !seat.isHost && !(seat.mode === 'human' && seat.occupied) && (
                                <div className="inline-flex items-center gap-1.5">
                                  <div className="inline-flex p-0.5 bg-black/35 border border-white/10 rounded-lg">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        online.onUpdateConfig({
                                          seatMode: { seatIndex: seat.seatIndex, mode: 'human' },
                                        })
                                      }
                                      className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                                        seat.mode === 'human'
                                          ? 'bg-white text-slate-950'
                                          : 'text-slate-300 hover:text-white'
                                      }`}
                                    >
                                      Open
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        online.onUpdateConfig({
                                          seatMode: { seatIndex: seat.seatIndex, mode: 'bot' },
                                        })
                                      }
                                      className={`px-2 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                                        seat.mode === 'bot'
                                          ? 'bg-white text-slate-950'
                                          : 'text-slate-300 hover:text-white'
                                      }`}
                                    >
                                      Bot
                                    </button>
                                  </div>

                                  {seat.mode === 'bot' && (
                                    <select
                                      value={seat.difficulty}
                                      onChange={(e) =>
                                        online.onUpdateConfig({
                                          seatMode: {
                                            seatIndex: seat.seatIndex,
                                            mode: 'bot',
                                            difficulty: e.target.value as BotDifficulty,
                                          },
                                        })
                                      }
                                      className="bg-black/35 border border-white/15 text-xs font-medium text-slate-100 rounded-lg px-2 py-1 outline-none cursor-pointer min-h-[32px]"
                                    >
                                      <option value="casual" className="bg-slate-900">Casual</option>
                                      <option value="standard" className="bg-slate-900">Standard</option>
                                      <option value="sharp" className="bg-slate-900">Sharp</option>
                                    </select>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {isPickerOpen && (
                            <div className="pt-2 pb-1 px-2 rounded-xl bg-black/35 border border-white/10 flex flex-wrap items-center gap-2">
                              {AVATAR_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    online.onUpdateMe({ avatar: opt.id });
                                    setOnlineAvatar(opt.id);
                                    setOnlineAvatarOpen(false);
                                  }}
                                  className={`flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    seat.avatar === opt.id
                                      ? 'bg-amber-400/20 ring-1 ring-amber-300'
                                      : 'hover:bg-white/10'
                                  }`}
                                >
                                  <PlayerAvatar avatarId={opt.id} size="sm" />
                                  <span className="text-[10px] font-medium text-slate-200">
                                    {opt.label}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Personal Table Theme & Room Rules Footer */}
                  {isRoomHost && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={activeRoom.settings.targetScore}
                        onChange={(e) =>
                          online.onUpdateConfig({
                            settings: { targetScore: Number(e.target.value) as TargetScore },
                          })
                        }
                        aria-label="Room match target"
                        className="bg-black/35 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-white outline-none cursor-pointer min-h-[38px]"
                      >
                        <option value={500} className="bg-slate-900">500 Points (Official)</option>
                        <option value={200} className="bg-slate-900">200 Points (Quick)</option>
                        <option value={0} className="bg-slate-900">Single Round</option>
                      </select>

                      <select
                        value={activeRoom.settings.gameSpeed}
                        onChange={(e) =>
                          online.onUpdateConfig({
                            settings: { gameSpeed: e.target.value as GameSpeed },
                          })
                        }
                        aria-label="Room bot pace"
                        className="bg-black/35 border border-white/15 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-white outline-none cursor-pointer min-h-[38px]"
                      >
                        <option value="relaxed" className="bg-slate-900">Bot Pace: Relaxed</option>
                        <option value="normal" className="bg-slate-900">Bot Pace: Normal</option>
                        <option value="fast" className="bg-slate-900">Bot Pace: Fast</option>
                      </select>
                    </div>
                  )}

                  {/* Start Match Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {isRoomHost ? (
                      openHumanCount > 0 ? (
                        <>
                          <span className="text-xs text-slate-300">
                            Waiting for {openHumanCount} open seat
                            {openHumanCount > 1 ? 's' : ''} (share code{' '}
                            <strong className="font-mono-num text-amber-300">{activeRoom.code}</strong>)
                          </span>
                          <button
                            type="button"
                            onClick={() => online.onUpdateConfig({ fillEmptyWithBots: true })}
                            className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer min-h-[42px]"
                          >
                            Fill Open Seats with Bots
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={online.onStartGame}
                          className="w-full py-3 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base shadow-lg transition-colors cursor-pointer min-h-[46px]"
                        >
                          Deal Cards &amp; Start Online Match
                        </button>
                      )
                    ) : (
                      <div className="w-full text-center py-2.5 px-4 rounded-xl bg-black/30 border border-white/10 text-sm text-slate-200">
                        Waiting for host{' '}
                        <strong className="text-white">
                          {activeRoom.seats[activeRoom.hostSeatIndex]?.name}
                        </strong>{' '}
                        to deal cards...
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
          {/* 1. Match Mode & Player Count */}
          <div className="flex flex-col gap-4 pb-5 border-b border-white/10">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Match Mode &amp; Seats</h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                {is2v2
                  ? 'Opposite seats partner up (Team A: 1 & 3 · Team B: 2 & 4).'
                  : isFlex
                  ? '112 cards with Green ✓ / Red ✘ Power Cards, dual-color Flex numbers, and Flex Actions.'
                  : isAllWild
                  ? '112 all-wild cards: play any card on any turn with Skip Two, Targeted +2, and Forced Swap.'
                  : isFlip
                  ? '112 double-sided cards: Light Side (white border) flips to Dark Side (black border).'
                  : 'Choose 2 to 4 players, avatars, and Human or Bot seats.'}
              </p>
            </div>

            <div
              role="group"
              aria-label="Game mode"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-black/40 border border-white/10 rounded-xl self-start"
            >
              <button
                type="button"
                onClick={() => setGameMode('classic')}
                aria-pressed={settings.gameMode === 'classic'}
                className={`px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  settings.gameMode === 'classic'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic
              </button>
              <button
                type="button"
                onClick={() => setGameMode('teams2v2')}
                aria-pressed={is2v2}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  is2v2 ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                2v2 Teams
              </button>
              <button
                type="button"
                onClick={() => setGameMode('flip')}
                aria-pressed={isFlip}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  isFlip ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                UNO Flip
              </button>
              <button
                type="button"
                onClick={() => setGameMode('all_wild')}
                aria-pressed={isAllWild}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  isAllWild
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                All Wild
              </button>
              <button
                type="button"
                onClick={() => setGameMode('flex')}
                aria-pressed={isFlex}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  isFlex
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                UNO Flex
              </button>
            </div>
          </div>

          {/* Player Count Row (Classic & UNO Flip) */}
          {!is2v2 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-300">Players Seated</span>
              <div
                role="group"
                aria-label="Number of players"
                className="inline-flex items-center p-1 bg-black/35 border border-white/10 rounded-xl"
              >
                {([2, 3, 4] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setPlayerCount(count)}
                    aria-pressed={settings.playerCount === count}
                    className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                      settings.playerCount === count
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {count} Players
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. Seat List with Clickable Avatar Chooser */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400">
              <span>Click any avatar to customize</span>
              <span>
                {humanCount === 0
                  ? 'All-Bot Spectator'
                  : humanCount === 1
                  ? is2v2
                    ? 'You + Bot Partner vs 2 Bots'
                    : 'Solo vs Bots'
                  : `${humanCount} Local Humans`}
              </span>
            </div>

            <div className="divide-y divide-white/8 border-y border-white/10">
              {activeSeats.map((seat, idx) => {
                const teamTag: 'A' | 'B' | undefined = is2v2
                  ? idx % 2 === 0
                    ? 'A'
                    : 'B'
                  : undefined;
                const isPickerOpen = openAvatarSeat === idx;

                return (
                  <div key={seat.id} className="py-3 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => setOpenAvatarSeat(isPickerOpen ? null : idx)}
                          aria-expanded={isPickerOpen}
                          aria-label={`Choose avatar for ${seat.name}`}
                          title="Change avatar"
                          className="relative group cursor-pointer rounded-xl shrink-0"
                        >
                          <PlayerAvatar
                            avatarId={seat.avatar}
                            size="sm"
                            active={isPickerOpen}
                            teamBadge={teamTag}
                          />
                        </button>

                        <div className="flex-1 min-w-0">
                          <label className="sr-only" htmlFor={`player-name-${seat.id}`}>
                            Player {idx + 1} name
                          </label>
                          <input
                            id={`player-name-${seat.id}`}
                            type="text"
                            maxLength={18}
                            value={seat.name}
                            onChange={(e) => updateSeat(idx, { name: e.target.value })}
                            placeholder={`Player ${idx + 1}`}
                            className="w-full sm:max-w-[180px] bg-black/30 border border-white/15 focus:border-amber-400 rounded-lg px-3 py-1.5 text-sm font-medium text-white placeholder:text-slate-500 outline-none min-h-[38px]"
                          />
                          {is2v2 && (
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {idx === 0
                                ? 'Team A · Bottom'
                                : idx === 2
                                ? 'Team A · Opposite Partner'
                                : idx === 1
                                ? 'Team B · Left'
                                : 'Team B · Right'}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label={`Player ${idx + 1} control type`}
                          className="inline-flex p-0.5 bg-black/35 border border-white/10 rounded-lg"
                        >
                          <button
                            type="button"
                            onClick={() => updateSeat(idx, { type: 'human' })}
                            aria-pressed={seat.type === 'human'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                              seat.type === 'human'
                                ? 'bg-white text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <User className="w-3.5 h-3.5" aria-hidden="true" />
                            Human
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSeat(idx, { type: 'bot' })}
                            aria-pressed={seat.type === 'bot'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[34px] ${
                              seat.type === 'bot'
                                ? 'bg-white text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            <Bot className="w-3.5 h-3.5" aria-hidden="true" />
                            Bot
                          </button>
                        </div>

                        {seat.type === 'bot' && (
                          <label className="flex items-center">
                            <span className="sr-only">Bot difficulty for {seat.name}</span>
                            <select
                              value={seat.difficulty}
                              onChange={(e) =>
                                updateSeat(idx, { difficulty: e.target.value as BotDifficulty })
                              }
                              className="bg-black/35 border border-white/15 text-xs font-medium text-slate-100 rounded-lg px-2.5 py-1.5 outline-none focus:border-amber-400 cursor-pointer min-h-[36px]"
                            >
                              <option value="casual" className="bg-slate-900">Casual</option>
                              <option value="standard" className="bg-slate-900">Standard</option>
                              <option value="sharp" className="bg-slate-900">Sharp</option>
                            </select>
                          </label>
                        )}
                      </div>
                    </div>

                    {/* Inline Avatar Chooser Grid */}
                    {isPickerOpen && (
                      <div className="pt-2 pb-1 px-2 rounded-xl bg-black/35 border border-white/10 flex flex-wrap items-center gap-2">
                        {AVATAR_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateSeat(idx, { avatar: opt.id });
                              setOpenAvatarSeat(null);
                            }}
                            aria-pressed={seat.avatar === opt.id}
                            className={`flex flex-col items-center gap-1 p-1.5 rounded-lg transition-colors cursor-pointer ${
                              seat.avatar === opt.id
                                ? 'bg-amber-400/20 ring-1 ring-amber-300'
                                : 'hover:bg-white/10'
                            }`}
                          >
                            <PlayerAvatar avatarId={opt.id} size="sm" />
                            <span className="text-[10px] font-medium text-slate-200">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Table Theme Swatches (7 Colors & Themes) */}
          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-slate-300">Table Theme &amp; Color</span>
            <div className="flex flex-wrap gap-2">
              {TABLE_THEMES.map((item) => {
                const selected = settings.tableTheme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, tableTheme: item.id })}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer min-h-[36px] ${
                      selected
                        ? 'bg-white text-slate-950 border-white shadow-sm'
                        : 'bg-black/30 text-slate-200 border-white/12 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
                      style={{ backgroundColor: item.swatch }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Match Target & Pace */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="target-score-select"
                className="block text-xs font-medium text-slate-300"
              >
                Match Target
              </label>
              <select
                id="target-score-select"
                value={settings.targetScore}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    targetScore: Number(e.target.value) as TargetScore,
                  })
                }
                className="w-full bg-black/35 border border-white/15 rounded-lg px-3 py-2 text-sm font-medium text-white outline-none focus:border-amber-400 cursor-pointer min-h-[40px]"
              >
                <option value={500} className="bg-slate-900">500 Points (Official)</option>
                <option value={200} className="bg-slate-900">200 Points (Quick)</option>
                <option value={0} className="bg-slate-900">Single Round</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="game-speed-select"
                className="block text-xs font-medium text-slate-300"
              >
                Turn Pace
              </label>
              <select
                id="game-speed-select"
                value={settings.gameSpeed}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    gameSpeed: e.target.value as GameSpeed,
                  })
                }
                className="w-full bg-black/35 border border-white/15 rounded-lg px-3 py-2 text-sm font-medium text-white outline-none focus:border-amber-400 cursor-pointer min-h-[40px]"
              >
                <option value="relaxed" className="bg-slate-900">Relaxed</option>
                <option value="normal" className="bg-slate-900">Normal</option>
                <option value="fast" className="bg-slate-900">Fast</option>
              </select>
            </div>
          </div>

          {/* 5. Rules & Accessibility Toggles */}
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-7 gap-y-2.5">
            {!isFlex && (
              <label className="inline-flex items-center gap-2.5 text-sm text-slate-100 cursor-pointer min-h-[38px]">
                <input
                  type="checkbox"
                  checked={settings.allowStacking}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, allowStacking: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
                <span>
                  {isAllWild
                    ? 'Stack Wild +2 & +4 cards'
                    : isFlip
                    ? 'Stack draw cards (+1 / +2 / +5)'
                    : 'Stack +2 & +4 cards'}
                </span>
              </label>
            )}

            <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer min-h-[38px]">
              <input
                type="checkbox"
                checked={settings.colorblindSymbols}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, colorblindSymbols: e.target.checked })
                }
                className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
              />
              <span>Colorblind symbols</span>
            </label>

            <label className="inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer min-h-[38px]">
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, reducedMotion: e.target.checked })
                }
                className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
              />
              <span>Reduced motion</span>
            </label>
          </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
};
