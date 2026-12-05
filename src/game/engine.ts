import type {
  ActionValue,
  CardColor,
  CardFace,
  CardValue,
  DarkCardColor,
  FlipSide,
  GameMode,
  GameState,
  LightCardColor,
  LobbySettings,
  NumberValue,
  PendingDrawStack,
  PlayDirection,
  PlayerState,
  RoundSummary,
  UnoCard,
} from './types.ts';

export const LIGHT_COLORS: LightCardColor[] = ['red', 'yellow', 'green', 'blue'];
export const DARK_COLORS: DarkCardColor[] = ['pink', 'teal', 'orange', 'purple'];
export const CARD_COLORS: LightCardColor[] = LIGHT_COLORS;

const NUMBER_VALUES_PAIR: NumberValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const CLASSIC_ACTION_VALUES: ActionValue[] = ['skip', 'reverse', 'draw2'];

export const COLOR_LABELS: Record<CardColor, string> = {
  red: 'Red',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  pink: 'Pink',
  teal: 'Teal',
  orange: 'Orange',
  purple: 'Purple',
};

export function getColorsForSide(side: FlipSide): CardColor[] {
  return side === 'dark' ? DARK_COLORS : LIGHT_COLORS;
}

export function getOppositeSide(side: FlipSide): FlipSide {
  return side === 'light' ? 'dark' : 'light';
}

/**
 * Returns the active face (color, value, points) of a card on the given side.
 * Classic/2v2 cards only have their primary light face.
 */
export function getCardFace(card: UnoCard, side: FlipSide = 'light'): CardFace {
  if (side === 'dark' && card.darkFace) {
    return card.darkFace;
  }
  return {
    color: card.color,
    value: card.value,
    points: card.points,
  };
}

/**
 * Generates the exact official 108-card Classic UNO deck.
 */
export function createOfficialDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;

  const makeCard = (color: UnoCard['color'], value: CardValue, points: number): UnoCard => {
    seq += 1;
    const tilt = ((seq * 37) % 19) - 9;
    const ox = ((seq * 23) % 13) - 6;
    const oy = ((seq * 17) % 11) - 5;
    return {
      id: `uno-${color}-${value}-${seq}`,
      color,
      value,
      points,
      discardTilt: tilt,
      discardOffsetX: ox,
      discardOffsetY: oy,
    };
  };

  for (const color of LIGHT_COLORS) {
    deck.push(makeCard(color, '0', 0));
    for (const num of NUMBER_VALUES_PAIR) {
      const pts = Number(num);
      deck.push(makeCard(color, num, pts));
      deck.push(makeCard(color, num, pts));
    }
    for (const action of CLASSIC_ACTION_VALUES) {
      deck.push(makeCard(color, action, 20));
      deck.push(makeCard(color, action, 20));
    }
  }

  for (let i = 0; i < 4; i += 1) {
    deck.push(makeCard('black', 'wild', 50));
    deck.push(makeCard('black', 'wild4', 50));
  }

  return deck;
}

/**
 * Generates the exact 112-card double-sided UNO Flip deck:
 * Light Side (112 faces):
 * - 72 Numbers (1-9, 2 per color in Red/Yellow/Green/Blue)
 * - 8 Draw One (10 pts), 8 Skip (20 pts), 8 Reverse (20 pts), 8 Flip (20 pts)
 * - 4 Wild (40 pts), 4 Wild Draw Two (50 pts)
 *
 * Dark Side (112 faces):
 * - 72 Numbers (1-9, 2 per color in Pink/Teal/Orange/Purple)
 * - 8 Draw Five (20 pts), 8 Skip Everyone (30 pts), 8 Reverse (20 pts), 8 Flip (20 pts)
 * - 4 Wild (40 pts), 4 Wild Draw Color (60 pts)
 */
export function createUnoFlipDeck(): UnoCard[] {
  const lightFaces: CardFace[] = [];
  const darkFaces: CardFace[] = [];

  for (const color of LIGHT_COLORS) {
    for (const num of NUMBER_VALUES_PAIR) {
      const pts = Number(num);
      lightFaces.push({ color, value: num, points: pts });
      lightFaces.push({ color, value: num, points: pts });
    }
    for (let i = 0; i < 2; i += 1) {
      lightFaces.push({ color, value: 'draw1', points: 10 });
      lightFaces.push({ color, value: 'skip', points: 20 });
      lightFaces.push({ color, value: 'reverse', points: 20 });
      lightFaces.push({ color, value: 'flip', points: 20 });
    }
  }
  for (let i = 0; i < 4; i += 1) {
    lightFaces.push({ color: 'black', value: 'wild', points: 40 });
    lightFaces.push({ color: 'black', value: 'wild_draw2', points: 50 });
  }

  for (const color of DARK_COLORS) {
    for (const num of NUMBER_VALUES_PAIR) {
      const pts = Number(num);
      darkFaces.push({ color, value: num, points: pts });
      darkFaces.push({ color, value: num, points: pts });
    }
    for (let i = 0; i < 2; i += 1) {
      darkFaces.push({ color, value: 'draw5', points: 20 });
      darkFaces.push({ color, value: 'skip_all', points: 30 });
      darkFaces.push({ color, value: 'reverse', points: 20 });
      darkFaces.push({ color, value: 'flip', points: 20 });
    }
  }
  for (let i = 0; i < 4; i += 1) {
    darkFaces.push({ color: 'black', value: 'wild', points: 40 });
    darkFaces.push({ color: 'black', value: 'wild_draw_color', points: 60 });
  }

  const shuffledLight = shuffleDeck(lightFaces);
  const shuffledDark = shuffleDeck(darkFaces);

  return shuffledLight.map((lf, idx) => {
    const seq = idx + 1;
    const tilt = ((seq * 37) % 19) - 9;
    const ox = ((seq * 23) % 13) - 6;
    const oy = ((seq * 17) % 11) - 5;
    return {
      id: `flip-${seq}-${lf.color}-${lf.value}`,
      color: lf.color,
      value: lf.value,
      points: lf.points,
      darkFace: shuffledDark[idx],
      discardTilt: tilt,
      discardOffsetX: ox,
      discardOffsetY: oy,
    };
  });
}

/**
 * Generates the exact 112-card UNO All Wild deck:
 * - 54 Wild (20 pts)
 * - 14 Wild Skip (50 pts)
 * - 14 Wild Reverse (50 pts)
 * - 10 Wild Draw Two (50 pts)
 * - 6 Wild Skip Two (50 pts)
 * - 6 Wild Draw Four (50 pts)
 * - 4 Wild Targeted Draw Two (50 pts)
 * - 4 Wild Forced Swap (50 pts)
 */
export function createAllWildDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;

  const pushCards = (value: CardValue, count: number, points: number) => {
    for (let i = 0; i < count; i += 1) {
      seq += 1;
      const tilt = ((seq * 37) % 19) - 9;
      const ox = ((seq * 23) % 13) - 6;
      const oy = ((seq * 17) % 11) - 5;
      deck.push({
        id: `allwild-${value}-${seq}`,
        color: 'black',
        value,
        points,
        discardTilt: tilt,
        discardOffsetX: ox,
        discardOffsetY: oy,
      });
    }
  };

  pushCards('wild', 54, 20);
  pushCards('wild_skip', 14, 50);
  pushCards('wild_reverse', 14, 50);
  pushCards('wild_draw2', 10, 50);
  pushCards('wild_skip2', 6, 50);
  pushCards('wild4', 6, 50);
  pushCards('wild_targeted_draw2', 4, 50);
  pushCards('wild_forced_swap', 4, 50);

  return deck;
}

/**
 * Generates the 104 playable cards of the 112-card UNO Flex deck (plus 8 Power Cards):
 * - 64 Numbers (1–8, 2 per color in Red/Yellow/Green/Blue: 24 Regular, 24 Flex Dual-Color, 16 Power-Flip)
 * - 24 Flex Actions (8 Flex Skip, 8 Flex Reverse, 8 Flex Draw Two — 20 pts each)
 * - 16 Wilds (4 Wild All Flip, 4 Flex Wild All Draw, 4 Flex Wild Target +2, 4 Flex Wild Draw Four — 50 pts each)
 */
export function createUnoFlexDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 0;

  const makeFlexCard = (
    color: UnoCard['color'],
    value: CardValue,
    points: number,
    opts?: { flexColor?: LightCardColor; powerFlip?: boolean; flexAction?: boolean }
  ): UnoCard => {
    seq += 1;
    const tilt = ((seq * 37) % 19) - 9;
    const ox = ((seq * 23) % 13) - 6;
    const oy = ((seq * 17) % 11) - 5;
    return {
      id: `flex-${color}-${value}-${seq}`,
      color,
      value,
      points,
      flexColor: opts?.flexColor,
      powerFlip: opts?.powerFlip,
      flexAction: opts?.flexAction,
      discardTilt: tilt,
      discardOffsetX: ox,
      discardOffsetY: oy,
    };
  };

  const FLEX_NUMS: NumberValue[] = ['1', '2', '3', '4', '5', '6', '7', '8'];

  LIGHT_COLORS.forEach((color, colorIdx) => {
    const otherColors: LightCardColor[] = [
      LIGHT_COLORS[(colorIdx + 1) % 4],
      LIGHT_COLORS[(colorIdx + 2) % 4],
      LIGHT_COLORS[(colorIdx + 3) % 4],
    ];

    for (const num of FLEX_NUMS) {
      const pts = Number(num);
      if (num === '2' || num === '3' || num === '4') {
        const pairColor = otherColors[Number(num) - 2];
        deck.push(makeFlexCard(color, num, pts, { flexColor: pairColor }));
        deck.push(makeFlexCard(color, num, pts, { flexColor: pairColor }));
      } else if (num === '1' || num === '5') {
        deck.push(makeFlexCard(color, num, pts));
        deck.push(makeFlexCard(color, num, pts, { powerFlip: true }));
      } else if (num === '6' || num === '7') {
        deck.push(makeFlexCard(color, num, pts, { powerFlip: true }));
        deck.push(makeFlexCard(color, num, pts));
      } else {
        deck.push(makeFlexCard(color, num, pts));
        deck.push(makeFlexCard(color, num, pts));
      }
    }

    for (const action of CLASSIC_ACTION_VALUES) {
      deck.push(makeFlexCard(color, action, 20, { flexAction: true }));
      deck.push(makeFlexCard(color, action, 20, { flexAction: true }));
    }
  });

  for (let i = 0; i < 4; i += 1) {
    deck.push(makeFlexCard('black', 'wild_all_flip', 50));
    deck.push(makeFlexCard('black', 'wild_all_draw', 50, { flexAction: true }));
    deck.push(makeFlexCard('black', 'wild_targeted_draw2', 50, { flexAction: true }));
    deck.push(makeFlexCard('black', 'wild4', 50, { flexAction: true }));
  }

  return deck;
}

export function shuffleDeck<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getNextPlayerIndex(
  currentIndex: number,
  direction: PlayDirection,
  playerCount: number,
  steps = 1
): number {
  return (((currentIndex + direction * steps) % playerCount) + playerCount) % playerCount;
}

export function getPartnerIndex(
  playerIndex: number,
  gameMode: GameMode,
  playerCount = 4
): number | null {
  if (gameMode !== 'teams2v2' || playerCount !== 4) return null;
  return (playerIndex + 2) % 4;
}

/**
 * Validates whether a card can be played on top of `topDiscard` on `activeSide`.
 * In UNO Flex, a Flex Number card can also match `activeColor` via its secondary `flexColor`
 * when the player's Power Card is on its Green ✓ (`powerCardOn = true`) side.
 */
export function canPlayCard(
  card: UnoCard,
  topDiscard: UnoCard,
  activeColor: CardColor,
  pendingDrawStack: PendingDrawStack | null = null,
  activeSide: FlipSide = 'light',
  powerCardOn = false
): boolean {
  const face = getCardFace(card, activeSide);
  const topFace = getCardFace(topDiscard, activeSide);

  if (pendingDrawStack) {
    if (pendingDrawStack.cardType === 'draw1') {
      return face.value === 'draw1' || face.value === 'wild_draw2';
    }
    if (pendingDrawStack.cardType === 'draw2') {
      return face.value === 'draw2' || face.value === 'wild4';
    }
    if (pendingDrawStack.cardType === 'wild_draw2') {
      return face.value === 'wild_draw2' || face.value === 'wild4';
    }
    if (pendingDrawStack.cardType === 'draw5') {
      return face.value === 'draw5';
    }
    return face.value === 'wild4';
  }

  if (face.color === 'black') {
    return true;
  }
  if (face.color === activeColor) {
    return true;
  }
  if (face.value === topFace.value) {
    return true;
  }
  if (card.flexColor && powerCardOn && card.flexColor === activeColor) {
    return true;
  }
  return false;
}

/**
 * Returns true if a Flex Number card is ONLY playable right now via its secondary `flexColor`
 * (meaning playing it must flip the player's Power Card from Green ✓ to Red ✘).
 */
export function isFlexColorOnlyMatch(
  card: UnoCard,
  topDiscard: UnoCard,
  activeColor: CardColor,
  activeSide: FlipSide = 'light'
): boolean {
  if (!card.flexColor) return false;
  const face = getCardFace(card, activeSide);
  const topFace = getCardFace(topDiscard, activeSide);
  if (face.color === activeColor || face.value === topFace.value) {
    return false;
  }
  return card.flexColor === activeColor;
}

/**
 * UNO Flex rule: Whenever every player's Power Card is on Red ✘, all Power Cards reset back to Green ✓ together.
 */
export function applyPowerCardAllRedReset(players: PlayerState[]): {
  players: PlayerState[];
  didReset: boolean;
} {
  if (players.length > 0 && players.every((p) => !p.powerCardOn)) {
    return {
      players: players.map((p) => ({ ...p, powerCardOn: true })),
      didReset: true,
    };
  }
  return { players, didReset: false };
}

export function getColorMatchingCards(
  hand: UnoCard[],
  activeColor: CardColor,
  activeSide: FlipSide = 'light'
): UnoCard[] {
  return hand.filter((c) => getCardFace(c, activeSide).color === activeColor);
}

export function isWildDrawNoBluffLegal(
  hand: UnoCard[],
  activeColor: CardColor,
  activeSide: FlipSide = 'light'
): boolean {
  return getColorMatchingCards(hand, activeColor, activeSide).length === 0;
}

/** Alias kept for backwards compatibility */
export const isWild4NoBluffLegal = isWildDrawNoBluffLegal;

export function drawCardsFromPiles(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[]; reshuffled: boolean } {
  let nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  const drawn: UnoCard[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i += 1) {
    if (nextDraw.length === 0) {
      if (nextDiscard.length <= 1) {
        break;
      }
      const top = nextDiscard[nextDiscard.length - 1];
      const recyclable = nextDiscard.slice(0, nextDiscard.length - 1);
      nextDraw = shuffleDeck(recyclable);
      nextDiscard = [top];
      reshuffled = true;
    }

    const card = nextDraw.pop();
    if (card) {
      drawn.push(card);
    }
  }

  return { drawn, drawPile: nextDraw, discardPile: nextDiscard, reshuffled };
}

/**
 * UNO Flip Dark Side Wild Draw Color:
 * Draws cards one-by-one until a card matching `targetColor` on the Dark Side is pulled
 * (or the deck is exhausted).
 */
export function drawUntilColor(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  targetColor: CardColor,
  activeSide: FlipSide
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[]; reshuffled: boolean } {
  let nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  const drawn: UnoCard[] = [];
  let reshuffled = false;

  const maxSafety = 112;
  for (let i = 0; i < maxSafety; i += 1) {
    const res = drawCardsFromPiles(nextDraw, nextDiscard, 1);
    nextDraw = res.drawPile;
    nextDiscard = res.discardPile;
    if (res.reshuffled) reshuffled = true;
    const pulled = res.drawn[0];
    if (!pulled) break;
    drawn.push(pulled);
    if (getCardFace(pulled, activeSide).color === targetColor) {
      break;
    }
  }

  return { drawn, drawPile: nextDraw, discardPile: nextDiscard, reshuffled };
}

export function calculateHandPoints(hand: UnoCard[], activeSide: FlipSide = 'light'): number {
  return hand.reduce((sum, card) => sum + getCardFace(card, activeSide).points, 0);
}

export function buildRoundSummary(
  players: PlayerState[],
  winnerIndex: number,
  roundNumber: number,
  gameMode: GameMode,
  activeSide: FlipSide = 'light'
): { updatedPlayers: PlayerState[]; summary: RoundSummary } {
  const winningTeam = gameMode === 'teams2v2' ? players[winnerIndex].team : undefined;
  let pointsEarned = 0;

  const rawBreakdowns = players.map((p, idx) => {
    const isOnWinningSide =
      gameMode === 'teams2v2' ? p.team === winningTeam : idx === winnerIndex;
    const pts = isOnWinningSide ? 0 : calculateHandPoints(p.hand, activeSide);
    pointsEarned += pts;
    return {
      playerIndex: idx,
      playerName: p.name,
      team: p.team,
      cardsRemaining: p.hand,
      pointsContributed: pts,
    };
  });

  const updatedPlayers = players.map((p, idx) => {
    const isOnWinningSide =
      gameMode === 'teams2v2' ? p.team === winningTeam : idx === winnerIndex;
    return isOnWinningSide ? { ...p, score: p.score + pointsEarned } : p;
  });

  const handBreakdowns = rawBreakdowns.map((row) => ({
    ...row,
    totalScore: updatedPlayers[row.playerIndex].score,
  }));

  return {
    updatedPlayers,
    summary: {
      roundNumber,
      winnerIndex,
      winningTeam,
      endingSide: activeSide,
      pointsEarned,
      handBreakdowns,
    },
  };
}

export function getCardValueLabel(value: CardValue): string {
  switch (value) {
    case 'skip':
      return 'Skip';
    case 'skip_all':
      return 'Skip Everyone';
    case 'reverse':
      return 'Reverse';
    case 'draw1':
      return 'Draw One';
    case 'draw2':
      return 'Draw Two';
    case 'draw5':
      return 'Draw Five';
    case 'flip':
      return 'Flip';
    case 'wild':
      return 'Wild';
    case 'wild_skip':
      return 'Wild Skip';
    case 'wild_reverse':
      return 'Wild Reverse';
    case 'wild_skip2':
      return 'Wild Skip Two';
    case 'wild4':
      return 'Wild Draw Four';
    case 'wild_draw2':
      return 'Wild Draw Two';
    case 'wild_draw_color':
      return 'Wild Draw Color';
    case 'wild_targeted_draw2':
      return 'Targeted +2';
    case 'wild_forced_swap':
      return 'Forced Swap';
    case 'wild_all_flip':
      return 'Wild All Flip';
    case 'wild_all_draw':
      return 'Wild All Draw';
    default:
      return value;
  }
}

export function getCardLabel(card: UnoCard, activeSide: FlipSide = 'light'): string {
  const face = getCardFace(card, activeSide);
  const base =
    face.color === 'black'
      ? getCardValueLabel(face.value)
      : `${COLOR_LABELS[face.color]} ${getCardValueLabel(face.value)}`;
  if (card.flexColor) {
    return `${base} (Flex ${COLOR_LABELS[card.flexColor]})`;
  }
  if (card.powerFlip) {
    return `${base} (Power Flip)`;
  }
  return base;
}

const COLOR_SORT_ORDER: Record<UnoCard['color'], number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  pink: 0,
  teal: 1,
  orange: 2,
  purple: 3,
  black: 4,
};

const VALUE_SORT_ORDER: Record<CardValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  draw1: 10,
  skip: 11,
  skip_all: 11,
  reverse: 12,
  draw2: 13,
  draw5: 13,
  flip: 14,
  wild: 15,
  wild_reverse: 16,
  wild_skip: 17,
  wild_skip2: 18,
  wild_draw2: 19,
  wild_targeted_draw2: 20,
  wild4: 21,
  wild_draw_color: 22,
  wild_forced_swap: 23,
  wild_all_flip: 24,
  wild_all_draw: 25,
};

export function sortHand(hand: UnoCard[], activeSide: FlipSide = 'light'): UnoCard[] {
  return [...hand].sort((a, b) => {
    const fa = getCardFace(a, activeSide);
    const fb = getCardFace(b, activeSide);
    const cDiff = COLOR_SORT_ORDER[fa.color] - COLOR_SORT_ORDER[fb.color];
    if (cDiff !== 0) return cDiff;
    return VALUE_SORT_ORDER[fa.value] - VALUE_SORT_ORDER[fb.value];
  });
}

export function getHumanCount(players: PlayerState[]): number {
  return players.filter((p) => p.type === 'human').length;
}

export function getInitialViewingIndex(players: PlayerState[], currentPlayerIndex: number): number {
  if (players[currentPlayerIndex]?.type === 'human') {
    return currentPlayerIndex;
  }
  const firstHuman = players.findIndex((p) => p.type === 'human');
  return firstHuman >= 0 ? firstHuman : 0;
}

export function pickBestColorForHand(hand: UnoCard[], activeSide: FlipSide = 'light'): CardColor {
  const validColors = getColorsForSide(activeSide);
  const counts: Partial<Record<CardColor, number>> = {};
  for (const c of validColors) counts[c] = 0;

  for (const card of hand) {
    const face = getCardFace(card, activeSide);
    if (face.color !== 'black' && counts[face.color] !== undefined) {
      counts[face.color] = (counts[face.color] ?? 0) + 1;
    }
  }
  let best: CardColor = validColors[0];
  let max = -1;
  for (const color of validColors) {
    const n = counts[color] ?? 0;
    if (n > max) {
      max = n;
      best = color;
    }
  }
  return best;
}

export function startNewRound(
  settings: LobbySettings,
  existingPlayers?: PlayerState[],
  nextRoundNumber = 1,
  nextDealerIndex = 0,
  isRemoteRoom = false
): GameState {
  const is2v2 = settings.gameMode === 'teams2v2';
  const isFlip = settings.gameMode === 'flip';
  const isAllWild = settings.gameMode === 'all_wild';
  const isFlex = settings.gameMode === 'flex';
  const playerCount = is2v2 ? 4 : settings.playerCount;
  const activeSide: FlipSide = 'light';

  let drawPile = shuffleDeck(
    isFlex
      ? createUnoFlexDeck()
      : isAllWild
      ? createAllWildDeck()
      : isFlip
      ? createUnoFlipDeck()
      : createOfficialDeck()
  );

  const players: PlayerState[] = settings.seats.slice(0, playerCount).map((seat, idx) => {
    const hand: UnoCard[] = [];
    for (let c = 0; c < 7; c += 1) {
      const dealt = drawPile.pop();
      if (dealt) hand.push(dealt);
    }
    return {
      id: seat.id,
      name: seat.name.trim() || `Player ${idx + 1}`,
      type: seat.type,
      difficulty: seat.difficulty,
      avatar: seat.avatar,
      team: is2v2 ? (idx % 2 === 0 ? 'A' : 'B') : undefined,
      hand: sortHand(hand, activeSide),
      score: existingPlayers ? (existingPlayers[idx]?.score ?? 0) : 0,
      calledUno: false,
      unoVulnerable: false,
      powerCardOn: true,
      remoteDisconnected: existingPlayers ? existingPlayers[idx]?.remoteDisconnected : false,
    };
  });

  // Flip starting discard card
  let firstCard = drawPile.pop()!;
  if (isFlex) {
    // UNO Flex rule: keep flipping until a number card appears
    const isNumberCard = (c: UnoCard) =>
      c.color !== 'black' && Number(c.value) >= 1 && Number(c.value) <= 8;
    while (!isNumberCard(firstCard)) {
      drawPile.unshift(firstCard);
      drawPile = shuffleDeck(drawPile);
      firstCard = drawPile.pop()!;
    }
  } else if (!isAllWild) {
    // Classic / 2v2 / Flip: never Wild Draw Four / Wild Draw Two / Flip on opening
    while (
      firstCard.value === 'wild4' ||
      firstCard.value === 'wild_draw2' ||
      firstCard.value === 'flip'
    ) {
      drawPile.unshift(firstCard);
      drawPile = shuffleDeck(drawPile);
      firstCard = drawPile.pop()!;
    }
  }

  const discardPile: UnoCard[] = [firstCard];
  let direction: PlayDirection = 1;
  const dealerIndex = ((nextDealerIndex % playerCount) + playerCount) % playerCount;
  const leftOfDealer = getNextPlayerIndex(dealerIndex, 1, playerCount, 1);

  let currentPlayerIndex = leftOfDealer;
  let activeColor: CardColor = firstCard.color === 'black' ? 'yellow' : firstCard.color;
  let phase: GameState['phase'] = 'PLAYING';
  let pendingDrawStack: PendingDrawStack | null = null;
  let bannerText = isAllWild
    ? `All Wild — opening action ignored. ${players[currentPlayerIndex].name}, play any card!`
    : isFlex
    ? `UNO Flex — all Power Cards Green ✓. ${players[currentPlayerIndex].name}'s turn`
    : `${players[currentPlayerIndex].name}'s turn`;
  let bannerAccent: CardColor | 'neutral' = isAllWild ? 'neutral' : activeColor;

  if (!isAllWild && !isFlex) {
    if (firstCard.value === 'wild') {
      if (players[currentPlayerIndex].type === 'human') {
        phase = 'CHOOSING_COLOR';
        bannerText = `Opening Wild — ${players[currentPlayerIndex].name}, choose the starting color`;
        bannerAccent = 'neutral';
      } else {
        activeColor = pickBestColorForHand(players[currentPlayerIndex].hand, activeSide);
        bannerText = `Opening Wild — ${players[currentPlayerIndex].name} chose ${COLOR_LABELS[activeColor]}`;
        bannerAccent = activeColor;
      }
    } else if (firstCard.value === 'skip') {
      const skippedName = players[leftOfDealer].name;
      currentPlayerIndex = getNextPlayerIndex(leftOfDealer, direction, playerCount, 1);
      bannerText = `Opening Skip — ${skippedName} skipped, ${players[currentPlayerIndex].name} starts`;
    } else if (firstCard.value === 'reverse') {
      direction = -1;
      currentPlayerIndex = dealerIndex;
      bannerText = `Opening Reverse — direction reversed, ${players[currentPlayerIndex].name} starts`;
    } else if (firstCard.value === 'draw1' || firstCard.value === 'draw2') {
      const drawAmt = firstCard.value === 'draw1' ? 1 : 2;
      if (settings.allowStacking) {
        pendingDrawStack = { count: drawAmt, cardType: firstCard.value };
        currentPlayerIndex = leftOfDealer;
        bannerText = `Opening +${drawAmt} — ${players[leftOfDealer].name} may stack or take ${drawAmt}`;
      } else {
        const penalized = players[leftOfDealer];
        const drawResult = drawCardsFromPiles(drawPile, discardPile, drawAmt);
        drawPile = drawResult.drawPile;
        penalized.hand = sortHand([...penalized.hand, ...drawResult.drawn], activeSide);
        currentPlayerIndex = getNextPlayerIndex(leftOfDealer, direction, playerCount, 1);
        bannerText = `Opening +${drawAmt} — ${penalized.name} draws ${drawAmt}, ${players[currentPlayerIndex].name} starts`;
      }
    }
  }

  const humanCount = getHumanCount(players);
  const viewingPlayerIndex = getInitialViewingIndex(players, currentPlayerIndex);
  let nextPhaseAfterPass: GameState['phase'] = phase;

  if (!isRemoteRoom && humanCount > 1 && players[currentPlayerIndex].type === 'human') {
    nextPhaseAfterPass = phase;
    phase = 'PASS_DEVICE';
  }

  return {
    phase,
    gameMode: settings.gameMode,
    activeSide,
    roundNumber: nextRoundNumber,
    dealerIndex,
    players,
    drawPile,
    discardPile,
    activeColor,
    direction,
    currentPlayerIndex,
    viewingPlayerIndex,
    pendingDrawStack,
    pendingWildCard: null,
    pendingFlipWild: false,
    pendingTargetCard: null,
    pendingFlexCard: null,
    pendingWild4BluffInfo: null,
    drawnPlayableCard: null,
    wild4Challenge: null,
    nextPhaseAfterPass,
    banner: {
      id: Date.now(),
      text: bannerText,
      accent: bannerAccent,
    },
    roundSummary: null,
    ariaAnnouncement: `Round ${nextRoundNumber} started${
      isFlex
        ? ' in UNO Flex'
        : isAllWild
        ? ' in UNO All Wild'
        : isFlip
        ? ' on the Light Side'
        : ''
    }. Opening card is ${getCardLabel(firstCard, activeSide)}. ${bannerText}.`,
  };
}
