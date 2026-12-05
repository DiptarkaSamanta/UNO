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
  isFlexColorOnlyMatch,
  pickBestColorForHand,
  sortHand,
} from './engine.ts';
import type { GameSoundCue } from './multiplayerTypes.ts';
import type {
  CardColor,
  GamePhase,
  GameState,
  PlayerState,
  TargetScore,
  UnoCard,
} from './types.ts';

export interface ReducerOptions {
  allowStacking: boolean;
  targetScore: TargetScore;
  isRemoteRoom?: boolean;
}

export interface ReducerResult {
  state: GameState;
  sounds: GameSoundCue[];
}

export function transitionToTurn(
  players: PlayerState[],
  currentViewingIndex: number,
  nextPlayerIndex: number,
  targetPhase: GamePhase,
  isRemoteRoom = false
): { phase: GamePhase; nextPhaseAfterPass: GamePhase; viewingPlayerIndex: number } {
  if (isRemoteRoom) {
    return {
      phase: targetPhase,
      nextPhaseAfterPass: targetPhase,
      viewingPlayerIndex: currentViewingIndex,
    };
  }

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

export function finalizeRoundWinReducer(
  baseState: GameState,
  players: PlayerState[],
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  activeColor: CardColor,
  winnerIndex: number,
  bannerText: string,
  targetScore: TargetScore
): ReducerResult {
  const { updatedPlayers, summary } = buildRoundSummary(
    players,
    winnerIndex,
    baseState.roundNumber,
    baseState.gameMode,
    baseState.activeSide
  );
  const isMatchOver = targetScore === 0 || updatedPlayers[winnerIndex].score >= targetScore;

  return {
    sounds: ['win'],
    state: {
      ...baseState,
      phase: isMatchOver ? 'MATCH_OVER' : 'ROUND_OVER',
      players: updatedPlayers,
      drawPile,
      discardPile,
      activeColor,
      pendingDrawStack: null,
      pendingWildCard: null,
      pendingFlipWild: false,
      pendingWildUseFlex: false,
      pendingTargetCard: null,
      pendingTargetUseFlex: false,
      pendingTargetColor: undefined,
      pendingFlexCard: null,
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
    },
  };
}

export function applyCardPlayReducer(
  prev: GameState,
  playerIndex: number,
  card: UnoCard,
  options: ReducerOptions,
  chosenColor?: CardColor,
  preCalledUno = false,
  chosenTargetIndex?: number,
  useFlexOverride?: boolean
): ReducerResult {
  const sounds: GameSoundCue[] = [];
  const player = prev.players[playerIndex];
  const side = prev.activeSide;
  const face = getCardFace(card, side);
  const isAllWild = prev.gameMode === 'all_wild';
  const isFlex = prev.gameMode === 'flex';
  const isRemoteRoom = Boolean(options.isRemoteRoom);
  const topDiscard = prev.discardPile[prev.discardPile.length - 1];

  if (
    !player ||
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
    return { state: prev, sounds };
  }

  const allowStacking = options.allowStacking;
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
        sounds.push('uno');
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

    const winRes = finalizeRoundWinReducer(
      prev,
      finalPlayers,
      nextDrawPile,
      finalDiscard,
      endColor,
      playerIndex,
      winBanner,
      options.targetScore
    );
    return { state: winRes.state, sounds: [...sounds, ...winRes.sounds] };
  }

  // UNO Flex: if human plays a flexAction card while Power Card is Green ✓, ask Standard vs Flex
  if (
    isFlex &&
    card.flexAction &&
    player.powerCardOn &&
    useFlexOverride === undefined &&
    player.type === 'human'
  ) {
    sounds.push('play');
    return {
      sounds,
      state: {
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
      },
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
    sounds.push('play');
    return {
      sounds,
      state: {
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
      },
    };
  }

  // Human played Wild / Wild Draw in color-matching modes (including UNO Flex) -> prompt color picker
  if (!isAllWild && face.color === 'black' && !chosenColor) {
    sounds.push('play');
    return {
      sounds,
      state: {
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
      },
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
    sounds.push('play');
    return {
      sounds,
      state: {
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
      },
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

  // Apply Power Card flip for UNO Flex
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
    sounds.push('skip');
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
    sounds.push('skip');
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
    sounds.push('skip');
    nextDrawStack = null;
    nextPlayerIndex = playerIndex;
    bannerText = `${player.name} played Skip Everyone — takes another turn!`;
  } else if (face.value === 'reverse' || face.value === 'wild_reverse') {
    sounds.push('reverse');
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
    sounds.push('actionDraw');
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
    sounds.push('flipLight');
    nextDrawStack = null;
    nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
    bannerText = `${player.name} played Wild All Flip — active color is ${COLOR_LABELS[nextColor]}`;
  } else if (face.value === 'wild_all_draw') {
    nextDrawStack = null;
    if (usedFlex) {
      sounds.push('actionDraw');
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
      sounds.push('play');
      nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
      bannerText = `${player.name} played Wild All Draw (${COLOR_LABELS[nextColor]})`;
    }
  } else if (face.value === 'wild_forced_swap') {
    sounds.push('flipDark');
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
          sounds.push('uno');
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
    sounds.push(nextSide === 'dark' ? 'flipDark' : 'flipLight');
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
          sounds,
          state: {
            ...prev,
            phase: 'CHOOSING_COLOR',
            activeSide: nextSide,
            players: finalPlayers,
            drawPile: nextDrawPile,
            discardPile: finalDiscard,
            currentPlayerIndex: playerIndex,
            viewingPlayerIndex: isRemoteRoom ? prev.viewingPlayerIndex : playerIndex,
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
          },
        };
      }
      nextColor = pickBestColorForHand(finalPlayers[playerIndex].hand, nextSide);
    } else {
      nextColor = flippedTopFace.color;
    }

    nextPlayerIndex = getNextPlayerIndex(playerIndex, nextDirection, playerCount, 1);
    bannerText = `${player.name} flipped the deck to the ${sideLabel}! Active color: ${COLOR_LABELS[nextColor]}`;
  } else if (face.value === 'draw1') {
    sounds.push('actionDraw');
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
    sounds.push('actionDraw');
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
    sounds.push('actionDraw');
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
    sounds.push('play');
    nextDrawStack = null;
    bannerText = isAllWild
      ? `${player.name} played Wild`
      : `${player.name} played Wild — active color is ${COLOR_LABELS[nextColor]}`;
  } else if (face.value === 'wild_draw2') {
    sounds.push('actionDraw');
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
    sounds.push('actionDraw');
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
    sounds.push('actionDraw');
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
    sounds.push('play');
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

  if (finalPlayers[playerIndex].hand.length === 1 && finalPlayers[playerIndex].calledUno) {
    bannerText += ` · ${player.name} called UNO!`;
  }

  const transition = transitionToTurn(
    finalPlayers,
    prev.viewingPlayerIndex,
    nextPlayerIndex,
    targetPhase,
    isRemoteRoom
  );

  return {
    sounds,
    state: {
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
    },
  };
}

export function cancelFlexChoiceReducer(prev: GameState, playerIndex: number): ReducerResult {
  if (
    prev.phase !== 'CHOOSING_FLEX' ||
    !prev.pendingFlexCard ||
    prev.currentPlayerIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  const returnedCard = prev.pendingFlexCard;
  const sourcePhase = prev.pendingFlexSourcePhase ?? 'PLAYING';
  const restoredCalledUno = prev.pendingFlexPrevCalledUno ?? false;

  const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
  const updatedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex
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
    sounds: ['click'],
    state: {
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
    },
  };
}

export function flexChoiceReducer(
  prev: GameState,
  playerIndex: number,
  useFlex: boolean,
  options: ReducerOptions
): ReducerResult {
  if (
    prev.phase !== 'CHOOSING_FLEX' ||
    !prev.pendingFlexCard ||
    prev.currentPlayerIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  const card = prev.pendingFlexCard;
  const sourcePhase = prev.pendingFlexSourcePhase ?? 'PLAYING';
  const updatedDiscard = prev.discardPile.filter((c) => c.id !== card.id);
  const restoredPlayers = prev.players.map((p, idx) =>
    idx === playerIndex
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
  const playRes = applyCardPlayReducer(
    restoredState,
    playerIndex,
    card,
    options,
    undefined,
    false,
    undefined,
    useFlex
  );
  return { state: playRes.state, sounds: ['click', ...playRes.sounds] };
}

export function cancelWildPlayReducer(prev: GameState, playerIndex: number): ReducerResult {
  if (
    prev.phase !== 'CHOOSING_COLOR' ||
    !prev.pendingWildCard ||
    prev.pendingFlipWild ||
    prev.currentPlayerIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  const returnedCard = prev.pendingWildCard;
  const sourcePhase = prev.pendingWildSourcePhase ?? 'PLAYING';
  const restoredCalledUno = prev.pendingWildPrevCalledUno ?? false;

  const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
  const updatedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex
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
    sounds: ['click'],
    state: {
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
    },
  };
}

export function cancelTargetPlayReducer(prev: GameState, playerIndex: number): ReducerResult {
  if (
    prev.phase !== 'CHOOSING_TARGET' ||
    !prev.pendingTargetCard ||
    prev.currentPlayerIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  const returnedCard = prev.pendingTargetCard;
  const sourcePhase = prev.pendingTargetSourcePhase ?? 'PLAYING';
  const restoredCalledUno = prev.pendingTargetPrevCalledUno ?? false;

  const updatedDiscard = prev.discardPile.filter((c) => c.id !== returnedCard.id);
  const updatedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex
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
    sounds: ['click'],
    state: {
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
    },
  };
}

export function selectTargetPlayerReducer(
  prev: GameState,
  playerIdx: number,
  targetIdx: number,
  options: ReducerOptions
): ReducerResult {
  if (
    prev.phase !== 'CHOOSING_TARGET' ||
    !prev.pendingTargetCard ||
    prev.currentPlayerIndex !== playerIdx
  ) {
    return { state: prev, sounds: [] };
  }
  if (targetIdx === playerIdx || !prev.players[targetIdx]) {
    return { state: prev, sounds: [] };
  }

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
    return applyCardPlayReducer(
      restoredState,
      playerIdx,
      returnedCard,
      options,
      prev.pendingTargetColor ?? prev.activeColor,
      false,
      targetIdx,
      prev.pendingTargetUseFlex ?? true
    );
  }

  const card = prev.pendingTargetCard;
  const player = prev.players[playerIdx];
  const playerCount = prev.players.length;
  const side = prev.activeSide;
  const isRemoteRoom = Boolean(options.isRemoteRoom);
  let nextDrawPile = prev.drawPile;
  let nextDiscardPile = prev.discardPile;
  let finalPlayers = prev.players;
  let bannerText = '';
  const sounds: GameSoundCue[] = [];

  if (card.value === 'wild_targeted_draw2') {
    sounds.push('actionDraw');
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
    sounds.push('flipDark');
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
    'PLAYING',
    isRemoteRoom
  );

  return {
    sounds,
    state: {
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
    },
  };
}

export function selectWildColorReducer(
  prev: GameState,
  playerIndex: number,
  color: CardColor,
  options: ReducerOptions
): ReducerResult {
  if (prev.phase !== 'CHOOSING_COLOR' || prev.currentPlayerIndex !== playerIndex) {
    return { state: prev, sounds: [] };
  }
  const sounds: GameSoundCue[] = ['wildSelect'];
  const player = prev.players[playerIndex];
  const playerCount = prev.players.length;
  const allowStacking = options.allowStacking;
  const isRemoteRoom = Boolean(options.isRemoteRoom);

  if (prev.pendingFlipWild) {
    const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
    const transition = transitionToTurn(
      prev.players,
      prev.viewingPlayerIndex,
      nextIdx,
      'PLAYING',
      isRemoteRoom
    );
    const sideLabel = prev.activeSide === 'dark' ? 'Dark Side' : 'Light Side';
    const bannerText = `${player.name} flipped to the ${sideLabel} — active color is ${COLOR_LABELS[color]}`;
    return {
      sounds,
      state: {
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
      },
    };
  }

  if (!prev.pendingWildCard) {
    return {
      sounds,
      state: {
        ...prev,
        phase: 'PLAYING',
        activeColor: color,
        banner: {
          id: Date.now(),
          text: `${player.name} chose ${COLOR_LABELS[color]} — ${player.name}'s turn`,
          accent: color,
        },
        ariaAnnouncement: `Starting color set to ${COLOR_LABELS[color]}. ${player.name}'s turn.`,
      },
    };
  }

  const card = prev.pendingWildCard;
  const face = getCardFace(card, prev.activeSide);

  if (prev.gameMode === 'flex') {
    const sourcePhase = prev.pendingWildSourcePhase ?? 'PLAYING';
    const useFlexChoice = Boolean(prev.pendingWildUseFlex);
    const updatedDiscard = prev.discardPile.filter((c) => c.id !== card.id);
    const restoredPlayers = prev.players.map((p, idx) =>
      idx === playerIndex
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
    const playRes = applyCardPlayReducer(
      restoredState,
      playerIndex,
      card,
      options,
      color,
      false,
      undefined,
      useFlexChoice
    );
    return { state: playRes.state, sounds: [...sounds, ...playRes.sounds] };
  }

  if (face.value === 'wild') {
    const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
    const transition = transitionToTurn(
      prev.players,
      prev.viewingPlayerIndex,
      nextIdx,
      'PLAYING',
      isRemoteRoom
    );
    const bannerText = `${player.name} played Wild — active color is ${COLOR_LABELS[color]}`;
    return {
      sounds,
      state: {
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
      },
    };
  }

  const victimIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);

  if (allowStacking && (face.value === 'wild4' || face.value === 'wild_draw2')) {
    const added = face.value === 'wild_draw2' ? 2 : 4;
    const stackedCount = (prev.pendingDrawStack?.count ?? 0) + added;
    const transition = transitionToTurn(
      prev.players,
      prev.viewingPlayerIndex,
      victimIdx,
      'PLAYING',
      isRemoteRoom
    );
    const cardLabel = face.value === 'wild_draw2' ? 'Wild Draw Two' : 'Wild +4';
    const bannerText = `${player.name} stacked ${cardLabel} (${COLOR_LABELS[color]}, Total +${stackedCount}) — ${prev.players[victimIdx].name} may stack or take ${stackedCount}`;
    return {
      sounds,
      state: {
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
      },
    };
  }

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
    'WILD4_CHALLENGE',
    isRemoteRoom
  );
  const cardName =
    challengeCardValue === 'wild_draw_color'
      ? 'Wild Draw Color'
      : challengeCardValue === 'wild_draw2'
      ? 'Wild Draw Two'
      : 'Wild +4';
  const bannerText = `${player.name} played ${cardName} (${COLOR_LABELS[color]}) — ${prev.players[victimIdx].name} may accept or challenge`;

  return {
    sounds,
    state: {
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
        offenderIndex: playerIndex,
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
    },
  };
}

export function wild4ChallengeDecisionReducer(
  prev: GameState,
  playerIndex: number,
  challengeBluff: boolean,
  isRemoteRoom = false
): ReducerResult {
  if (
    prev.phase !== 'WILD4_CHALLENGE' ||
    !prev.wild4Challenge ||
    prev.wild4Challenge.victimIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  const { offenderIndex, victimIndex, previousActiveColor, chosenColor, cardValue, wasBluff } =
    prev.wild4Challenge;
  const offender = prev.players[offenderIndex];
  const victim = prev.players[victimIndex];
  const playerCount = prev.players.length;
  const side = prev.activeSide;

  const fixedBaseCount = cardValue === 'wild_draw2' ? 2 : 4;
  const fixedFailCount = cardValue === 'wild_draw2' ? 4 : 6;

  if (!challengeBluff) {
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
      'PLAYING',
      isRemoteRoom
    );
    const text =
      cardValue === 'wild_draw_color'
        ? `${victim.name} drew ${drawRes.drawn.length} cards until ${COLOR_LABELS[chosenColor]} and lost turn`
        : `${victim.name} accepted +${fixedBaseCount} and drew ${drawRes.drawn.length} cards`;
    return {
      sounds: ['actionDraw'],
      state: {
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
      },
    };
  }

  if (wasBluff) {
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
      'PLAYING',
      isRemoteRoom
    );
    const text =
      cardValue === 'wild_draw_color'
        ? `Bluff caught! ${offender.name} held ${COLOR_LABELS[previousActiveColor]} and drew ${drawRes.drawn.length} cards until ${COLOR_LABELS[chosenColor]} — ${victim.name}'s turn`
        : `Bluff caught! ${offender.name} held ${COLOR_LABELS[previousActiveColor]} and draws ${drawRes.drawn.length} — ${victim.name}'s turn`;
    return {
      sounds: ['uno'],
      state: {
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
      },
    };
  }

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
    'PLAYING',
    isRemoteRoom
  );
  const text =
    cardValue === 'wild_draw_color'
      ? `Challenge failed! ${offender.name} had no ${COLOR_LABELS[previousActiveColor]} — ${victim.name} drew ${drawnCards.length} cards (until ${COLOR_LABELS[chosenColor]} + 2)`
      : `Challenge failed! ${offender.name} had no ${COLOR_LABELS[previousActiveColor]} — ${victim.name} draws ${drawnCards.length}`;

  return {
    sounds: ['penalty'],
    state: {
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
    },
  };
}

export function executeDrawCardReducer(
  prev: GameState,
  playerIndex: number,
  options: ReducerOptions
): ReducerResult {
  if (prev.phase !== 'PLAYING' || prev.currentPlayerIndex !== playerIndex) {
    return { state: prev, sounds: [] };
  }
  const player = prev.players[playerIndex];
  if (!player) return { state: prev, sounds: [] };

  const topDiscard = prev.discardPile[prev.discardPile.length - 1];
  const playerCount = prev.players.length;
  const side = prev.activeSide;
  const isRemoteRoom = Boolean(options.isRemoteRoom);

  // Case A: Accepting active stacked penalty
  if (prev.pendingDrawStack) {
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
      'PLAYING',
      isRemoteRoom
    );
    const text = `${player.name} took +${penaltyCount} stacked cards and lost their turn`;
    return {
      sounds: ['actionDraw'],
      state: {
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
      },
    };
  }

  // Case B: Regular 1-card draw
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
      'PLAYING',
      isRemoteRoom
    );
    const text = `Deck empty — ${player.name} passes`;
    return {
      sounds: ['draw'],
      state: {
        ...prev,
        phase: transition.phase,
        nextPhaseAfterPass: transition.nextPhaseAfterPass,
        viewingPlayerIndex: transition.viewingPlayerIndex,
        players: playersCleared,
        currentPlayerIndex: nextIdx,
        banner: { id: Date.now(), text, accent: prev.activeColor },
        ariaAnnouncement: text,
      },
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
        sounds: ['draw'],
        state: {
          ...prev,
          phase: 'DRAWN_CARD_DECISION',
          players: playersCleared,
          drawPile: drawRes.drawPile,
          discardPile: drawRes.discardPile,
          drawnPlayableCard: drawnCard,
          banner: { id: Date.now(), text, accent: prev.activeColor },
          ariaAnnouncement: text,
        },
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
      const playRes = applyCardPlayReducer(
        intermediateState,
        playerIndex,
        drawnCard,
        options,
        chosenColor,
        false,
        chosenTargetIndex,
        prev.gameMode === 'flex' ? false : undefined
      );
      return { state: playRes.state, sounds: ['draw', ...playRes.sounds] };
    }
  }

  const nextIdx = getNextPlayerIndex(playerIndex, prev.direction, playerCount, 1);
  const transition = transitionToTurn(
    playersCleared,
    prev.viewingPlayerIndex,
    nextIdx,
    'PLAYING',
    isRemoteRoom
  );
  const text = `${player.name} drew 1 card${drawRes.reshuffled ? ' (discard reshuffled)' : ''}`;
  return {
    sounds: ['draw'],
    state: {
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
    },
  };
}

export function playDrawnCardReducer(
  prev: GameState,
  playerIndex: number,
  options: ReducerOptions
): ReducerResult {
  if (
    prev.phase !== 'DRAWN_CARD_DECISION' ||
    !prev.drawnPlayableCard ||
    prev.currentPlayerIndex !== playerIndex
  ) {
    return { state: prev, sounds: [] };
  }
  return applyCardPlayReducer(prev, playerIndex, prev.drawnPlayableCard, options);
}

export function keepDrawnCardReducer(
  prev: GameState,
  playerIndex: number,
  isRemoteRoom = false
): ReducerResult {
  if (prev.phase !== 'DRAWN_CARD_DECISION' || prev.currentPlayerIndex !== playerIndex) {
    return { state: prev, sounds: [] };
  }
  const player = prev.players[playerIndex];
  const sortedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex && p.type === 'human'
      ? { ...p, hand: sortHand(p.hand, prev.activeSide) }
      : p
  );
  const nextIdx = getNextPlayerIndex(
    playerIndex,
    prev.direction,
    sortedPlayers.length,
    1
  );
  const transition = transitionToTurn(
    sortedPlayers,
    prev.viewingPlayerIndex,
    nextIdx,
    'PLAYING',
    isRemoteRoom
  );
  const text = `${player.name} kept the drawn card and passed`;
  return {
    sounds: ['click'],
    state: {
      ...prev,
      phase: transition.phase,
      nextPhaseAfterPass: transition.nextPhaseAfterPass,
      viewingPlayerIndex: transition.viewingPlayerIndex,
      players: sortedPlayers,
      currentPlayerIndex: nextIdx,
      drawnPlayableCard: null,
      banner: { id: Date.now(), text, accent: prev.activeColor },
      ariaAnnouncement: `${text}. ${sortedPlayers[nextIdx].name}'s turn.`,
    },
  };
}

export function callUnoReducer(prev: GameState, playerIndex: number): ReducerResult {
  const target = prev.players[playerIndex];
  if (!target) return { state: prev, sounds: [] };
  const canCall =
    (target.hand.length === 2 && prev.currentPlayerIndex === playerIndex) ||
    (target.hand.length === 1 && target.unoVulnerable);
  if (!canCall) return { state: prev, sounds: [] };

  const updatedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex ? { ...p, calledUno: true, unoVulnerable: false } : p
  );
  const text = `${target.name} called UNO!`;
  return {
    sounds: ['uno'],
    state: {
      ...prev,
      players: updatedPlayers,
      banner: { id: Date.now(), text, accent: prev.activeColor },
      ariaAnnouncement: text,
    },
  };
}

export function catchUnoReducer(
  prev: GameState,
  catcherIndex: number,
  targetIndex: number
): ReducerResult {
  const catcher = prev.players[catcherIndex];
  const target = prev.players[targetIndex];
  if (
    !target ||
    catcherIndex === targetIndex ||
    !target.unoVulnerable ||
    target.hand.length !== 1
  ) {
    return { state: prev, sounds: [] };
  }
  if (prev.gameMode === 'teams2v2' && catcher && catcher.team === target.team) {
    return { state: prev, sounds: [] };
  }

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
    sounds: ['penalty'],
    state: {
      ...prev,
      players: updatedPlayers,
      drawPile: drawRes.drawPile,
      discardPile: drawRes.discardPile,
      banner: { id: Date.now(), text, accent: prev.activeColor },
      ariaAnnouncement: text,
    },
  };
}

export function sortHandReducer(prev: GameState, playerIndex: number): ReducerResult {
  const updatedPlayers = prev.players.map((p, idx) =>
    idx === playerIndex ? { ...p, hand: sortHand(p.hand, prev.activeSide) } : p
  );
  return {
    sounds: ['click'],
    state: { ...prev, players: updatedPlayers },
  };
}
