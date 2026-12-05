export type LightCardColor = 'red' | 'yellow' | 'green' | 'blue';
export type DarkCardColor = 'pink' | 'teal' | 'orange' | 'purple';
export type CardColor = LightCardColor | DarkCardColor;
export type WildColor = CardColor | 'black';

export type FlipSide = 'light' | 'dark';

export type NumberValue = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type ActionValue =
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'draw1'
  | 'draw5'
  | 'skip_all'
  | 'flip';
export type WildValue =
  | 'wild'
  | 'wild4'
  | 'wild_draw2'
  | 'wild_draw_color'
  | 'wild_skip'
  | 'wild_reverse'
  | 'wild_skip2'
  | 'wild_targeted_draw2'
  | 'wild_forced_swap'
  | 'wild_all_flip'
  | 'wild_all_draw';
export type CardValue = NumberValue | ActionValue | WildValue;

export interface CardFace {
  color: WildColor;
  value: CardValue;
  points: number;
}

export interface UnoCard {
  id: string;
  /** Active/default face (Light Side in UNO Flip, standard face in Classic/2v2/Flex) */
  color: WildColor;
  value: CardValue;
  points: number;
  /** Opposite Dark Side face — present on all 112 double-sided UNO Flip cards */
  darkFace?: CardFace;
  /** UNO Flex: secondary Flex color on Flex Number cards (play resumes on primary color) */
  flexColor?: LightCardColor;
  /** UNO Flex: number card carrying a Power Card Flip icon (must flip own Power Card) */
  powerFlip?: boolean;
  /** UNO Flex: action or wild card that has an alternate Flex effect when Power Card is Green ✓ */
  flexAction?: boolean;
  discardTilt: number;
  discardOffsetX: number;
  discardOffsetY: number;
}

export type PlayerType = 'human' | 'bot';
export type BotDifficulty = 'casual' | 'standard' | 'sharp';
export type GameMode = 'classic' | 'teams2v2' | 'flip' | 'all_wild' | 'flex';
export type AvatarId = 'ace' | 'nova' | 'leo' | 'maya' | 'kai' | 'zara' | 'robo' | 'fox';
export type TableTheme =
  | 'emerald'
  | 'meadow'
  | 'midnight'
  | 'mahogany'
  | 'royal'
  | 'sunset'
  | 'ocean';
export type TargetScore = 0 | 200 | 500;
export type GameSpeed = 'relaxed' | 'normal' | 'fast';

export interface SeatConfig {
  id: string;
  name: string;
  type: PlayerType;
  difficulty: BotDifficulty;
  avatar: AvatarId;
}

export interface LobbySettings {
  gameMode: GameMode;
  playerCount: 2 | 3 | 4;
  seats: SeatConfig[];
  allowStacking: boolean;
  targetScore: TargetScore;
  gameSpeed: GameSpeed;
  tableTheme: TableTheme;
  colorblindSymbols: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  type: PlayerType;
  difficulty: BotDifficulty;
  avatar: AvatarId;
  team?: 'A' | 'B';
  hand: UnoCard[];
  score: number;
  calledUno: boolean;
  unoVulnerable: boolean;
  /** UNO Flex: Power Card status — true = Green ✓ (Flex Ready), false = Red ✘ (Flipped Off) */
  powerCardOn: boolean;
  /** Online multiplayer: true when a remote human player is temporarily disconnected */
  remoteDisconnected?: boolean;
}

export type PlayDirection = 1 | -1;

export type GamePhase =
  | 'LOBBY'
  | 'PASS_DEVICE'
  | 'PLAYING'
  | 'CHOOSING_FLEX'
  | 'CHOOSING_COLOR'
  | 'CHOOSING_TARGET'
  | 'DRAWN_CARD_DECISION'
  | 'WILD4_CHALLENGE'
  | 'ROUND_OVER'
  | 'MATCH_OVER';

export interface PendingDrawStack {
  count: number;
  cardType: 'draw1' | 'draw2' | 'draw5' | 'wild_draw2' | 'wild4';
}

export interface WildDrawPendingChallenge {
  offenderIndex: number;
  victimIndex: number;
  previousActiveColor: CardColor;
  chosenColor: CardColor;
  cardValue: 'wild4' | 'wild_draw2' | 'wild_draw_color';
  wasBluff: boolean;
  matchingCardsHeld: UnoCard[];
}

export type PartnerSignalKind =
  | 'color_red'
  | 'color_blue'
  | 'color_green'
  | 'color_yellow'
  | 'draw'
  | 'plus2'
  | 'plus4'
  | 'action'
  | 'nice';

export interface PartnerSignalMessage {
  id: number;
  senderIndex: number;
  kind: PartnerSignalKind;
  text: string;
}

export const PARTNER_QUICK_SIGNALS: Array<{
  kind: PartnerSignalKind;
  label: string;
  shortLabel: string;
  accent?: LightCardColor;
}> = [
  { kind: 'color_red', label: 'Change Red', shortLabel: 'Red', accent: 'red' },
  { kind: 'color_blue', label: 'Change Blue', shortLabel: 'Blue', accent: 'blue' },
  { kind: 'color_green', label: 'Change Green', shortLabel: 'Green', accent: 'green' },
  { kind: 'color_yellow', label: 'Change Yellow', shortLabel: 'Yellow', accent: 'yellow' },
  { kind: 'draw', label: 'Draw Card', shortLabel: 'Draw' },
  { kind: 'plus2', label: 'Play +2', shortLabel: '+2' },
  { kind: 'plus4', label: 'Play +4', shortLabel: '+4' },
  { kind: 'action', label: 'Skip / Rev', shortLabel: 'Skip/Rev' },
  { kind: 'nice', label: 'Nice Play!', shortLabel: 'Nice!' },
];

export interface RoundSummary {
  roundNumber: number;
  winnerIndex: number;
  winningTeam?: 'A' | 'B';
  endingSide: FlipSide;
  pointsEarned: number;
  handBreakdowns: Array<{
    playerIndex: number;
    playerName: string;
    team?: 'A' | 'B';
    cardsRemaining: UnoCard[];
    pointsContributed: number;
    totalScore: number;
  }>;
}

export interface ActionBanner {
  id: number;
  text: string;
  accent: CardColor | 'neutral';
}

export interface GameState {
  phase: GamePhase;
  gameMode: GameMode;
  activeSide: FlipSide;
  roundNumber: number;
  dealerIndex: number;
  players: PlayerState[];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: CardColor;
  direction: PlayDirection;
  currentPlayerIndex: number;
  viewingPlayerIndex: number;
  pendingDrawStack: PendingDrawStack | null;
  pendingWildCard: UnoCard | null;
  pendingWildSourcePhase?: 'PLAYING' | 'DRAWN_CARD_DECISION';
  pendingWildPrevCalledUno?: boolean;
  /** True when a Flip card flipped the table onto a Wild face and needs a color chosen */
  pendingFlipWild?: boolean;
  /** Active card awaiting opponent target selection in UNO All Wild / UNO Flex */
  pendingTargetCard?: UnoCard | null;
  pendingTargetSourcePhase?: 'PLAYING' | 'DRAWN_CARD_DECISION';
  pendingTargetPrevCalledUno?: boolean;
  pendingTargetUseFlex?: boolean;
  pendingTargetColor?: CardColor;
  /** UNO Flex: card awaiting Standard vs Flex decision when player's Power Card is Green ✓ */
  pendingFlexCard?: UnoCard | null;
  pendingFlexSourcePhase?: 'PLAYING' | 'DRAWN_CARD_DECISION';
  pendingFlexPrevCalledUno?: boolean;
  pendingWildUseFlex?: boolean;
  pendingWild4BluffInfo: {
    previousActiveColor: CardColor;
    wasBluff: boolean;
    matchingCardsHeld: UnoCard[];
  } | null;
  drawnPlayableCard: UnoCard | null;
  wild4Challenge: WildDrawPendingChallenge | null;
  nextPhaseAfterPass: GamePhase;
  banner: ActionBanner;
  roundSummary: RoundSummary | null;
  ariaAnnouncement: string;
}

export const DEFAULT_LOBBY_SETTINGS: LobbySettings = {
  gameMode: 'classic',
  playerCount: 4,
  seats: [
    { id: 'seat-1', name: 'You', type: 'human', difficulty: 'standard', avatar: 'ace' },
    { id: 'seat-2', name: 'Elena', type: 'bot', difficulty: 'standard', avatar: 'nova' },
    { id: 'seat-3', name: 'Marcus', type: 'bot', difficulty: 'sharp', avatar: 'leo' },
    { id: 'seat-4', name: 'Priya', type: 'bot', difficulty: 'casual', avatar: 'maya' },
  ],
  allowStacking: true,
  targetScore: 500,
  gameSpeed: 'normal',
  tableTheme: 'emerald',
  colorblindSymbols: false,
  soundEnabled: true,
  reducedMotion: false,
};
