import { useCallback, useEffect, useRef, useState } from 'react';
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
  applyPowerCardAllRedReset,
  buildRoundSummary,
  canPlayCard,
  COLOR_LABELS,
  drawCardsFromPiles,
  drawUntilColor,
  getCardFace,
  getCardLabel,
  getColorMatchingCards,
  getHumanCount,
  getNextPlayerIndex,
  getOppositeSide,
  getPartnerIndex,
  isFlexColorOnlyMatch,
  pickBestColorForHand,
  sortHand,
  startNewRound,
} from './game/engine';
import { soundFx } from './game/sound';
import {
  CardColor,
  DEFAULT_LOBBY_SETTINGS,
  GamePhase,
  GameSpeed,
  GameState,
  LobbySettings,
  PARTNER_QUICK_SIGNALS,
  PartnerSignalKind,
  PartnerSignalMessage,
  PlayerState,
  TableTheme,
  UnoCard,
} from './game/types';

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

function transitionToTurn(
  players: PlayerState[],
  currentViewingIndex: number,
  nextPlayerIndex: number,
  targetPhase: GamePhase
): { phase: GamePhase; nextPhaseAfterPass: GamePhase; viewingPlayerIndex: number } {
  const humanCount = getHumanCount(players);
  const nextPlayer = players[nextPlayerIndex];

  if (humanCount > 1 && nextPlayer.type === 'human' && nextPlayerIndex !== currentViewingIndex) {
    return {
      phase: 'PASS_DEVICE',
      nextPhaseAfterPass: targetPhase,
      viewingPlayerIndex: nextPlayerIndex,
    };
  }

  if (nextPlayer.type === 'human') {
    return {
      phase: targetPhase,
      nextPhaseAfterPass: targetPhase,
      viewingPlayerIndex: nextPlayerIndex,
    };
  }

  return {
    phase: targetPhase,
    nextPhaseAfterPass: targetPhase,
    viewingPlayerIndex: currentViewingIndex,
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

  // Stores latest partner tactical request per bot player index so the bot acts on it next turn
  const pendingBotSignalsRef = useRef<Record<number, PartnerSignalKind>>({});
  const signalTimersRef = useRef<Record<number, number>>({});

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showBubbleSignal = useCallback(
    (senderIndex: number, kind: PartnerSignalKind, text: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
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

  const handleSendPartnerSignal = useCallback(
    (kind: PartnerSignalKind) => {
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
    [gameState.viewingPlayerIndex, gameState.gameMode, gameState.players, showBubbleSignal]
  );

  const finalizeRoundWin = useCallback(
    (
      baseState: GameState,
      players: PlayerState[],
      drawPile: UnoCard[],
      discardPile: UnoCard[],
      activeColor: CardColor,
      winnerIndex: number,
      bannerText: string
    ): GameState => {
      const { updatedPlayers, summary } = buildRoundSummary(
        players,
        winnerIndex,
        baseState.roundNumber,
        baseState.gameMode,
        baseState.activeSide
      );
      const target = settingsRef.current.targetScore;
      const isMatchOver = target === 0 || updatedPlayers[winnerIndex].score >= target;
      soundFx.roundWin(settingsRef.current.soundEnabled);

      return {
        ...baseState,
        phase: isMatchOver ? 'MATCH_OVER' : 'ROUND_OVER',
        players: updatedPlayers,
        drawPile,
        discardPile,
        activeColor,
        pendingDrawStack: null,
        pendingWildCard: null,
        pendingFlipWild: false,
        pendingTargetCard: null,
        pendingWild4BluffInfo: null,
        drawnPlayableCard: null,
        wild4Challenge: null,
        roundSummary: summary,
        banner: {
          id: Date.now(),
          text: bannerText,
          accent: activeColor,
        },
        ariaAnnouncement: summary.winningTeam
          ? `Team ${summary.winningTeam} wins round ${baseState.roundNumber} and earns ${summary.pointsEarned} points.`
          : `${updatedPlayers[winnerIndex].name} wins round ${baseState.roundNumber} and earns ${summary.pointsEarned} points.`,
      };
    },
    []
  );

  const applyCardPlay = useCallback(
    (
      prev: GameState,
      playerIndex: number,
      card: UnoCard,
      chosenColor?: CardColor,
      preCalledUno = false,
      chosenTargetIndex?: number,
      useFlexOverride?: boolean
    ): GameState => {
      const player = prev.players[playerIndex];
      const side = prev.activeSide;
      const face = getCardFace(card, side);
      const isAllWild = prev.gameMode === 'all_wild';
      const isFlex = prev.gameMode === 'flex';
      const topDiscard = prev.discardPile[prev.discardPile.length - 1];
      if (
        !topDiscard ||
        !canPlayCard(
          card,
          topDiscard,
          prev.activeColor,
          prev.pendingDrawStack,
          side,
          isFlex ? player.powerCardOn : false
        )
      ) {
        return prev;
      }

      const soundOn = settingsRef.current.soundEnabled;
      const allowStacking = settingsRef.current.allowStacking;
      const matchingBeforePlay = getColorMatchingCards(player.hand, prev.activeColor, side);
      const isChallengeableWildDraw =
        !isAllWild &&
        !isFlex &&
        (face.value === 'wild4' ||
          face.value === 'wild_draw2' ||
          face.value === 'wild_draw_color');
      const wasBluff = isChallengeableWildDraw && matchingBeforePlay.length > 0;

      const newHand = player.hand.filter((c) => c.id !== card.id);
      const nextDiscardPile = [...prev.discardPile, card];
      let nextDrawPile = [...prev.drawPile];
      const playerCount = prev.players.length;

      const playersAfterRemove: PlayerState[] = prev.players.map((p, idx) => {
        if (idx !== playerIndex) {
          return { ...p, unoVulnerable: false };
        }
        if (newHand.length === 1) {
          const isSafe = p.calledUno || preCalledUno;
          if (preCalledUno && !p.calledUno) {
            soundFx.unoCall(soundOn);
          }
          return {
            ...p,
            hand: newHand,
            calledUno: isSafe,
            unoVulnerable: !isSafe,
          };
        }
        return {
          ...p,
          hand: newHand,
          calledUno: false,
          unoVulnerable: false,
        };
      });

      // Player went out (0 cards left)
      if (newHand.length === 0) {
        let finalPlayers = playersAfterRemove;
        let finalDiscard = nextDiscardPile;
        const playedLabel = getCardLabel(card, side);
        let winBanner = `${player.name} went out with ${playedLabel}!`;
        const endColor: CardColor =
          face.color === 'black' ? chosenColor ?? prev.activeColor : face.color;

        if (
          face.value === 'draw1' ||
          face.value === 'draw2' ||
          face.value === 'wild_draw2' ||
          face.value === 'wild_targeted_draw2' ||
          face.value === 'wild4' ||
          face.value === 'draw5'
        ) {
          const addedDraw =
            face.value === 'draw1'
              ? 1
              : face.value === 'draw2' ||
                face.value === 'wild_draw2' ||
                face.value === 'wild_targeted_draw2'
              ? 2
              : face.value === 'wild4'
              ? 4
              : 5;
          const totalDraw = (prev.pendingDrawStack?.count ?? 0) + addedDraw;
          const victimIdx =
            chosenTargetIndex !== undefined && chosenTargetIndex !== playerIndex
              ? chosenTargetIndex
              : getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, totalDraw);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = playersAfterRemove.map((p, idx) =>
            idx === victimIdx ? { ...p, hand: [...p.hand, ...drawRes.drawn] } : p
          );
          winBanner = `${player.name} went out with ${playedLabel}! ${finalPlayers[victimIdx].name} draws ${totalDraw} for scoring.`;
        } else if (face.value === 'wild_draw_color') {
          const victimIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
          const drawRes = drawUntilColor(nextDrawPile, finalDiscard, endColor, side);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = playersAfterRemove.map((p, idx) =>
            idx === victimIdx ? { ...p, hand: [...p.hand, ...drawRes.drawn] } : p
          );
          winBanner = `${player.name} went out with ${playedLabel}! ${finalPlayers[victimIdx].name} drew ${drawRes.drawn.length} cards until ${COLOR_LABELS[endColor]} for scoring.`;
        }

        return finalizeRoundWin(
          prev,
          finalPlayers,
          nextDrawPile,
          finalDiscard,
          endColor,
          playerIndex,
          winBanner
        );
      }

      // UNO Flex: if human plays a flexAction card while Power Card is Green ✓, ask Standard vs Flex
      if (
        isFlex &&
        card.flexAction &&
        player.powerCardOn &&
        useFlexOverride === undefined &&
        player.type === 'human'
      ) {
        soundFx.playCard(soundOn);
        return {
          ...prev,
          phase: 'CHOOSING_FLEX',
          players: playersAfterRemove,
          drawPile: nextDrawPile,
          discardPile: nextDiscardPile,
          pendingFlexCard: card,
          pendingFlexSourcePhase:
            prev.phase === 'DRAWN_CARD_DECISION' ? 'DRAWN_CARD_DECISION' : 'PLAYING',
          pendingFlexPrevCalledUno: player.calledUno,
          drawnPlayableCard: null,
          banner: {
            id: Date.now(),
            text: `${player.name} played ${getCardLabel(card, side)} — keep Green ✓ or activate Flex?`,
            accent: prev.activeColor,
          },
          ariaAnnouncement: `${player.name} played ${getCardLabel(
            card,
            side
          )}. Choose Standard effect or Activate Flex, or press Escape to cancel.`,
        };
      }

      const flexColorOnlyUsed =
        isFlex && isFlexColorOnlyMatch(card, topDiscard, prev.activeColor, side);
      const usedFlex = isFlex && (Boolean(useFlexOverride) || flexColorOnlyUsed);

      // UNO All Wild target picker for Targeted Draw Two & Forced Swap (human)
      if (
        isAllWild &&
        (face.value === 'wild_targeted_draw2' || face.value === 'wild_forced_swap') &&
        chosenTargetIndex === undefined
      ) {
        soundFx.playCard(soundOn);
        return {
          ...prev,
          phase: 'CHOOSING_TARGET',
          players: playersAfterRemove,
          drawPile: nextDrawPile,
          discardPile: nextDiscardPile,
          pendingTargetCard: card,
          pendingTargetSourcePhase:
            prev.phase === 'DRAWN_CARD_DECISION' ? 'DRAWN_CARD_DECISION' : 'PLAYING',
          pendingTargetPrevCalledUno: player.calledUno,
          drawnPlayableCard: null,
          banner: {
            id: Date.now(),
            text: `${player.name} played ${getCardLabel(card, side)} — choose a target player or cancel`,
            accent: 'neutral',
          },
          ariaAnnouncement: `${player.name} played ${getCardLabel(
            card,
            side
          )}. Choose a target player or press Escape to cancel.`,
        };
      }

      // Human played Wild / Wild Draw in color-matching modes (including UNO Flex) -> prompt color picker
      if (!isAllWild && face.color === 'black' && !chosenColor) {
        soundFx.playCard(soundOn);
        return {
          ...prev,
          phase: 'CHOOSING_COLOR',
          players: playersAfterRemove,
          drawPile: nextDrawPile,
          discardPile: nextDiscardPile,
          pendingWildCard: card,
          pendingFlipWild: false,
          pendingWildUseFlex: usedFlex,
          pendingWildSourcePhase:
            prev.phase === 'DRAWN_CARD_DECISION' ? 'DRAWN_CARD_DECISION' : 'PLAYING',
          pendingWildPrevCalledUno: player.calledUno,
          pendingWild4BluffInfo: isChallengeableWildDraw
            ? {
                previousActiveColor: prev.activeColor,
                wasBluff,
                matchingCardsHeld: matchingBeforePlay,
              }
            : null,
          drawnPlayableCard: null,
          banner: {
            id: Date.now(),
            text: `${player.name} played ${getCardLabel(card, side)} — pick a color or cancel`,
            accent: 'neutral',
          },
          ariaAnnouncement: `${player.name} played ${getCardLabel(
            card,
            side
          )}. Choose the new active color or press Escape to cancel.`,
        };
      }

      let nextColor: CardColor =
        isAllWild ? prev.activeColor : face.color === 'black' ? chosenColor! : face.color;

      // UNO Flex: if human chose Flex Wild Target +2 or Flex Wild Draw Four (with color already chosen), prompt target
      if (
        isFlex &&
        usedFlex &&
        (face.value === 'wild_targeted_draw2' || face.value === 'wild4') &&
        chosenTargetIndex === undefined
      ) {
        soundFx.playCard(soundOn);
        return {
          ...prev,
          phase: 'CHOOSING_TARGET',
          players: playersAfterRemove,
          drawPile: nextDrawPile,
          discardPile: nextDiscardPile,
          activeColor: nextColor,
          pendingTargetCard: card,
          pendingTargetUseFlex: true,
          pendingTargetColor: nextColor,
          pendingTargetSourcePhase:
            prev.phase === 'DRAWN_CARD_DECISION' ? 'DRAWN_CARD_DECISION' : 'PLAYING',
          pendingTargetPrevCalledUno: player.calledUno,
          drawnPlayableCard: null,
          banner: {
            id: Date.now(),
            text: `${player.name} flexed ${getCardLabel(card, side)} (${COLOR_LABELS[nextColor]}) — pick any target player`,
            accent: nextColor,
          },
          ariaAnnouncement: `Choose a target player for ${getCardLabel(card, side)} or press Escape to cancel.`,
        };
      }

      let nextSide = side;
      let nextDirection = prev.direction;
      let nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
      let finalPlayers = playersAfterRemove;
      let finalDiscard = nextDiscardPile;
      let bannerText = `${player.name} played ${getCardLabel(card, side)}`;
      let targetPhase: GamePhase = 'PLAYING';
      let nextChallenge = null as GameState['wild4Challenge'];
      let nextDrawStack = prev.pendingDrawStack;

      // Apply Power Card flip for UNO Flex (usedFlex consumes Green ✓ -> Red ✘; powerFlip toggles; wild_all_flip flips all)
      let powerFlippedNote = '';
      if (isFlex) {
        if (face.value === 'wild_all_flip') {
          finalPlayers = finalPlayers.map((p) => ({ ...p, powerCardOn: !p.powerCardOn }));
          powerFlippedNote = ' · All Power Cards flipped!';
        } else if (usedFlex) {
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === playerIndex ? { ...p, powerCardOn: false } : p
          );
          powerFlippedNote = flexColorOnlyUsed
            ? ` · Flexed color (resumes ${COLOR_LABELS[nextColor]})`
            : ' · Power Card → Red ✘';
        } else if (card.powerFlip) {
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === playerIndex ? { ...p, powerCardOn: !p.powerCardOn } : p
          );
          const nowOn = finalPlayers[playerIndex].powerCardOn;
          powerFlippedNote = ` · Power Card → ${nowOn ? 'Green ✓' : 'Red ✘'}`;
        }
      }

      if (face.value === 'skip' || face.value === 'wild_skip') {
        soundFx.actionSkip(soundOn);
        nextDrawStack = null;
        if (isFlex && usedFlex) {
          nextPlayerIndex = playerIndex;
          bannerText = `${player.name} used Flex Skip — skips everyone and plays again!`;
        } else {
          const skippedIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played ${getCardLabel(card, side)} — ${
            finalPlayers[skippedIdx].name
          } is skipped`;
        }
      } else if (face.value === 'wild_skip2') {
        soundFx.actionSkip(soundOn);
        nextDrawStack = null;
        const skipped1 = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        const skipped2 = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
        if (playerCount <= 3) {
          nextPlayerIndex = playerIndex;
          bannerText =
            playerCount === 2
              ? `${player.name} played Wild Skip Two — ${finalPlayers[skipped1].name} skipped, plays again!`
              : `${player.name} played Wild Skip Two — ${finalPlayers[skipped1].name} & ${finalPlayers[skipped2].name} skipped, plays again!`;
        } else {
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 3);
          bannerText = `${player.name} played Wild Skip Two — ${finalPlayers[skipped1].name} & ${finalPlayers[skipped2].name} are skipped`;
        }
      } else if (face.value === 'skip_all') {
        soundFx.actionSkip(soundOn);
        nextDrawStack = null;
        nextPlayerIndex = playerIndex;
        bannerText = `${player.name} played Skip Everyone — takes another turn!`;
      } else if (face.value === 'reverse' || face.value === 'wild_reverse') {
        soundFx.actionReverse(soundOn);
        nextDrawStack = null;
        nextDirection = prev.direction === 1 ? -1 : 1;
        if (isFlex && usedFlex) {
          const skippedIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          nextPlayerIndex =
            playerCount === 2
              ? playerIndex
              : getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} used Flex Reverse — direction reversed & ${finalPlayers[skippedIdx].name} skipped`;
        } else if (playerCount === 2) {
          nextPlayerIndex = playerIndex;
          bannerText = `${player.name} played ${getCardLabel(
            card,
            side
          )} (acts as Skip in 2-player) — plays again`;
        } else {
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} reversed play direction`;
        }
      } else if (face.value === 'wild_targeted_draw2') {
        soundFx.actionDraw(soundOn);
        nextDrawStack = null;
        const targetIdx =
          isFlex && !usedFlex
            ? getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1)
            : chosenTargetIndex !== undefined && chosenTargetIndex !== playerIndex
            ? chosenTargetIndex
            : getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 2);
        nextDrawPile = drawRes.drawPile;
        finalDiscard = drawRes.discardPile;
        finalPlayers = finalPlayers.map((p, idx) =>
          idx === targetIdx
            ? {
                ...p,
                hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                calledUno: false,
                unoVulnerable: false,
              }
            : p
        );
        if (isFlex && !usedFlex) {
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played Wild Target +2 (${COLOR_LABELS[nextColor]}) — ${finalPlayers[targetIdx].name} draws 2 and loses turn`;
        } else {
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = isFlex
            ? `${player.name} flexed Target +2 (${COLOR_LABELS[nextColor]}) — ${finalPlayers[targetIdx].name} draws 2!`
            : `${player.name} hit ${finalPlayers[targetIdx].name} with Targeted +2 (turn continues normally)`;
        }
      } else if (face.value === 'wild_all_flip') {
        soundFx.flipSide(soundOn, false);
        nextDrawStack = null;
        nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        bannerText = `${player.name} played Wild All Flip — active color is ${COLOR_LABELS[nextColor]}`;
      } else if (face.value === 'wild_all_draw') {
        nextDrawStack = null;
        if (usedFlex) {
          soundFx.actionDraw(soundOn);
          for (let idx = 0; idx < finalPlayers.length; idx += 1) {
            if (idx === playerIndex) continue;
            const res = drawCardsFromPiles(nextDrawPile, finalDiscard, 2);
            nextDrawPile = res.drawPile;
            finalDiscard = res.discardPile;
            finalPlayers = finalPlayers.map((p, pIdx) =>
              pIdx === idx
                ? {
                    ...p,
                    hand: sortHand([...p.hand, ...res.drawn], nextSide),
                    calledUno: false,
                    unoVulnerable: false,
                  }
                : p
            );
          }
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} used Flex Wild All Draw (${COLOR_LABELS[nextColor]}) — every other player draws 2!`;
        } else {
          soundFx.playCard(soundOn);
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} played Wild All Draw (${COLOR_LABELS[nextColor]})`;
        }
      } else if (face.value === 'wild_forced_swap') {
        soundFx.flipSide(soundOn, true);
        nextDrawStack = null;
        const targetIdx =
          chosenTargetIndex !== undefined && chosenTargetIndex !== playerIndex
            ? chosenTargetIndex
            : getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        const myPostPlayHand = sortHand(finalPlayers[playerIndex].hand, nextSide);
        const targetHand = sortHand(finalPlayers[targetIdx].hand, nextSide);

        finalPlayers = finalPlayers.map((p, idx) => {
          if (idx === playerIndex) {
            const safeUno = targetHand.length === 1 && (player.calledUno || preCalledUno);
            if (targetHand.length === 1 && preCalledUno && !player.calledUno) {
              soundFx.unoCall(soundOn);
            }
            return {
              ...p,
              hand: targetHand,
              calledUno: safeUno,
              unoVulnerable: targetHand.length === 1 && !safeUno,
            };
          }
          if (idx === targetIdx) {
            return {
              ...p,
              hand: myPostPlayHand,
              calledUno: false,
              unoVulnerable: myPostPlayHand.length === 1,
            };
          }
          return p;
        });

        nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        bannerText = `${player.name} forced a hand swap with ${finalPlayers[targetIdx].name}!`;
      } else if (face.value === 'flip') {
        nextSide = getOppositeSide(side);
        soundFx.flipSide(soundOn, nextSide === 'dark');
        nextDrawStack = null;
        nextDrawPile = [...nextDrawPile].reverse();
        finalPlayers = finalPlayers.map((p) => ({
          ...p,
          hand: sortHand(p.hand, nextSide),
        }));

        const flippedTopFace = getCardFace(card, nextSide);
        const sideLabel = nextSide === 'dark' ? 'Dark Side' : 'Light Side';

        if (flippedTopFace.color === 'black') {
          if (player.type === 'human') {
            return {
              ...prev,
              phase: 'CHOOSING_COLOR',
              activeSide: nextSide,
              players: finalPlayers,
              drawPile: nextDrawPile,
              discardPile: finalDiscard,
              currentPlayerIndex: playerIndex,
              viewingPlayerIndex: playerIndex,
              pendingDrawStack: null,
              pendingWildCard: null,
              pendingFlipWild: true,
              pendingTargetCard: null,
              pendingWild4BluffInfo: null,
              drawnPlayableCard: null,
              wild4Challenge: null,
              banner: {
                id: Date.now(),
                text: `${player.name} flipped to the ${sideLabel} onto a Wild — pick the new color`,
                accent: 'neutral',
              },
              ariaAnnouncement: `Flipped to the ${sideLabel} onto a Wild card. Choose the new active color.`,
            };
          }
          nextColor = pickBestColorForHand(finalPlayers[playerIndex].hand, nextSide);
        } else {
          nextColor = flippedTopFace.color;
        }

        nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        bannerText = `${player.name} flipped the deck to the ${sideLabel}! Active color: ${COLOR_LABELS[nextColor]}`;
      } else if (face.value === 'draw1') {
        soundFx.actionDraw(soundOn);
        if (allowStacking) {
          const stackedCount = (prev.pendingDrawStack?.count ?? 0) + 1;
          nextDrawStack = { count: stackedCount, cardType: 'draw1' };
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} stacked Draw One (Total +${stackedCount}) — ${finalPlayers[nextPlayerIndex].name} may stack or take ${stackedCount}`;
        } else {
          nextDrawStack = null;
          const victimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 1);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === victimIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played Draw One — ${finalPlayers[victimIdx].name} draws 1 and loses turn`;
        }
      } else if (face.value === 'draw2') {
        soundFx.actionDraw(soundOn);
        if (isFlex && usedFlex) {
          nextDrawStack = null;
          for (let idx = 0; idx < finalPlayers.length; idx += 1) {
            if (idx === playerIndex) continue;
            const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 1);
            nextDrawPile = drawRes.drawPile;
            finalDiscard = drawRes.discardPile;
            finalPlayers = finalPlayers.map((p, pIdx) =>
              pIdx === idx
                ? {
                    ...p,
                    hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                    calledUno: false,
                    unoVulnerable: false,
                  }
                : p
            );
          }
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} used Flex Draw Two — every other player draws 1 card!`;
        } else if (!isFlex && allowStacking) {
          const stackedCount = (prev.pendingDrawStack?.count ?? 0) + 2;
          nextDrawStack = { count: stackedCount, cardType: 'draw2' };
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} stacked +2 (Total +${stackedCount}) — ${finalPlayers[nextPlayerIndex].name} may stack or take ${stackedCount}`;
        } else {
          nextDrawStack = null;
          const victimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 2);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === victimIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played +2 — ${finalPlayers[victimIdx].name} draws 2 and loses turn`;
        }
      } else if (face.value === 'draw5') {
        soundFx.actionDraw(soundOn);
        if (allowStacking) {
          const stackedCount = (prev.pendingDrawStack?.count ?? 0) + 5;
          nextDrawStack = { count: stackedCount, cardType: 'draw5' };
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          bannerText = `${player.name} stacked Draw Five (Total +${stackedCount}) — ${finalPlayers[nextPlayerIndex].name} may stack +5 or take ${stackedCount}`;
        } else {
          nextDrawStack = null;
          const victimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 5);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === victimIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played Draw Five — ${finalPlayers[victimIdx].name} draws 5 and loses turn`;
        }
      } else if (face.value === 'wild') {
        soundFx.playCard(soundOn);
        nextDrawStack = null;
        bannerText = isAllWild
          ? `${player.name} played Wild`
          : `${player.name} played Wild — active color is ${COLOR_LABELS[nextColor]}`;
      } else if (face.value === 'wild_draw2') {
        soundFx.actionDraw(soundOn);
        const victimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        if (allowStacking) {
          nextPlayerIndex = victimIdx;
          const stackedCount = (prev.pendingDrawStack?.count ?? 0) + 2;
          nextDrawStack = { count: stackedCount, cardType: 'wild_draw2' };
          targetPhase = 'PLAYING';
          bannerText = isAllWild
            ? `${player.name} stacked Wild +2 (Total +${stackedCount}) — ${finalPlayers[victimIdx].name} may stack or take ${stackedCount}`
            : `${player.name} stacked Wild Draw Two (${COLOR_LABELS[nextColor]}, Total +${stackedCount}) — ${finalPlayers[victimIdx].name} may stack or take ${stackedCount}`;
        } else if (isAllWild) {
          nextDrawStack = null;
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 2);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === victimIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played Wild Draw Two — ${finalPlayers[victimIdx].name} draws 2 and loses turn`;
        } else {
          nextPlayerIndex = victimIdx;
          nextDrawStack = null;
          targetPhase = 'WILD4_CHALLENGE';
          nextChallenge = {
            offenderIndex: playerIndex,
            victimIndex: victimIdx,
            previousActiveColor: prev.activeColor,
            chosenColor: nextColor,
            cardValue: 'wild_draw2',
            wasBluff,
            matchingCardsHeld: matchingBeforePlay,
          };
          bannerText = `${player.name} played Wild Draw Two (${COLOR_LABELS[nextColor]}) — ${finalPlayers[victimIdx].name} may accept or challenge`;
        }
      } else if (face.value === 'wild4') {
        soundFx.actionDraw(soundOn);
        const defaultVictimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        if (isFlex) {
          nextDrawStack = null;
          const targetIdx =
            usedFlex && chosenTargetIndex !== undefined && chosenTargetIndex !== playerIndex
              ? chosenTargetIndex
              : defaultVictimIdx;
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 4);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === targetIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = usedFlex
            ? getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1)
            : getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = usedFlex
            ? `${player.name} used Flex Wild +4 (${COLOR_LABELS[nextColor]}) — ${finalPlayers[targetIdx].name} draws 4!`
            : `${player.name} played Wild +4 (${COLOR_LABELS[nextColor]}) — ${finalPlayers[targetIdx].name} draws 4 and loses turn`;
        } else if (allowStacking) {
          nextPlayerIndex = defaultVictimIdx;
          const stackedCount = (prev.pendingDrawStack?.count ?? 0) + 4;
          nextDrawStack = { count: stackedCount, cardType: 'wild4' };
          targetPhase = 'PLAYING';
          bannerText = isAllWild
            ? `${player.name} stacked Wild +4 (Total +${stackedCount}) — ${finalPlayers[defaultVictimIdx].name} may stack +4 or take ${stackedCount}`
            : `${player.name} stacked Wild +4 (${COLOR_LABELS[nextColor]}, Total +${stackedCount}) — ${finalPlayers[defaultVictimIdx].name} may stack +4 or take ${stackedCount}`;
        } else if (isAllWild) {
          nextDrawStack = null;
          const drawRes = drawCardsFromPiles(nextDrawPile, finalDiscard, 4);
          nextDrawPile = drawRes.drawPile;
          finalDiscard = drawRes.discardPile;
          finalPlayers = finalPlayers.map((p, idx) =>
            idx === defaultVictimIdx
              ? {
                  ...p,
                  hand: sortHand([...p.hand, ...drawRes.drawn], nextSide),
                  calledUno: false,
                  unoVulnerable: false,
                }
              : p
          );
          nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 2);
          bannerText = `${player.name} played Wild Draw Four — ${finalPlayers[defaultVictimIdx].name} draws 4 and loses turn`;
        } else {
          nextPlayerIndex = defaultVictimIdx;
          nextDrawStack = null;
          targetPhase = 'WILD4_CHALLENGE';
          nextChallenge = {
            offenderIndex: playerIndex,
            victimIndex: defaultVictimIdx,
            previousActiveColor: prev.activeColor,
            chosenColor: nextColor,
            cardValue: 'wild4',
            wasBluff,
            matchingCardsHeld: matchingBeforePlay,
          };
          bannerText = `${player.name} played Wild +4 (${COLOR_LABELS[nextColor]}) — ${finalPlayers[defaultVictimIdx].name} may accept or challenge`;
        }
      } else if (face.value === 'wild_draw_color') {
        soundFx.actionDraw(soundOn);
        const victimIdx = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
        nextPlayerIndex = victimIdx;
        nextDrawStack = null;
        targetPhase = 'WILD4_CHALLENGE';
        nextChallenge = {
          offenderIndex: playerIndex,
          victimIndex: victimIdx,
          previousActiveColor: prev.activeColor,
          chosenColor: nextColor,
          cardValue: 'wild_draw_color',
          wasBluff,
          matchingCardsHeld: matchingBeforePlay,
        };
        bannerText = `${player.name} played Wild Draw Color (${COLOR_LABELS[nextColor]}) — ${finalPlayers[victimIdx].name} may draw until ${COLOR_LABELS[nextColor]} or challenge`;
      } else {
        soundFx.playCard(soundOn);
        nextDrawStack = null;
      }

      if (isFlex) {
        const resetRes = applyPowerCardAllRedReset(finalPlayers);
        finalPlayers = resetRes.players;
        if (powerFlippedNote) {
          bannerText += powerFlippedNote;
        }
        if (resetRes.didReset) {
          bannerText += ' · All Red! Power Cards reset to Green ✓';
        }
      }

      if (
        finalPlayers[playerIndex].hand.length === 1 &&
        finalPlayers[playerIndex].calledUno
      ) {
        bannerText += ` · ${player.name} called UNO!`;
      }

      const transition = transitionToTurn(
        finalPlayers,
        prev.viewingPlayerIndex,
        nextPlayerIndex,
        targetPhase
      );

      return {
        ...prev,
        phase: transition.phase,
        activeSide: nextSide,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: finalPlayers,
        drawPile: nextDrawPile,
        discardPile: finalDiscard,
        activeColor: nextColor,
        direction: nextDirection,
        currentPlayerIndex: nextPlayerIndex,
        pendingDrawStack: nextDrawStack,
        pendingWildCard: null,
        pendingFlipWild: false,
        pendingWildUseFlex: false,
        pendingTargetCard: null,
        pendingTargetUseFlex: false,
        pendingTargetColor: undefined,
        pendingFlexCard: null,
        pendingWild4BluffInfo: null,
        drawnPlayableCard: null,
        wild4Challenge: nextChallenge,
        banner: {
          id: Date.now(),
          text: bannerText,
          accent: isAllWild ? 'neutral' : nextColor,
        },
        ariaAnnouncement: `${bannerText}. ${finalPlayers[nextPlayerIndex].name}'s turn.`,
      };
    },
    [finalizeRoundWin]
  );

  const handleStartGame = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState(startNewRound(settingsRef.current, undefined, 1, 0));
  }, []);

  const handleNextRound = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState((prev) =>
      startNewRound(
        settingsRef.current,
        prev.players,
        prev.roundNumber + 1,
        prev.dealerIndex + 1
      )
    );
  }, []);

  const handleNewMatch = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setFocusedCardIndex(0);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState(startNewRound(settingsRef.current, undefined, 1, 0));
  }, []);

  const handleExitToLobby = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setActiveSignals({});
    pendingBotSignalsRef.current = {};
    setGameState(createIdleLobbyState());
  }, []);

  const handleHumanPlayCard = useCallback(
    (card: UnoCard) => {
      setGameState((prev) => {
        if (prev.phase !== 'PLAYING') return prev;
        if (prev.currentPlayerIndex !== prev.viewingPlayerIndex) return prev;
        if (prev.players[prev.currentPlayerIndex]?.type !== 'human') return prev;
        return applyCardPlay(prev, prev.currentPlayerIndex, card);
      });
    },
    [applyCardPlay]
  );

  const handleCancelFlexChoice = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      if (prev.phase !== 'CHOOSING_FLEX' || !prev.pendingFlexCard) {
        return prev;
      }
      const returnedCard = prev.pendingFlexCard;
      const sourcePhase = prev.pendingFlexSourcePhase ?? 'PLAYING';
      const restoredCalledUno = prev.pendingFlexPrevCalledUno ?? false;

      const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.currentPlayerIndex
          ? {
              ...p,
              hand: sortHand([...p.hand, returnedCard], prev.activeSide),
              calledUno: restoredCalledUno,
              unoVulnerable: false,
            }
          : p
      );

      const text = `Cancelled ${getCardLabel(returnedCard, prev.activeSide)} — returned to hand`;
      return {
        ...prev,
        phase: sourcePhase,
        players: updatedPlayers,
        discardPile: updatedDiscard,
        pendingFlexCard: null,
        pendingFlexSourcePhase: undefined,
        pendingFlexPrevCalledUno: undefined,
        drawnPlayableCard: sourcePhase === 'DRAWN_CARD_DECISION' ? returnedCard : null,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: text,
      };
    });
  }, []);

  const handleFlexChoice = useCallback(
    (useFlex: boolean) => {
      soundFx.click(settingsRef.current.soundEnabled);
      setGameState((prev) => {
        if (prev.phase !== 'CHOOSING_FLEX' || !prev.pendingFlexCard) {
          return prev;
        }
        const playerIdx = prev.currentPlayerIndex;
        const card = prev.pendingFlexCard;
        const sourcePhase = prev.pendingFlexSourcePhase ?? 'PLAYING';
        const updatedDiscard = prev.discardPile.filter((c) => c.id !== card.id);
        const restoredPlayers = prev.players.map((p, idx) =>
          idx === playerIdx
            ? {
                ...p,
                hand: [...p.hand, card],
                calledUno: prev.pendingFlexPrevCalledUno ?? p.calledUno,
              }
            : p
        );
        const restoredState: GameState = {
          ...prev,
          phase: sourcePhase,
          players: restoredPlayers,
          discardPile: updatedDiscard,
          pendingFlexCard: null,
          pendingFlexSourcePhase: undefined,
          pendingFlexPrevCalledUno: undefined,
        };
        return applyCardPlay(restoredState, playerIdx, card, undefined, false, undefined, useFlex);
      });
    },
    [applyCardPlay]
  );

  const handleCancelWildPlay = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      if (prev.phase !== 'CHOOSING_COLOR' || !prev.pendingWildCard || prev.pendingFlipWild) {
        return prev;
      }
      const returnedCard = prev.pendingWildCard;
      const sourcePhase = prev.pendingWildSourcePhase ?? 'PLAYING';
      const restoredCalledUno = prev.pendingWildPrevCalledUno ?? false;

      const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.currentPlayerIndex
          ? {
              ...p,
              hand: sortHand([...p.hand, returnedCard], prev.activeSide),
              calledUno: restoredCalledUno,
              unoVulnerable: false,
            }
          : p
      );

      const text = `Cancelled ${getCardLabel(returnedCard, prev.activeSide)} — returned to hand`;
      return {
        ...prev,
        phase: sourcePhase,
        players: updatedPlayers,
        discardPile: updatedDiscard,
        pendingWildCard: null,
        pendingFlipWild: false,
        pendingWildUseFlex: false,
        pendingWildSourcePhase: undefined,
        pendingWildPrevCalledUno: undefined,
        pendingWild4BluffInfo: null,
        drawnPlayableCard: sourcePhase === 'DRAWN_CARD_DECISION' ? returnedCard : null,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: text,
      };
    });
  }, []);

  const handleCancelTargetPlay = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      if (prev.phase !== 'CHOOSING_TARGET' || !prev.pendingTargetCard) {
        return prev;
      }
      const returnedCard = prev.pendingTargetCard;
      const sourcePhase = prev.pendingTargetSourcePhase ?? 'PLAYING';
      const restoredCalledUno = prev.pendingTargetPrevCalledUno ?? false;

      const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.currentPlayerIndex
          ? {
              ...p,
              hand: sortHand([...p.hand, returnedCard], prev.activeSide),
              calledUno: restoredCalledUno,
              unoVulnerable: false,
            }
          : p
      );

      const text = `Cancelled ${getCardLabel(returnedCard, prev.activeSide)} — returned to hand`;
      return {
        ...prev,
        phase: sourcePhase,
        players: updatedPlayers,
        discardPile: updatedDiscard,
        pendingTargetCard: null,
        pendingTargetUseFlex: false,
        pendingTargetColor: undefined,
        pendingTargetSourcePhase: undefined,
        pendingTargetPrevCalledUno: undefined,
        drawnPlayableCard: sourcePhase === 'DRAWN_CARD_DECISION' ? returnedCard : null,
        banner: { id: Date.now(), text, accent: 'neutral' },
        ariaAnnouncement: text,
      };
    });
  }, []);

  const handleSelectTargetPlayer = useCallback(
    (targetIdx: number) => {
      setGameState((prev) => {
        if (prev.phase !== 'CHOOSING_TARGET' || !prev.pendingTargetCard) return prev;
        const playerIdx = prev.currentPlayerIndex;
        if (targetIdx === playerIdx || !prev.players[targetIdx]) return prev;

        if (prev.gameMode === 'flex') {
          const returnedCard = prev.pendingTargetCard;
          const sourcePhase = prev.pendingTargetSourcePhase ?? 'PLAYING';
          const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
          const restoredPlayers = prev.players.map((p, idx) =>
            idx === playerIdx
              ? {
                  ...p,
                  hand: [...p.hand, returnedCard],
                  calledUno: prev.pendingTargetPrevCalledUno ?? p.calledUno,
                }
              : p
          );
          const restoredState: GameState = {
            ...prev,
            phase: sourcePhase,
            players: restoredPlayers,
            discardPile: updatedDiscard,
            pendingTargetCard: null,
            pendingTargetUseFlex: false,
            pendingTargetColor: undefined,
            pendingTargetSourcePhase: undefined,
            pendingTargetPrevCalledUno: undefined,
          };
          return applyCardPlay(
            restoredState,
            playerIdx,
            returnedCard,
            prev.pendingTargetColor ?? prev.activeColor,
            false,
            targetIdx,
            prev.pendingTargetUseFlex ?? true
          );
        }

      const card = prev.pendingTargetCard;
      const player = prev.players[playerIdx];
      const playerCount = prev.players.length;
      const soundOn = settingsRef.current.soundEnabled;
      const side = prev.activeSide;
      let nextDrawPile = prev.drawPile;
      let nextDiscardPile = prev.discardPile;
      let finalPlayers = prev.players;
      let bannerText = '';

      if (card.value === 'wild_targeted_draw2') {
        soundFx.actionDraw(soundOn);
        const drawRes = drawCardsFromPiles(nextDrawPile, nextDiscardPile, 2);
        nextDrawPile = drawRes.drawPile;
        nextDiscardPile = drawRes.discardPile;
        finalPlayers = prev.players.map((p, idx) =>
          idx === targetIdx
            ? {
                ...p,
                hand: sortHand([...p.hand, ...drawRes.drawn], side),
                calledUno: false,
                unoVulnerable: false,
              }
            : p
        );
        bannerText = `${player.name} hit ${finalPlayers[targetIdx].name} with Targeted +2 (turn continues normally)`;
      } else {
        soundFx.flipSide(soundOn, true);
        const myHand = sortHand(prev.players[playerIdx].hand, side);
        const targetHand = sortHand(prev.players[targetIdx].hand, side);

        finalPlayers = prev.players.map((p, idx) => {
          if (idx === playerIdx) {
            const safeUno = targetHand.length === 1 && player.calledUno;
            return {
              ...p,
              hand: targetHand,
              calledUno: safeUno,
              unoVulnerable: targetHand.length === 1 && !safeUno,
            };
          }
          if (idx === targetIdx) {
            return {
              ...p,
              hand: myHand,
              calledUno: false,
              unoVulnerable: myHand.length === 1,
            };
          }
          return p;
        });
        bannerText = `${player.name} forced a hand swap with ${finalPlayers[targetIdx].name}!`;
      }

      const nextIdx = getNextPlayerIndex(playerIdx, prev.direction, playerCount, 1);
      const transition = transitionToTurn(
        finalPlayers,
        prev.viewingPlayerIndex,
        nextIdx,
        'PLAYING'
      );

      return {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: finalPlayers,
        drawPile: nextDrawPile,
        discardPile: nextDiscardPile,
        currentPlayerIndex: nextIdx,
        pendingTargetCard: null,
        pendingTargetSourcePhase: undefined,
        pendingTargetPrevCalledUno: undefined,
        banner: { id: Date.now(), text: bannerText, accent: 'neutral' },
        ariaAnnouncement: `${bannerText}. ${finalPlayers[nextIdx].name}'s turn.`,
      };
      });
    },
    [applyCardPlay]
  );

  const handleSelectWildColor = useCallback((color: CardColor) => {
    soundFx.wildSelect(settingsRef.current.soundEnabled);
    const allowStacking = settingsRef.current.allowStacking;

    setGameState((prev) => {
      if (prev.phase !== 'CHOOSING_COLOR') return prev;
      const player = prev.players[prev.currentPlayerIndex];
      const playerCount = prev.players.length;

      // Case 1: Flip card flipped onto a Wild face -> set color and advance turn
      if (prev.pendingFlipWild) {
        const nextIdx = getNextPlayerIndex(
          prev.currentPlayerIndex,
          prev.direction,
          playerCount,
          1
        );
        const transition = transitionToTurn(
          prev.players,
          prev.viewingPlayerIndex,
          nextIdx,
          'PLAYING'
        );
        const sideLabel = prev.activeSide === 'dark' ? 'Dark Side' : 'Light Side';
        const bannerText = `${player.name} flipped to the ${sideLabel} — active color is ${COLOR_LABELS[color]}`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          activeColor: color,
          currentPlayerIndex: nextIdx,
          pendingFlipWild: false,
          pendingWildCard: null,
          banner: { id: Date.now(), text: bannerText, accent: color },
          ariaAnnouncement: `${bannerText}. ${prev.players[nextIdx].name}'s turn.`,
        };
      }

      // Case 2: Opening card of the round was a Wild
      if (!prev.pendingWildCard) {
        return {
          ...prev,
          phase: 'PLAYING',
          activeColor: color,
          banner: {
            id: Date.now(),
            text: `${player.name} chose ${COLOR_LABELS[color]} — ${player.name}'s turn`,
            accent: color,
          },
          ariaAnnouncement: `Starting color set to ${COLOR_LABELS[color]}. ${player.name}'s turn.`,
        };
      }

      const card = prev.pendingWildCard;
      const face = getCardFace(card, prev.activeSide);

      if (prev.gameMode === 'flex') {
        const sourcePhase = prev.pendingWildSourcePhase ?? 'PLAYING';
        const useFlexChoice = Boolean(prev.pendingWildUseFlex);
        const updatedDiscard = prev.discardPile.filter((c) => c.id !== card.id);
        const restoredPlayers = prev.players.map((p, idx) =>
          idx === prev.currentPlayerIndex
            ? {
                ...p,
                hand: [...p.hand, card],
                calledUno: prev.pendingWildPrevCalledUno ?? p.calledUno,
              }
            : p
        );
        const restoredState: GameState = {
          ...prev,
          phase: sourcePhase,
          players: restoredPlayers,
          discardPile: updatedDiscard,
          pendingWildCard: null,
          pendingFlipWild: false,
          pendingWildUseFlex: false,
          pendingWildSourcePhase: undefined,
          pendingWildPrevCalledUno: undefined,
          pendingWild4BluffInfo: null,
        };
        return applyCardPlay(
          restoredState,
          prev.currentPlayerIndex,
          card,
          color,
          false,
          undefined,
          useFlexChoice
        );
      }

      if (face.value === 'wild') {
        const nextIdx = getNextPlayerIndex(
          prev.currentPlayerIndex,
          prev.direction,
          playerCount,
          1
        );
        const transition = transitionToTurn(
          prev.players,
          prev.viewingPlayerIndex,
          nextIdx,
          'PLAYING'
        );
        const bannerText = `${player.name} played Wild — active color is ${COLOR_LABELS[color]}`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          activeColor: color,
          currentPlayerIndex: nextIdx,
          pendingDrawStack: null,
          pendingWildCard: null,
          pendingFlipWild: false,
          pendingWild4BluffInfo: null,
          banner: {
            id: Date.now(),
            text: bannerText,
            accent: color,
          },
          ariaAnnouncement: `${bannerText}. ${prev.players[nextIdx].name}'s turn.`,
        };
      }

      // Case 3: Wild Draw Two / Wild Draw Four / Wild Draw Color
      const victimIdx = getNextPlayerIndex(
        prev.currentPlayerIndex,
        prev.direction,
        playerCount,
        1
      );

      if (allowStacking && (face.value === 'wild4' || face.value === 'wild_draw2')) {
        const added = face.value === 'wild_draw2' ? 2 : 4;
        const stackedCount = (prev.pendingDrawStack?.count ?? 0) + added;
        const transition = transitionToTurn(
          prev.players,
          prev.viewingPlayerIndex,
          victimIdx,
          'PLAYING'
        );
        const cardLabel = face.value === 'wild_draw2' ? 'Wild Draw Two' : 'Wild +4';
        const bannerText = `${player.name} stacked ${cardLabel} (${COLOR_LABELS[color]}, Total +${stackedCount}) — ${prev.players[victimIdx].name} may stack or take ${stackedCount}`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          activeColor: color,
          currentPlayerIndex: victimIdx,
          pendingDrawStack: {
            count: stackedCount,
            cardType: face.value === 'wild_draw2' ? 'wild_draw2' : 'wild4',
          },
          pendingWildCard: null,
          pendingFlipWild: false,
          pendingWild4BluffInfo: null,
          banner: {
            id: Date.now(),
            text: bannerText,
            accent: color,
          },
          ariaAnnouncement: bannerText,
        };
      }

      // Official Wild Draw Challenge flow (wild4, wild_draw2, wild_draw_color)
      const bluffInfo = prev.pendingWild4BluffInfo ?? {
        previousActiveColor: prev.activeColor,
        wasBluff: false,
        matchingCardsHeld: [],
      };
      const challengeCardValue: 'wild4' | 'wild_draw2' | 'wild_draw_color' =
        face.value === 'wild_draw_color'
          ? 'wild_draw_color'
          : face.value === 'wild_draw2'
          ? 'wild_draw2'
          : 'wild4';

      const transition = transitionToTurn(
        prev.players,
        prev.viewingPlayerIndex,
        victimIdx,
        'WILD4_CHALLENGE'
      );
      const cardName =
        challengeCardValue === 'wild_draw_color'
          ? 'Wild Draw Color'
          : challengeCardValue === 'wild_draw2'
          ? 'Wild Draw Two'
          : 'Wild +4';
      const bannerText = `${player.name} played ${cardName} (${COLOR_LABELS[color]}) — ${prev.players[victimIdx].name} may accept or challenge`;

      return {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        activeColor: color,
        currentPlayerIndex: victimIdx,
        pendingDrawStack: null,
        pendingWildCard: null,
        pendingFlipWild: false,
        pendingWild4BluffInfo: null,
        wild4Challenge: {
          offenderIndex: prev.currentPlayerIndex,
          victimIndex: victimIdx,
          previousActiveColor: bluffInfo.previousActiveColor,
          chosenColor: color,
          cardValue: challengeCardValue,
          wasBluff: bluffInfo.wasBluff,
          matchingCardsHeld: bluffInfo.matchingCardsHeld,
        },
        banner: {
          id: Date.now(),
          text: bannerText,
          accent: color,
        },
        ariaAnnouncement: bannerText,
      };
    });
  }, [applyCardPlay]);

  const handleWild4ChallengeDecision = useCallback((challengeBluff: boolean) => {
    setGameState((prev) => {
      if (prev.phase !== 'WILD4_CHALLENGE' || !prev.wild4Challenge) return prev;
      const { offenderIndex, victimIndex, previousActiveColor, chosenColor, cardValue, wasBluff } =
        prev.wild4Challenge;
      const offender = prev.players[offenderIndex];
      const victim = prev.players[victimIndex];
      const playerCount = prev.players.length;
      const soundOn = settingsRef.current.soundEnabled;
      const side = prev.activeSide;

      const fixedBaseCount = cardValue === 'wild_draw2' ? 2 : 4;
      const fixedFailCount = cardValue === 'wild_draw2' ? 4 : 6;

      if (!challengeBluff) {
        soundFx.actionDraw(soundOn);
        const drawRes =
          cardValue === 'wild_draw_color'
            ? drawUntilColor(prev.drawPile, prev.discardPile, chosenColor, side)
            : drawCardsFromPiles(prev.drawPile, prev.discardPile, fixedBaseCount);

        const updatedPlayers = prev.players.map((p, idx) =>
          idx === victimIndex
            ? {
                ...p,
                hand: sortHand([...p.hand, ...drawRes.drawn], side),
                calledUno: false,
                unoVulnerable: false,
              }
            : p
        );
        const nextIdx = getNextPlayerIndex(victimIndex, prev.direction, playerCount, 1);
        const transition = transitionToTurn(
          updatedPlayers,
          prev.viewingPlayerIndex,
          nextIdx,
          'PLAYING'
        );
        const text =
          cardValue === 'wild_draw_color'
            ? `${victim.name} drew ${drawRes.drawn.length} cards until ${COLOR_LABELS[chosenColor]} and lost turn`
            : `${victim.name} accepted +${fixedBaseCount} and drew ${drawRes.drawn.length} cards`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          players: updatedPlayers,
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
          currentPlayerIndex: nextIdx,
          wild4Challenge: null,
          banner: { id: Date.now(), text, accent: prev.activeColor },
          ariaAnnouncement: `${text}. ${updatedPlayers[nextIdx].name}'s turn.`,
        };
      }

      if (wasBluff) {
        soundFx.unoCall(soundOn);
        const drawRes =
          cardValue === 'wild_draw_color'
            ? drawUntilColor(prev.drawPile, prev.discardPile, chosenColor, side)
            : drawCardsFromPiles(prev.drawPile, prev.discardPile, fixedBaseCount);

        const updatedPlayers = prev.players.map((p, idx) =>
          idx === offenderIndex
            ? {
                ...p,
                hand: sortHand([...p.hand, ...drawRes.drawn], side),
                calledUno: false,
                unoVulnerable: false,
              }
            : p
        );
        const transition = transitionToTurn(
          updatedPlayers,
          prev.viewingPlayerIndex,
          victimIndex,
          'PLAYING'
        );
        const text =
          cardValue === 'wild_draw_color'
            ? `Bluff caught! ${offender.name} held ${COLOR_LABELS[previousActiveColor]} and drew ${drawRes.drawn.length} cards until ${COLOR_LABELS[chosenColor]} — ${victim.name}'s turn`
            : `Bluff caught! ${offender.name} held ${COLOR_LABELS[previousActiveColor]} and draws ${drawRes.drawn.length} — ${victim.name}'s turn`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          players: updatedPlayers,
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
          currentPlayerIndex: victimIndex,
          wild4Challenge: null,
          banner: { id: Date.now(), text, accent: prev.activeColor },
          ariaAnnouncement: text,
        };
      }

      soundFx.penalty(soundOn);
      let drawnCards: UnoCard[] = [];
      let nextDrawPile = prev.drawPile;
      let nextDiscardPile = prev.discardPile;

      if (cardValue === 'wild_draw_color') {
        const untilRes = drawUntilColor(nextDrawPile, nextDiscardPile, chosenColor, side);
        const extraRes = drawCardsFromPiles(untilRes.drawPile, untilRes.discardPile, 2);
        drawnCards = [...untilRes.drawn, ...extraRes.drawn];
        nextDrawPile = extraRes.drawPile;
        nextDiscardPile = extraRes.discardPile;
      } else {
        const failRes = drawCardsFromPiles(nextDrawPile, nextDiscardPile, fixedFailCount);
        drawnCards = failRes.drawn;
        nextDrawPile = failRes.drawPile;
        nextDiscardPile = failRes.discardPile;
      }

      const updatedPlayers = prev.players.map((p, idx) =>
        idx === victimIndex
          ? {
              ...p,
              hand: sortHand([...p.hand, ...drawnCards], side),
              calledUno: false,
              unoVulnerable: false,
            }
          : p
      );
      const nextIdx = getNextPlayerIndex(victimIndex, prev.direction, playerCount, 1);
      const transition = transitionToTurn(
        updatedPlayers,
        prev.viewingPlayerIndex,
        nextIdx,
        'PLAYING'
      );
      const text =
        cardValue === 'wild_draw_color'
          ? `Challenge failed! ${offender.name} had no ${COLOR_LABELS[previousActiveColor]} — ${victim.name} drew ${drawnCards.length} cards (until ${COLOR_LABELS[chosenColor]} + 2)`
          : `Challenge failed! ${offender.name} had no ${COLOR_LABELS[previousActiveColor]} — ${victim.name} draws ${drawnCards.length}`;
      return {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: updatedPlayers,
        drawPile: nextDrawPile,
        discardPile: nextDiscardPile,
        currentPlayerIndex: nextIdx,
        wild4Challenge: null,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: `${text}. ${updatedPlayers[nextIdx].name}'s turn.`,
      };
    });
  }, []);

  const executeDrawCard = useCallback(
    (prev: GameState, playerIndex: number): GameState => {
      const player = prev.players[playerIndex];
      const topDiscard = prev.discardPile[prev.discardPile.length - 1];
      const soundOn = settingsRef.current.soundEnabled;
      const playerCount = prev.players.length;
      const side = prev.activeSide;

      // Case A: Accepting an active stacked penalty (+1 / +2 / +4 / +5)
      if (prev.pendingDrawStack) {
        soundFx.actionDraw(soundOn);
        const penaltyCount = prev.pendingDrawStack.count;
        const drawRes = drawCardsFromPiles(prev.drawPile, prev.discardPile, penaltyCount);
        const updatedPlayers = prev.players.map((p, idx) => {
          if (idx !== playerIndex) return { ...p, unoVulnerable: false };
          const combined = [...p.hand, ...drawRes.drawn];
          return {
            ...p,
            hand: sortHand(combined, side),
            calledUno: false,
            unoVulnerable: false,
          };
        });
        const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
        const transition = transitionToTurn(
          updatedPlayers,
          prev.viewingPlayerIndex,
          nextIdx,
          'PLAYING'
        );
        const text = `${player.name} took +${penaltyCount} stacked cards and lost their turn`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          players: updatedPlayers,
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
          currentPlayerIndex: nextIdx,
          pendingDrawStack: null,
          drawnPlayableCard: null,
          banner: { id: Date.now(), text, accent: prev.activeColor },
          ariaAnnouncement: `${text}. ${updatedPlayers[nextIdx].name}'s turn.`,
        };
      }

      // Case B: Regular official 1-card draw (auto-clustered by color on activeSide!)
      soundFx.drawCard(soundOn);
      const drawRes = drawCardsFromPiles(prev.drawPile, prev.discardPile, 1);
      const drawnCard = drawRes.drawn[0];

      const playersCleared = prev.players.map((p, idx) => {
        if (idx !== playerIndex) return { ...p, unoVulnerable: false };
        if (!drawnCard) return p;
        return {
          ...p,
          hand: sortHand([...p.hand, drawnCard], side),
          calledUno: false,
          unoVulnerable: false,
        };
      });

      if (!drawnCard) {
        const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
        const transition = transitionToTurn(
          playersCleared,
          prev.viewingPlayerIndex,
          nextIdx,
          'PLAYING'
        );
        const text = `Deck empty — ${player.name} passes`;
        return {
          ...prev,
          phase: transition.phase,
          nextPhaseAfterPass: transition.nextPhaseAfterPass,
          viewingPlayerIndex: transition.viewingPlayerIndex,
          players: playersCleared,
          currentPlayerIndex: nextIdx,
          banner: { id: Date.now(), text, accent: prev.activeColor },
          ariaAnnouncement: text,
        };
      }

      const drawnIsPlayable =
        topDiscard &&
        canPlayCard(
          drawnCard,
          topDiscard,
          prev.activeColor,
          null,
          side,
          prev.gameMode === 'flex' ? player.powerCardOn : false
        );

      if (drawnIsPlayable) {
        if (player.type === 'human') {
          const text = `Drew ${getCardLabel(drawnCard, side)} — play it now or keep & pass`;
          return {
            ...prev,
            phase: 'DRAWN_CARD_DECISION',
            players: playersCleared,
            drawPile: drawRes.drawPile,
            discardPile: drawRes.discardPile,
            drawnPlayableCard: drawnCard,
            banner: { id: Date.now(), text, accent: prev.activeColor },
            ariaAnnouncement: text,
          };
        }

        const shouldPlay = player.difficulty === 'casual' ? Math.random() < 0.85 : true;
        if (shouldPlay) {
          const intermediateState: GameState = {
            ...prev,
            players: playersCleared,
            drawPile: drawRes.drawPile,
            discardPile: drawRes.discardPile,
          };
          const drawnFace = getCardFace(drawnCard, side);
          const chosenColor =
            drawnFace.color === 'black'
              ? pickBestColorForHand(
                  playersCleared[playerIndex].hand.filter((c) => c.id !== drawnCard.id),
                  side
                )
              : undefined;
          let chosenTargetIndex: number | undefined;
          if (
            prev.gameMode === 'all_wild' &&
            (drawnFace.value === 'wild_targeted_draw2' || drawnFace.value === 'wild_forced_swap')
          ) {
            const opponents = playersCleared
              .map((p, idx) => ({ idx, count: p.hand.length }))
              .filter((o) => o.idx !== playerIndex)
              .sort((a, b) => a.count - b.count);
            chosenTargetIndex = opponents[0]?.idx;
          }
          return applyCardPlay(
            intermediateState,
            playerIndex,
            drawnCard,
            chosenColor,
            false,
            chosenTargetIndex,
            prev.gameMode === 'flex' ? false : undefined
          );
        }
      }

      const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
      const transition = transitionToTurn(
        playersCleared,
        prev.viewingPlayerIndex,
        nextIdx,
        'PLAYING'
      );
      const text = `${player.name} drew 1 card${drawRes.reshuffled ? ' (discard reshuffled)' : ''}`;
      return {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: playersCleared,
        drawPile: drawRes.drawPile,
        discardPile: drawRes.discardPile,
        currentPlayerIndex: nextIdx,
        drawnPlayableCard: null,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: `${text}. ${playersCleared[nextIdx].name}'s turn.`,
      };
    },
    [applyCardPlay]
  );

  const handleHumanDraw = useCallback(() => {
    setGameState((prev) => {
      if (prev.phase !== 'PLAYING') return prev;
      if (prev.currentPlayerIndex !== prev.viewingPlayerIndex) return prev;
      if (prev.players[prev.currentPlayerIndex]?.type !== 'human') return prev;
      return executeDrawCard(prev, prev.currentPlayerIndex);
    });
  }, [executeDrawCard]);

  const handlePlayDrawnCard = useCallback(() => {
    setGameState((prev) => {
      if (prev.phase !== 'DRAWN_CARD_DECISION' || !prev.drawnPlayableCard) return prev;
      return applyCardPlay(prev, prev.currentPlayerIndex, prev.drawnPlayableCard);
    });
  }, [applyCardPlay]);

  const handleKeepDrawnCard = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      if (prev.phase !== 'DRAWN_CARD_DECISION') return prev;
      const player = prev.players[prev.currentPlayerIndex];
      const sortedPlayers = prev.players.map((p, idx) =>
        idx === prev.currentPlayerIndex && p.type === 'human'
          ? { ...p, hand: sortHand(p.hand, prev.activeSide) }
          : p
      );
      const nextIdx = getNextPlayerIndex(
        prev.currentPlayerIndex,
        prev.direction,
        sortedPlayers.length,
        1
      );
      const transition = transitionToTurn(
        sortedPlayers,
        prev.viewingPlayerIndex,
        nextIdx,
        'PLAYING'
      );
      const text = `${player.name} kept the drawn card and passed`;
      return {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: sortedPlayers,
        currentPlayerIndex: nextIdx,
        drawnPlayableCard: null,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: `${text}. ${sortedPlayers[nextIdx].name}'s turn.`,
      };
    });
  }, []);

  const handleCallUno = useCallback((playerIndex: number) => {
    soundFx.unoCall(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      const target = prev.players[playerIndex];
      if (!target) return prev;
      const canCall =
        (target.hand.length === 2 && prev.currentPlayerIndex === playerIndex) ||
        (target.hand.length === 1 && target.unoVulnerable);
      if (!canCall) return prev;

      const updatedPlayers = prev.players.map((p, idx) =>
        idx === playerIndex ? { ...p, calledUno: true, unoVulnerable: false } : p
      );
      const text = `${target.name} called UNO!`;
      return {
        ...prev,
        players: updatedPlayers,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: text,
      };
    });
  }, []);

  const handleCatchUno = useCallback((targetIndex: number) => {
    soundFx.penalty(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      const target = prev.players[targetIndex];
      if (!target || !target.unoVulnerable || target.hand.length !== 1) return prev;

      const drawRes = drawCardsFromPiles(prev.drawPile, prev.discardPile, 2);
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === targetIndex
          ? {
              ...p,
              hand: sortHand([...p.hand, ...drawRes.drawn], prev.activeSide),
              calledUno: false,
              unoVulnerable: false,
            }
          : p
      );
      const text = `${target.name} forgot to call UNO and draws 2 penalty cards!`;
      return {
        ...prev,
        players: updatedPlayers,
        drawPile: drawRes.drawPile,
        discardPile: drawRes.discardPile,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: text,
      };
    });
  }, []);

  const handleSortViewerHand = useCallback(() => {
    soundFx.click(settingsRef.current.soundEnabled);
    setGameState((prev) => {
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.viewingPlayerIndex ? { ...p, hand: sortHand(p.hand, prev.activeSide) } : p
      );
      return { ...prev, players: updatedPlayers };
    });
  }, []);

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

  // Bot Turn & Bot Wild +4 Challenge Automation (with 2v2 partner signal responsiveness!)
  useEffect(() => {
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

          const decision = decideBotMove(prev, botIdx, queuedSignal);
          if (decision.action === 'play' && decision.card) {
            return applyCardPlay(
              prev,
              botIdx,
              decision.card,
              decision.chosenColor,
              decision.callUno,
              decision.chosenTargetIndex,
              decision.useFlex
            );
          }
          return executeDrawCard(prev, botIdx);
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
    gameState.phase,
    gameState.currentPlayerIndex,
    gameState.wild4Challenge,
    gameState.players,
    gameState.banner.id,
    settings.gameSpeed,
    applyCardPlay,
    executeDrawCard,
    handleWild4ChallengeDecision,
  ]);

  // Bot Catching Forgotten UNO Calls (only opponents catch in 2v2, never your own partner!)
  useEffect(() => {
    if (gameState.phase !== 'PLAYING') return;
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
  }, [gameState.phase, gameState.gameMode, gameState.players, handleCatchUno]);

  useEffect(() => {
    const handLen = gameState.players[gameState.viewingPlayerIndex]?.hand.length ?? 0;
    if (handLen > 0 && focusedCardIndex >= handLen) {
      setFocusedCardIndex(handLen - 1);
    }
  }, [gameState.players, gameState.viewingPlayerIndex, focusedCardIndex]);

  // Keyboard Accessibility Shortcuts
  useEffect(() => {
    if (gameState.phase === 'LOBBY' || rulesOpen) return;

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

      const viewer = gameState.players[gameState.viewingPlayerIndex];
      if (!viewer || viewer.type !== 'human') return;

      const isButtonFocused = target?.tagName === 'BUTTON';

      if (
        gameState.phase === 'DRAWN_CARD_DECISION' &&
        gameState.currentPlayerIndex === gameState.viewingPlayerIndex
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

      if (gameState.phase !== 'PLAYING') return;

      if (key === 'u') {
        e.preventDefault();
        handleCallUno(gameState.viewingPlayerIndex);
        return;
      }

      if (gameState.currentPlayerIndex !== gameState.viewingPlayerIndex) return;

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
        const topDiscard = gameState.discardPile[gameState.discardPile.length - 1];
        if (
          focusedCard &&
          topDiscard &&
          canPlayCard(
            focusedCard,
            topDiscard,
            gameState.activeColor,
            gameState.pendingDrawStack,
            gameState.activeSide,
            gameState.gameMode === 'flex' ? viewer.powerCardOn : false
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
    gameState.phase,
    gameState.gameMode,
    gameState.activeSide,
    gameState.players,
    gameState.viewingPlayerIndex,
    gameState.currentPlayerIndex,
    gameState.discardPile,
    gameState.activeColor,
    gameState.pendingDrawStack,
    focusedCardIndex,
    rulesOpen,
    handleCallUno,
    handleHumanDraw,
    handleHumanPlayCard,
    handleKeepDrawnCard,
    handlePlayDrawnCard,
  ]);

  const activePlayer = gameState.players[gameState.currentPlayerIndex];

  return (
    <>
      {gameState.phase === 'LOBBY' ? (
        <LobbyView
          settings={settings}
          onUpdateSettings={setSettings}
          onStartGame={handleStartGame}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameTableView
          state={gameState}
          settings={settings}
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
        />
      )}

      {gameState.phase === 'CHOOSING_COLOR' && activePlayer && activePlayer.type === 'human' && (
        <WildColorModal
          playerName={activePlayer.name}
          activeSide={gameState.activeSide}
          cardValue={
            gameState.pendingWildCard
              ? getCardFace(gameState.pendingWildCard, gameState.activeSide).value
              : undefined
          }
          isOpeningWild={gameState.pendingWildCard === null && !gameState.pendingFlipWild}
          isFlipWild={Boolean(gameState.pendingFlipWild)}
          colorblindSymbols={settings.colorblindSymbols}
          onSelectColor={handleSelectWildColor}
          onCancel={
            gameState.pendingWildCard && !gameState.pendingFlipWild
              ? handleCancelWildPlay
              : undefined
          }
        />
      )}

      {gameState.phase === 'CHOOSING_FLEX' &&
        gameState.pendingFlexCard &&
        activePlayer &&
        activePlayer.type === 'human' && (
          <FlexChoiceModal
            playerName={activePlayer.name}
            cardValue={getCardFace(gameState.pendingFlexCard, gameState.activeSide).value}
            onChoose={handleFlexChoice}
            onCancel={handleCancelFlexChoice}
          />
        )}

      {gameState.phase === 'CHOOSING_TARGET' &&
        gameState.pendingTargetCard &&
        activePlayer &&
        activePlayer.type === 'human' && (
          <TargetPlayerModal
            playerName={activePlayer.name}
            cardValue={
              gameState.pendingTargetCard.value === 'wild_forced_swap'
                ? 'wild_forced_swap'
                : gameState.pendingTargetCard.value === 'wild4'
                ? 'wild4'
                : 'wild_targeted_draw2'
            }
            players={gameState.players}
            currentPlayerIndex={gameState.currentPlayerIndex}
            onSelectTarget={handleSelectTargetPlayer}
            onCancel={handleCancelTargetPlay}
          />
        )}

      {gameState.phase === 'WILD4_CHALLENGE' &&
        gameState.wild4Challenge &&
        gameState.players[gameState.wild4Challenge.victimIndex]?.type === 'human' && (
          <Wild4ChallengeModal
            challenge={gameState.wild4Challenge}
            offenderName={gameState.players[gameState.wild4Challenge.offenderIndex].name}
            victimName={gameState.players[gameState.wild4Challenge.victimIndex].name}
            colorblindSymbols={settings.colorblindSymbols}
            onDecision={handleWild4ChallengeDecision}
          />
        )}

      {gameState.phase === 'PASS_DEVICE' && activePlayer && (
        <PassDeviceCurtain
          nextPlayerName={activePlayer.name}
          onReveal={handleRevealAfterPass}
        />
      )}

      {(gameState.phase === 'ROUND_OVER' || gameState.phase === 'MATCH_OVER') &&
        gameState.roundSummary && (
          <RoundSummaryModal
            summary={gameState.roundSummary}
            isMatchOver={gameState.phase === 'MATCH_OVER'}
            targetScore={settings.targetScore}
            colorblindSymbols={settings.colorblindSymbols}
            onNextRound={handleNextRound}
            onNewMatch={handleNewMatch}
            onBackToLobby={handleExitToLobby}
          />
        )}

      <RulesModal
        open={rulesOpen}
        defaultTab={
          settings.gameMode === 'flex'
            ? 'flex'
            : settings.gameMode === 'all_wild'
            ? 'all_wild'
            : settings.gameMode === 'flip'
            ? 'flip'
            : 'classic'
        }
        onClose={() => setRulesOpen(false)}
      />
    </>
  );
}
