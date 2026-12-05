import {
  canPlayCard,
  getCardFace,
  getColorsForSide,
  getNextPlayerIndex,
  getPartnerIndex,
  isWildDrawNoBluffLegal,
  pickBestColorForHand,
} from './engine.ts';
import type {
  BotDifficulty,
  CardColor,
  GameState,
  PartnerSignalKind,
  UnoCard,
} from './types.ts';

export interface BotMoveDecision {
  action: 'play' | 'draw';
  card?: UnoCard;
  chosenColor?: CardColor;
  chosenTargetIndex?: number;
  useFlex?: boolean;
  callUno: boolean;
}

function signalToColor(signal?: PartnerSignalKind | null): CardColor | null {
  switch (signal) {
    case 'color_red':
      return 'red';
    case 'color_blue':
      return 'blue';
    case 'color_green':
      return 'green';
    case 'color_yellow':
      return 'yellow';
    default:
      return null;
  }
}

export function decideBotMove(
  state: GameState,
  botIndex: number,
  partnerSignal?: PartnerSignalKind | null
): BotMoveDecision {
  const bot = state.players[botIndex];
  const side = state.activeSide;
  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const playable = bot.hand.filter((c) =>
    canPlayCard(
      c,
      topDiscard,
      state.activeColor,
      state.pendingDrawStack,
      side,
      state.gameMode === 'flex' ? bot.powerCardOn : false
    )
  );

  if (playable.length === 0) {
    return { action: 'draw', callUno: false };
  }

  const willDropToOne = bot.hand.length === 2;
  const unoChance =
    bot.difficulty === 'sharp' ? 0.98 : bot.difficulty === 'standard' ? 0.88 : 0.74;
  const callUno = willDropToOne && Math.random() < unoChance;

  const requestedColor = signalToColor(partnerSignal);
  const partnerIdx = getPartnerIndex(botIndex, state.gameMode, state.players.length);
  const partnerHand = partnerIdx !== null ? state.players[partnerIdx]?.hand ?? [] : [];

  const pickWildColor = (remainingHand: UnoCard[]): CardColor => {
    if (requestedColor && getColorsForSide(side).includes(requestedColor)) {
      return requestedColor;
    }
    if (state.gameMode === 'teams2v2' && partnerHand.length > 0 && partnerHand.length <= 3) {
      return pickBestColorForHand(partnerHand, side);
    }
    return pickBestColorForHand(remainingHand, side);
  };

  // UNO All Wild dedicated tactical AI (no color matching — pure action timing & targeting!)
  if (state.gameMode === 'all_wild') {
    const opponents = state.players
      .map((p, idx) => ({ idx, handLen: p.hand.length }))
      .filter((o) => o.idx !== botIndex);
    opponents.sort((a, b) => a.handLen - b.handLen);
    const lowestOpp = opponents[0];
    const nextIdx = getNextPlayerIndex(botIndex, state.direction, state.players.length, 1);
    const nextPlayer = state.players[nextIdx];

    if (state.pendingDrawStack) {
      const draw2 = playable.find((c) => c.value === 'wild_draw2');
      const draw4 = playable.find((c) => c.value === 'wild4');
      const chosen = draw2 ?? draw4 ?? playable[0];
      return { action: 'play', card: chosen, callUno };
    }

    const forcedSwap = playable.find((c) => c.value === 'wild_forced_swap');
    const targeted2 = playable.find((c) => c.value === 'wild_targeted_draw2');
    const draw4 = playable.find((c) => c.value === 'wild4');
    const draw2 = playable.find((c) => c.value === 'wild_draw2');
    const skip2 = playable.find((c) => c.value === 'wild_skip2');
    const skip = playable.find((c) => c.value === 'wild_skip');
    const reverse = playable.find((c) => c.value === 'wild_reverse');
    const plainWild = playable.find((c) => c.value === 'wild');

    let chosenCard: UnoCard;
    if (bot.hand.length === 1) {
      chosenCard = playable[0];
    } else if (
      forcedSwap &&
      lowestOpp &&
      lowestOpp.handLen <= Math.max(2, bot.hand.length - 3)
    ) {
      // Great swap opportunity — trade a big hand for a tiny opponent hand!
      chosenCard = forcedSwap;
    } else if (bot.difficulty === 'casual') {
      const safePool = playable.filter(
        (c) => c.value !== 'wild_forced_swap' || (lowestOpp && lowestOpp.handLen < bot.hand.length)
      );
      const pool = safePool.length > 0 ? safePool : playable;
      chosenCard = pool[Math.floor(Math.random() * pool.length)];
    } else if (lowestOpp && lowestOpp.handLen <= 2 && targeted2) {
      chosenCard = targeted2;
    } else if (nextPlayer.hand.length <= 2) {
      chosenCard =
        draw4 ?? draw2 ?? skip2 ?? skip ?? reverse ?? targeted2 ?? plainWild ?? playable[0];
    } else {
      // Shed 50-point non-swap action cards or regular wilds while holding Forced Swap unless helpful
      const nonSwapActions = playable.filter(
        (c) => c.value !== 'wild' && c.value !== 'wild_forced_swap'
      );
      if (nonSwapActions.length > 0 && (bot.difficulty === 'sharp' || Math.random() < 0.65)) {
        chosenCard = nonSwapActions[0];
      } else if (plainWild) {
        chosenCard = plainWild;
      } else {
        chosenCard = playable[0];
      }
    }

    const needsTarget =
      chosenCard.value === 'wild_targeted_draw2' || chosenCard.value === 'wild_forced_swap';
    const resultingHandSize =
      chosenCard.value === 'wild_forced_swap' && lowestOpp ? lowestOpp.handLen : bot.hand.length - 1;
    const allWildCallUno = resultingHandSize === 1 && Math.random() < unoChance;

    return {
      action: 'play',
      card: chosenCard,
      chosenTargetIndex: needsTarget && lowestOpp ? lowestOpp.idx : undefined,
      callUno: allWildCallUno,
    };
  }

  // UNO Flex tactical AI (Power Card awareness, Flex Number continuity, Power Flip & Flex Actions)
  if (state.gameMode === 'flex') {
    const opponents = state.players
      .map((p, idx) => ({ idx, handLen: p.hand.length, powerOn: p.powerCardOn }))
      .filter((o) => o.idx !== botIndex)
      .sort((a, b) => a.handLen - b.handLen);
    const lowestOpp = opponents[0];
    const remainingFor = (card: UnoCard) => bot.hand.filter((c) => c.id !== card.id);

    const scoreCard = (card: UnoCard): number => {
      let score = card.points;
      const isDirectMatch =
        card.color === 'black' ||
        card.color === state.activeColor ||
        card.value === topDiscard.value;

      if (card.powerFlip) {
        score += bot.powerCardOn ? -8 : 22;
      }
      if (card.value === 'wild_all_flip') {
        const oppOnCount = opponents.filter((o) => o.powerOn).length;
        score += !bot.powerCardOn ? 24 : oppOnCount >= 2 ? 12 : -10;
      }
      if (card.flexAction && bot.powerCardOn) {
        if (lowestOpp && lowestOpp.handLen <= 2) {
          score += 24;
        } else if (card.value === 'wild_all_draw' || card.value === 'skip') {
          score += 14;
        } else {
          score += 6;
        }
      }
      if (!isDirectMatch && card.flexColor) {
        // Playing via secondary flex color flips Power Card to Red ✘, so prefer direct matches first
        score -= 6;
      }
      if (card.color === 'black' && playable.some((p) => p.color !== 'black')) {
        score -= 10;
      }
      return score;
    };

    const chosenCard =
      bot.difficulty === 'casual'
        ? playable[Math.floor(Math.random() * playable.length)]
        : [...playable].sort((a, b) => scoreCard(b) - scoreCard(a))[0];

    let useFlex = false;
    if (bot.powerCardOn && chosenCard.flexAction && bot.hand.length > 1) {
      if (bot.difficulty === 'casual') {
        useFlex = Math.random() < 0.65;
      } else {
        const danger = lowestOpp ? lowestOpp.handLen <= 3 : false;
        if (chosenCard.value === 'wild_all_draw' || chosenCard.value === 'wild_targeted_draw2') {
          useFlex = true;
        } else if (chosenCard.value === 'skip') {
          useFlex = bot.hand.length <= 3 || danger;
        } else if (chosenCard.value === 'draw2') {
          useFlex = state.players.length >= 3 || danger;
        } else if (chosenCard.value === 'wild4') {
          useFlex = danger || (lowestOpp ? lowestOpp.idx !== getNextPlayerIndex(botIndex, state.direction, state.players.length, 1) : false);
        } else if (chosenCard.value === 'reverse') {
          useFlex = danger;
        }
      }
    }

    const chosenColor =
      chosenCard.color === 'black' ? pickBestColorForHand(remainingFor(chosenCard), side) : undefined;
    const needsTarget =
      useFlex &&
      (chosenCard.value === 'wild_targeted_draw2' || chosenCard.value === 'wild4');

    return {
      action: 'play',
      card: chosenCard,
      chosenColor,
      useFlex,
      chosenTargetIndex: needsTarget && lowestOpp ? lowestOpp.idx : undefined,
      callUno,
    };
  }

  // If facing an active draw stack, stack non-wild draw first or wild draw
  if (state.pendingDrawStack) {
    const coloredDraw = playable.find((c) => {
      const v = getCardFace(c, side).value;
      return v === 'draw1' || v === 'draw2' || v === 'draw5';
    });
    const wildDraw = playable.find((c) => {
      const v = getCardFace(c, side).value;
      return v === 'wild4' || v === 'wild_draw2';
    });
    const chosen = coloredDraw ?? wildDraw ?? playable[0];
    const remaining = bot.hand.filter((c) => c.id !== chosen.id);
    const chosenFace = getCardFace(chosen, side);
    return {
      action: 'play',
      card: chosen,
      chosenColor: chosenFace.color === 'black' ? pickWildColor(remaining) : undefined,
      callUno,
    };
  }

  // Respect explicit 2v2 partner signals
  if (partnerSignal === 'draw' && bot.hand.length > 2 && Math.random() < 0.7) {
    return { action: 'draw', callUno: false };
  }
  if (partnerSignal === 'plus4') {
    const wild4 = playable.find((c) => getCardFace(c, side).value === 'wild4');
    if (wild4) {
      const remaining = bot.hand.filter((c) => c.id !== wild4.id);
      return { action: 'play', card: wild4, chosenColor: pickWildColor(remaining), callUno };
    }
  }
  if (partnerSignal === 'plus2') {
    const draw2 = playable.find((c) => getCardFace(c, side).value === 'draw2');
    if (draw2) return { action: 'play', card: draw2, callUno };
  }
  if (partnerSignal === 'action') {
    const act = playable.find((c) => {
      const v = getCardFace(c, side).value;
      return v === 'skip' || v === 'reverse' || v === 'skip_all';
    });
    if (act) return { action: 'play', card: act, callUno };
  }
  if (requestedColor) {
    const matchingReqColor = playable.find((c) => getCardFace(c, side).color === requestedColor);
    if (matchingReqColor) return { action: 'play', card: matchingReqColor, callUno };
    const anyWild = playable.find((c) => getCardFace(c, side).color === 'black');
    if (anyWild) {
      const remaining = bot.hand.filter((c) => c.id !== anyWild.id);
      return { action: 'play', card: anyWild, chosenColor: pickWildColor(remaining), callUno };
    }
  }

  const legalNoBluffWildDraw = isWildDrawNoBluffLegal(bot.hand, state.activeColor, side);
  const isWildDrawCard = (c: UnoCard) => {
    const v = getCardFace(c, side).value;
    return v === 'wild4' || v === 'wild_draw2' || v === 'wild_draw_color';
  };
  const nonWildDraw = playable.filter((c) => !isWildDrawCard(c));
  const coloredPlayable = playable.filter((c) => getCardFace(c, side).color !== 'black');

  let chosenCard: UnoCard;

  if (bot.difficulty === 'casual') {
    const pool = nonWildDraw.length > 0 ? nonWildDraw : playable;
    chosenCard = pool[Math.floor(Math.random() * pool.length)];
  } else if (bot.difficulty === 'standard') {
    if (coloredPlayable.length > 0) {
      const sorted = [...coloredPlayable].sort(
        (a, b) => getCardFace(b, side).points - getCardFace(a, side).points
      );
      chosenCard = sorted[0];
    } else if (nonWildDraw.length > 0) {
      chosenCard = nonWildDraw[0];
    } else {
      chosenCard = playable[0];
    }
  } else {
    const nextIdx = getNextPlayerIndex(botIndex, state.direction, state.players.length, 1);
    const nextPlayer = state.players[nextIdx];
    const danger = nextPlayer.hand.length <= 2;

    if (danger) {
      const skipAll = playable.find((c) => getCardFace(c, side).value === 'skip_all');
      const heavyDraw = playable.find((c) => {
        const v = getCardFace(c, side).value;
        return v === 'draw5' || v === 'draw2' || v === 'draw1';
      });
      const wildDraw = playable.find(isWildDrawCard);
      const skip = playable.find((c) => getCardFace(c, side).value === 'skip');
      const flip = playable.find((c) => getCardFace(c, side).value === 'flip');
      const reverse = playable.find((c) => getCardFace(c, side).value === 'reverse');

      if (skipAll) {
        chosenCard = skipAll;
      } else if (heavyDraw) {
        chosenCard = heavyDraw;
      } else if (
        wildDraw &&
        (legalNoBluffWildDraw || (nextPlayer.hand.length === 1 && Math.random() < 0.28))
      ) {
        chosenCard = wildDraw;
      } else if (skip) {
        chosenCard = skip;
      } else if (flip && side === 'light') {
        // Flip to Dark Side to disrupt a close opponent!
        chosenCard = flip;
      } else if (reverse && state.players.length >= 2) {
        chosenCard = reverse;
      } else if (coloredPlayable.length > 0) {
        chosenCard = [...coloredPlayable].sort(
          (a, b) => getCardFace(b, side).points - getCardFace(a, side).points
        )[0];
      } else {
        chosenCard = playable[0];
      }
    } else if (coloredPlayable.length > 0) {
      const validColors = getColorsForSide(side);
      const colorCounts: Partial<Record<CardColor, number>> = {};
      for (const col of validColors) colorCounts[col] = 0;

      for (const c of bot.hand) {
        const col = getCardFace(c, side).color;
        if (col !== 'black') colorCounts[col] = (colorCounts[col] ?? 0) + 1;
      }
      if (state.gameMode === 'teams2v2') {
        for (const c of partnerHand) {
          const col = getCardFace(c, side).color;
          if (col !== 'black') colorCounts[col] = (colorCounts[col] ?? 0) + 1;
        }
      }

      const scored = coloredPlayable.map((card) => {
        const f = getCardFace(card, side);
        const colorBonus = f.color !== 'black' ? (colorCounts[f.color] ?? 0) * 3 : 0;
        const skipAllBonus = f.value === 'skip_all' ? 18 : 0;
        return { card, weight: f.points + colorBonus + skipAllBonus };
      });
      scored.sort((a, b) => b.weight - a.weight);
      chosenCard = scored[0].card;
    } else if (nonWildDraw.length > 0) {
      chosenCard = nonWildDraw[0];
    } else {
      chosenCard = playable[0];
    }
  }

  let chosenColor: CardColor | undefined;
  const chosenFace = getCardFace(chosenCard, side);
  if (chosenFace.color === 'black') {
    const remainingHand = bot.hand.filter((c) => c.id !== chosenCard.id);
    chosenColor = pickWildColor(remainingHand);
  }

  return {
    action: 'play',
    card: chosenCard,
    chosenColor,
    callUno,
  };
}

export function decideBotWild4Challenge(
  difficulty: BotDifficulty,
  offenderHandSize: number
): boolean {
  const baseProb = offenderHandSize >= 6 ? 0.55 : offenderHandSize >= 4 ? 0.35 : 0.18;
  if (difficulty === 'casual') return Math.random() < 0.25;
  if (difficulty === 'standard') return Math.random() < baseProb;
  return Math.random() < Math.min(0.68, baseProb + 0.08);
}

export function shouldBotCatchUno(difficulty: BotDifficulty): boolean {
  if (difficulty === 'sharp') return Math.random() < 0.85;
  if (difficulty === 'standard') return Math.random() < 0.55;
  return Math.random() < 0.25;
}
