import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlexChoiceModal,
  PassDeviceCurtain,
  RoundSummaryModal,
  TargetPlayerModal,
  Wild4ChallengeModal,
  WildColorModal,
} from './components/GameOverlays';
import { GameTableView } from './components/GameTableView';
import { LobbyView } from './components/LobbyView';
import { RulesModal } from './components/RulesModal';
import {
  decideBotMove,
  decideBotWild4Challenge,
  shouldBotCatchUno,
} from './game/bot';
import {
  canPlayCard,
  getCardFace,
  getPartnerIndex,
  startNewRound,
} from './game/engine';
import type { GameSoundCue } from './game/multiplayerTypes';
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
} from './game/reducer';
import { soundFx } from './game/sound';
import {
  CardColor,
  DEFAULT_LOBBY_SETTINGS,
  GameSpeed,
  GameState,
  LobbySettings,
  PARTNER_QUICK_SIGNALS,
  PartnerSignalKind,
  PartnerSignalMessage,
  TableTheme,
  UnoCard,
} from './game/types';
import { useMultiplayerRoom } from './game/useMultiplayerRoom';

const BOT_DELAY_MS: Record<GameSpeed, number> = {
  relaxed: 1200,
  normal: 800,
  fast: 450,
};

function createIdleLobbyState(): GameState {
  return {
    phase: 'LOBBY',
    gameMode: 'classic',
    activeSide: 'light',
    roundNumber: 1,
    dealerIndex: 0,
    players: [],
    drawPile: [],
    discardPile: [],
    activeColor: 'red',
    direction: 1,
    currentPlayerIndex: 0,
    viewingPlayerIndex: 0,
    pendingDrawStack: null,
    pendingWildCard: null,
    pendingFlipWild: false,
    pendingTargetCard: null,
    pendingFlexCard: null,
    pendingWild4BluffInfo: null,
    drawnPlayableCard: null,
    wild4Challenge: null,
    nextPhaseAfterPass: 'PLAYING',
    banner: { id: 0, text: '', accent: 'neutral' },
    roundSummary: null,
    ariaAnnouncement: '',
  };
}

export default function App() {
  const [settings, setSettings] = useState<LobbySettings>(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return {
      ...DEFAULT_LOBBY_SETTINGS,
      reducedMotion: prefersReduced,
    };
  });

  const [gameState, setGameState] = useState<GameState>(createIdleLobbyState);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [focusedCardIndex, setFocusedCardIndex] = useState(0);
  const [activeSignals, setActiveSignals] = useState<Record<number, PartnerSignalMessage>>({});

  const pendingBotSignalsRef = useRef<Record<number, PartnerSignalKind>>({});
  const signalTimersRef = useRef<Record<number, number>>({});

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const playSoundCues = useCallback((cues: GameSoundCue[]) => {
    const on = settingsRef.current.soundEnabled;
    for (const cue of cues) {
      switch (cue) {
        case 'click':
          soundFx.click(on);
          break;
        case 'play':
          soundFx.playCard(on);
          break;
        case 'draw':
          soundFx.drawCard(on);
          break;
        case 'skip':
          soundFx.actionSkip(on);
          break;
        case 'reverse':
          soundFx.actionReverse(on);
          break;
        case 'uno':
          soundFx.unoCall(on);
          break;
        case 'penalty':
          soundFx.penalty(on);
          break;
        case 'flipLight':
          soundFx.flipSide(on, false);
          break;
        case 'flipDark':
          soundFx.flipSide(on, true);
          break;
        case 'wildSelect':
          soundFx.wildSelect(on);
          break;
        case 'actionDraw':
          soundFx.actionDraw(on);
          break;
        case 'win':
          soundFx.roundWin(on);
          break;
      }
    }
  }, []);

  const showBubbleSignal = useCallback(
    (senderIndex: number, kind: PartnerSignalKind, text: string, idOverride?: number) => {
      const id = idOverride ?? Date.now() + Math.floor(Math.random() * 1000);
      setActiveSignals((prev) => ({
        ...prev,
        [senderIndex]: { id, senderIndex, kind, text },
      }));

      if (signalTimersRef.current[senderIndex]) {
        window.clearTimeout(signalTimersRef.current[senderIndex]);
      }
      signalTimersRef.current[senderIndex] = window.setTimeout(() => {
        setActiveSignals((prev) => {
          if (prev[senderIndex]?.id !== id) return prev;
          const copy = { ...prev };
          delete copy[senderIndex];
          return copy;
        });
      }, 3800);
    },
    []
  );

  const handleRemoteSignal = useCallback(
    (signal: PartnerSignalMessage) => {
      playSoundCues(['click']);
      showBubbleSignal(signal.senderIndex, signal.kind, signal.text, signal.id);
    },
    [playSoundCues, showBubbleSignal]
  );

  const multiplayer = useMultiplayerRoom({
    onSounds: playSoundCues,
    onPartnerSignal: handleRemoteSignal,
  });

  const isOnlineGame = Boolean(
    multiplayer.roomLobby &&
      multiplayer.roomLobby.status === 'IN_GAME' &&
      multiplayer.roomGameState
  );
  const isOnlineHost = Boolean(
    multiplayer.roomLobby &&
      multiplayer.mySeatIndex !== null &&
      multiplayer.roomLobby.hostSeatIndex === multiplayer.mySeatIndex
  );

  const displayState = isOnlineGame ? multiplayer.roomGameState! : gameState;

  const effectiveSettings: LobbySettings = useMemo(() => {
    if (!isOnlineGame || !multiplayer.roomLobby) return settings;
    const rm = multiplayer.roomLobby.settings;
    return {
      ...settings,
      gameMode: rm.gameMode,
      playerCount: rm.playerCount,
      allowStacking: rm.allowStacking,
      targetScore: rm.targetScore,
      gameSpeed: rm.gameSpeed,
    };
  }, [isOnlineGame, multiplayer.roomLobby, settings]);

  const reducerOptions = useCallback(
    () => ({
      allowStacking: settingsRef.current.allowStacking,
      targetScore: settingsRef.current.targetScore,
      isRemoteRoom: false,
    }),
    []
  );

  const handleSendPartnerSignal = useCallback(
    (kind: PartnerSignalKind) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'signal', kind });
        return;
      }

      soundFx.click(settingsRef.current.soundEnabled);
      const signalDef = PARTNER_QUICK_SIGNALS.find((s) => s.kind === kind);
      if (!signalDef) return;

      const senderIdx = gameState.viewingPlayerIndex;
      showBubbleSignal(senderIdx, kind, signalDef.label);

      const partnerIdx = getPartnerIndex(
        senderIdx,
        gameState.gameMode,
        gameState.players.length
      );
      if (partnerIdx !== null && gameState.players[partnerIdx]?.type === 'bot') {
        pendingBotSignalsRef.current[partnerIdx] = kind;
        const ackText = kind === 'nice' ? 'Thanks!' : 'Got it!';
        window.setTimeout(() => {
          showBubbleSignal(partnerIdx, 'nice', ackText);
        }, 550);
      }
    },
    [
      isOnlineGame,
      multiplayer,
      gameState.viewingPlayerIndex,
      gameState.gameMode,
      gameState.players,
      showBubbleSignal,
    ]
  );

  const handleStartGame = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState(startNewRound(settingsRef.current, undefined, 1, 0, false));
  }, []);

  const handleNextRound = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.nextRound();
      return;
    }
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState((prev) =>
      startNewRound(
        settingsRef.current,
        prev.players,
        prev.roundNumber + 1,
        prev.dealerIndex + 1,
        false
      )
    );
  }, [isOnlineGame, multiplayer]);

  const handleNewMatch = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.newMatch();
      return;
    }
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState(startNewRound(settingsRef.current, undefined, 1, 0, false));
  }, [isOnlineGame, multiplayer]);

  const handleExitToLobby = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    if (isOnlineGame) {
      if (isOnlineHost) {
        multiplayer.returnToLobby();
      } else {
        multiplayer.leaveRoom();
      }
      return;
    }
    setGameState(createIdleLobbyState());
  }, [isOnlineGame, isOnlineHost, multiplayer]);

  const handleHumanPlayCard = useCallback(
    (card: UnoCard) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'play_card', cardId: card.id });
        return;
      }
      setGameState((prev) => {
        if (prev.phase !== 'PLAYING') return prev;
        if (prev.currentPlayerIndex !== prev.viewingPlayerIndex) return prev;
        if (prev.players[prev.currentPlayerIndex]?.type !== 'human') return prev;
        const res = applyCardPlayReducer(
          prev,
          prev.currentPlayerIndex,
          card,
          reducerOptions()
        );
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues, reducerOptions]
  );

  const handleCancelFlexChoice = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'cancel_flex' });
      return;
    }
    setGameState((prev) => {
      const res = cancelFlexChoiceReducer(prev, prev.currentPlayerIndex);
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues]);

  const handleFlexChoice = useCallback(
    (useFlex: boolean) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'flex_choice', useFlex });
        return;
      }
      setGameState((prev) => {
        const res = flexChoiceReducer(
          prev,
          prev.currentPlayerIndex,
          useFlex,
          reducerOptions()
        );
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues, reducerOptions]
  );

  const handleCancelWildPlay = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'cancel_wild' });
      return;
    }
    setGameState((prev) => {
      const res = cancelWildPlayReducer(prev, prev.currentPlayerIndex);
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues]);

  const handleCancelTargetPlay = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'cancel_target' });
      return;
    }
    setGameState((prev) => {
      const res = cancelTargetPlayReducer(prev, prev.currentPlayerIndex);
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues]);

  const handleSelectTargetPlayer = useCallback(
    (targetIdx: number) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'select_target', targetIndex: targetIdx });
        return;
      }
      setGameState((prev) => {
        const res = selectTargetPlayerReducer(
          prev,
          prev.currentPlayerIndex,
          targetIdx,
          reducerOptions()
        );
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues, reducerOptions]
  );

  const handleSelectWildColor = useCallback(
    (color: CardColor) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'select_wild_color', color });
        return;
      }
      setGameState((prev) => {
        const res = selectWildColorReducer(
          prev,
          prev.currentPlayerIndex,
          color,
          reducerOptions()
        );
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues, reducerOptions]
  );

  const handleWild4ChallengeDecision = useCallback(
    (challengeBluff: boolean) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'wild4_challenge', challengeBluff });
        return;
      }
      setGameState((prev) => {
        if (!prev.wild4Challenge) return prev;
        const res = wild4ChallengeDecisionReducer(
          prev,
          prev.wild4Challenge.victimIndex,
          challengeBluff,
          false
        );
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues]
  );

  const handleHumanDraw = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'draw_card' });
      return;
    }
    setGameState((prev) => {
      if (prev.phase !== 'PLAYING') return prev;
      if (prev.currentPlayerIndex !== prev.viewingPlayerIndex) return prev;
      if (prev.players[prev.currentPlayerIndex]?.type !== 'human') return prev;
      const res = executeDrawCardReducer(prev, prev.currentPlayerIndex, reducerOptions());
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues, reducerOptions]);

  const handlePlayDrawnCard = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'play_drawn' });
      return;
    }
    setGameState((prev) => {
      const res = playDrawnCardReducer(prev, prev.currentPlayerIndex, reducerOptions());
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues, reducerOptions]);

  const handleKeepDrawnCard = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'keep_drawn' });
      return;
    }
    setGameState((prev) => {
      const res = keepDrawnCardReducer(prev, prev.currentPlayerIndex, false);
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues]);

  const handleCallUno = useCallback(
    (playerIndex: number) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'call_uno' });
        return;
      }
      setGameState((prev) => {
        const res = callUnoReducer(prev, playerIndex);
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues]
  );

  const handleCatchUno = useCallback(
    (targetIndex: number) => {
      if (isOnlineGame) {
        multiplayer.sendGameAction({ type: 'catch_uno', targetIndex });
        return;
      }
      setGameState((prev) => {
        const res = catchUnoReducer(prev, prev.viewingPlayerIndex, targetIndex);
        playSoundCues(res.sounds);
        return res.state;
      });
    },
    [isOnlineGame, multiplayer, playSoundCues]
  );

  const handleSortViewerHand = useCallback(() => {
    if (isOnlineGame) {
      multiplayer.sendGameAction({ type: 'sort_hand' });
      return;
    }
    setGameState((prev) => {
      const res = sortHandReducer(prev, prev.viewingPlayerIndex);
      playSoundCues(res.sounds);
      return res.state;
    });
  }, [isOnlineGame, multiplayer, playSoundCues]);

  const handleSelectTheme = useCallback((theme: TableTheme) => {
    soundFx.click(settingsRef.current.soundEnabled);
    setSettings((s) => ({ ...s, tableTheme: theme }));
  }, []);

  const handleRevealAfterPass = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setGameState((prev) => {
      if (prev.phase !== 'PASS_DEVICE') return prev;
      return {
        ...prev,
        phase: prev.nextPhaseAfterPass,
      };
    });
  }, []);

  // Local Bot Turn & Bot Wild +4 Challenge Automation (skipped in online rooms where server drives bots)
  useEffect(() => {
    if (isOnlineGame) return;

    if (gameState.phase === 'PLAYING') {
      const current = gameState.players[gameState.currentPlayerIndex];
      if (!current || current.type !== 'bot') return;

      const delay = BOT_DELAY_MS[settings.gameSpeed];
      const timer = window.setTimeout(() => {
        setGameState((prev) => {
          if (prev.phase !== 'PLAYING') return prev;
          const botIdx = prev.currentPlayerIndex;
          const activeBot = prev.players[botIdx];
          if (!activeBot || activeBot.type !== 'bot') return prev;

          const queuedSignal = pendingBotSignalsRef.current[botIdx] ?? null;
          delete pendingBotSignalsRef.current[botIdx];

          const opts = reducerOptions();
          const decision = decideBotMove(prev, botIdx, queuedSignal);
          const res =
            decision.action === 'play' && decision.card
              ? applyCardPlayReducer(
                  prev,
                  botIdx,
                  decision.card,
                  opts,
                  decision.chosenColor,
                  decision.callUno,
                  decision.chosenTargetIndex,
                  decision.useFlex
                )
              : executeDrawCardReducer(prev, botIdx, opts);
          playSoundCues(res.sounds);
          return res.state;
        });
      }, delay);

      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'WILD4_CHALLENGE' && gameState.wild4Challenge) {
      const victim = gameState.players[gameState.wild4Challenge.victimIndex];
      if (!victim || victim.type !== 'bot') return;

      const offender = gameState.players[gameState.wild4Challenge.offenderIndex];
      const delay = BOT_DELAY_MS[settings.gameSpeed] + 250;
      const timer = window.setTimeout(() => {
        const shouldChallenge = decideBotWild4Challenge(
          victim.difficulty,
          offender?.hand.length ?? 4
        );
        handleWild4ChallengeDecision(shouldChallenge);
      }, delay);

      return () => window.clearTimeout(timer);
    }
  }, [
    isOnlineGame,
    gameState.phase,
    gameState.currentPlayerIndex,
    gameState.wild4Challenge,
    gameState.players,
    gameState.banner.id,
    settings.gameSpeed,
    playSoundCues,
    reducerOptions,
    handleWild4ChallengeDecision,
  ]);

  // Local Bot Catching Forgotten UNO Calls
  useEffect(() => {
    if (isOnlineGame || gameState.phase !== 'PLAYING') return;
    const vulnerableIdx = gameState.players.findIndex((p) => p.unoVulnerable && p.hand.length === 1);
    if (vulnerableIdx < 0) return;

    const vulnerablePlayer = gameState.players[vulnerableIdx];
    const watchingBots = gameState.players.filter((p, idx) => {
      if (idx === vulnerableIdx || p.type !== 'bot') return false;
      if (gameState.gameMode === 'teams2v2' && p.team === vulnerablePlayer.team) return false;
      return true;
    });
    if (watchingBots.length === 0) return;

    const timer = window.setTimeout(() => {
      const sharpestBot = watchingBots.reduce((best, bot) => {
        const rank = { casual: 0, standard: 1, sharp: 2 };
        return rank[bot.difficulty] > rank[best.difficulty] ? bot : best;
      }, watchingBots[0]);

      if (shouldBotCatchUno(sharpestBot.difficulty)) {
        handleCatchUno(vulnerableIdx);
      }
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [isOnlineGame, gameState.phase, gameState.gameMode, gameState.players, handleCatchUno]);

  useEffect(() => {
    const handLen = displayState.players[displayState.viewingPlayerIndex]?.hand.length ?? 0;
    if (handLen > 0 && focusedCardIndex >= handLen) {
      setFocusedCardIndex(handLen - 1);
    }
  }, [displayState.players, displayState.viewingPlayerIndex, focusedCardIndex]);

  // Keyboard Accessibility Shortcuts (works in both Local & Online games)
  useEffect(() => {
    if (displayState.phase === 'LOBBY' || rulesOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'm') {
        setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }));
        return;
      }
      if (key === '?' || key === 'h') {
        setRulesOpen((open) => !open);
        return;
      }

      const viewer = displayState.players[displayState.viewingPlayerIndex];
      if (!viewer || viewer.type !== 'human') return;

      const isButtonFocused = target?.tagName === 'BUTTON';

      if (
        displayState.phase === 'DRAWN_CARD_DECISION' &&
        displayState.currentPlayerIndex === displayState.viewingPlayerIndex
      ) {
        if (key === 'p') {
          e.preventDefault();
          handleKeepDrawnCard();
        } else if (!isButtonFocused && (key === 'enter' || key === ' ')) {
          e.preventDefault();
          handlePlayDrawnCard();
        }
        return;
      }

      if (displayState.phase !== 'PLAYING') return;

      if (key === 'u') {
        e.preventDefault();
        handleCallUno(displayState.viewingPlayerIndex);
        return;
      }

      if (displayState.currentPlayerIndex !== displayState.viewingPlayerIndex) return;

      if (key === 'd') {
        e.preventDefault();
        handleHumanDraw();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedCardIndex((idx) => (viewer.hand.length ? (idx + 1) % viewer.hand.length : 0));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedCardIndex((idx) =>
          viewer.hand.length ? (idx - 1 + viewer.hand.length) % viewer.hand.length : 0
        );
      } else if (!isButtonFocused && (e.key === 'Enter' || e.key === ' ')) {
        const focusedCard = viewer.hand[focusedCardIndex];
        const topDiscard = displayState.discardPile[displayState.discardPile.length - 1];
        if (
          focusedCard &&
          topDiscard &&
          canPlayCard(
            focusedCard,
            topDiscard,
            displayState.activeColor,
            displayState.pendingDrawStack,
            displayState.activeSide,
            displayState.gameMode === 'flex' ? viewer.powerCardOn : false
          )
        ) {
          e.preventDefault();
          handleHumanPlayCard(focusedCard);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    displayState.phase,
    displayState.gameMode,
    displayState.activeSide,
    displayState.players,
    displayState.viewingPlayerIndex,
    displayState.currentPlayerIndex,
    displayState.discardPile,
    displayState.activeColor,
    displayState.pendingDrawStack,
    focusedCardIndex,
    rulesOpen,
    handleCallUno,
    handleHumanDraw,
    handleHumanPlayCard,
    handleKeepDrawnCard,
    handlePlayDrawnCard,
  ]);

  const activePlayer = displayState.players[displayState.currentPlayerIndex];
  const isViewerActiveModalOwner =
    displayState.currentPlayerIndex === displayState.viewingPlayerIndex &&
    Boolean(activePlayer) &&
    activePlayer?.type === 'human';

  const onlineHandlers = useMemo(
    () => ({
      connected: multiplayer.connected,
      connecting: multiplayer.connecting,
      roomLobby: multiplayer.roomLobby,
      mySeatIndex: multiplayer.mySeatIndex,
      error: multiplayer.error,
      initialInviteCode: multiplayer.initialInviteCode,
      onClearError: multiplayer.clearError,
      onCreateRoom: multiplayer.createRoom,
      onJoinRoom: multiplayer.joinRoom,
      onUpdateConfig: multiplayer.updateConfig,
      onUpdateMe: multiplayer.updateMe,
      onSwitchSeat: multiplayer.switchSeat,
      onStartGame: multiplayer.startGame,
      onLeaveRoom: multiplayer.leaveRoom,
    }),
    [multiplayer]
  );

  return (
    <>
      {displayState.phase === 'LOBBY' ? (
        <LobbyView
          settings={settings}
          onUpdateSettings={setSettings}
          onStartGame={handleStartGame}
          onOpenRules={() => setRulesOpen(true)}
          online={onlineHandlers}
        />
      ) : (
        <GameTableView
          state={displayState}
          settings={effectiveSettings}
          focusedCardIndex={focusedCardIndex}
          activeSignals={activeSignals}
          onFocusCardIndex={setFocusedCardIndex}
          onPlayCard={handleHumanPlayCard}
          onDrawCard={handleHumanDraw}
          onPlayDrawnCard={handlePlayDrawnCard}
          onKeepDrawnCard={handleKeepDrawnCard}
          onCallUno={handleCallUno}
          onCatchUno={handleCatchUno}
          onSendPartnerSignal={handleSendPartnerSignal}
          onSortHand={handleSortViewerHand}
          onSelectTheme={handleSelectTheme}
          onToggleSound={() =>
            setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
          }
          onToggleColorblind={() =>
            setSettings((s) => ({ ...s, colorblindSymbols: !s.colorblindSymbols }))
          }
          onOpenRules={() => setRulesOpen(true)}
          onExitToLobby={handleExitToLobby}
          roomCode={isOnlineGame ? multiplayer.roomLobby?.code : undefined}
        />
      )}

      {displayState.phase === 'CHOOSING_COLOR' && isViewerActiveModalOwner && activePlayer && (
        <WildColorModal
          playerName={activePlayer.name}
          activeSide={displayState.activeSide}
          cardValue={
            displayState.pendingWildCard
              ? getCardFace(displayState.pendingWildCard, displayState.activeSide).value
              : undefined
          }
          isOpeningWild={displayState.pendingWildCard === null && !displayState.pendingFlipWild}
          isFlipWild={Boolean(displayState.pendingFlipWild)}
          colorblindSymbols={effectiveSettings.colorblindSymbols}
          onSelectColor={handleSelectWildColor}
          onCancel={
            displayState.pendingWildCard && !displayState.pendingFlipWild
              ? handleCancelWildPlay
              : undefined
          }
        />
      )}

      {displayState.phase === 'CHOOSING_FLEX' &&
        displayState.pendingFlexCard &&
        isViewerActiveModalOwner &&
        activePlayer && (
          <FlexChoiceModal
            playerName={activePlayer.name}
            cardValue={getCardFace(displayState.pendingFlexCard, displayState.activeSide).value}
            onChoose={handleFlexChoice}
            onCancel={handleCancelFlexChoice}
          />
        )}

      {displayState.phase === 'CHOOSING_TARGET' &&
        displayState.pendingTargetCard &&
        isViewerActiveModalOwner &&
        activePlayer && (
          <TargetPlayerModal
            playerName={activePlayer.name}
            cardValue={
              displayState.pendingTargetCard.value === 'wild_forced_swap'
                ? 'wild_forced_swap'
                : displayState.pendingTargetCard.value === 'wild4'
                ? 'wild4'
                : 'wild_targeted_draw2'
            }
            players={displayState.players}
            currentPlayerIndex={displayState.currentPlayerIndex}
            onSelectTarget={handleSelectTargetPlayer}
            onCancel={handleCancelTargetPlay}
          />
        )}

      {displayState.phase === 'WILD4_CHALLENGE' &&
        displayState.wild4Challenge &&
        (isOnlineGame
          ? displayState.wild4Challenge.victimIndex === displayState.viewingPlayerIndex
          : displayState.players[displayState.wild4Challenge.victimIndex]?.type === 'human') && (
          <Wild4ChallengeModal
            challenge={displayState.wild4Challenge}
            offenderName={displayState.players[displayState.wild4Challenge.offenderIndex].name}
            victimName={displayState.players[displayState.wild4Challenge.victimIndex].name}
            colorblindSymbols={effectiveSettings.colorblindSymbols}
            onDecision={handleWild4ChallengeDecision}
          />
        )}

      {!isOnlineGame && displayState.phase === 'PASS_DEVICE' && activePlayer && (
        <PassDeviceCurtain
          nextPlayerName={activePlayer.name}
          onReveal={handleRevealAfterPass}
        />
      )}

      {(displayState.phase === 'ROUND_OVER' || displayState.phase === 'MATCH_OVER') &&
        displayState.roundSummary && (
          <RoundSummaryModal
            summary={displayState.roundSummary}
            isMatchOver={displayState.phase === 'MATCH_OVER'}
            targetScore={effectiveSettings.targetScore}
            colorblindSymbols={effectiveSettings.colorblindSymbols}
            isOnlineRoom={isOnlineGame}
            isOnlineHost={isOnlineHost}
            onNextRound={handleNextRound}
            onNewMatch={handleNewMatch}
            onBackToLobby={handleExitToLobby}
          />
        )}

      <RulesModal
        open={rulesOpen}
        defaultTab={
          effectiveSettings.gameMode === 'flex'
            ? 'flex'
            : effectiveSettings.gameMode === 'all_wild'
            ? 'all_wild'
            : effectiveSettings.gameMode === 'flip'
            ? 'flip'
            : 'classic'
        }
        onClose={() => setRulesOpen(false)}
      />
    </>
  );
}
