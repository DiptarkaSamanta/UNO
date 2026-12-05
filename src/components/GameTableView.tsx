import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Eye,
  MessageSquare,
  Moon,
  Palette,
  RotateCcw,
  RotateCw,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  canPlayCard,
  COLOR_LABELS,
  getCardFace,
  getCardLabel,
  getHumanCount,
  getOppositeSide,
  getPartnerIndex,
  isWildDrawNoBluffLegal,
} from '../game/engine';
import unoTableFeltImg from '../assets/images/uno_table_felt_1796381733184.jpg';
import { getTableTheme, TABLE_THEMES } from '../game/themes';
import {
  CardColor,
  FlipSide,
  GameState,
  LobbySettings,
  PARTNER_QUICK_SIGNALS,
  PartnerSignalKind,
  PartnerSignalMessage,
  PlayDirection,
  PlayerState,
  TableTheme,
  UnoCard,
} from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';
import { ColorblindEmblem, UnoCardView } from './UnoCardView';

interface GameTableViewProps {
  state: GameState;
  settings: LobbySettings;
  focusedCardIndex: number;
  activeSignals: Record<number, PartnerSignalMessage>;
  onFocusCardIndex: (index: number) => void;
  onPlayCard: (card: UnoCard) => void;
  onDrawCard: () => void;
  onPlayDrawnCard: () => void;
  onKeepDrawnCard: () => void;
  onCallUno: (playerIndex: number) => void;
  onCatchUno: (targetPlayerIndex: number) => void;
  onSendPartnerSignal: (kind: PartnerSignalKind) => void;
  onSortHand: () => void;
  onSelectTheme: (theme: TableTheme) => void;
  onToggleSound: () => void;
  onToggleColorblind: () => void;
  onOpenRules: () => void;
  onExitToLobby: () => void;
  roomCode?: string;
}

const ACTIVE_COLOR_STYLES: Record<
  CardColor,
  { hex: string; glowHex: string; dot: string }
> = {
  red: {
    hex: '#F03E24',
    glowHex: 'rgba(240, 62, 36, 0.36)',
    dot: 'bg-[#E52B0F]',
  },
  yellow: {
    hex: '#FACC15',
    glowHex: 'rgba(250, 204, 21, 0.36)',
    dot: 'bg-[#F5C518]',
  },
  green: {
    hex: '#4ADE80',
    glowHex: 'rgba(74, 222, 128, 0.34)',
    dot: 'bg-[#38A71C]',
  },
  blue: {
    hex: '#3894FF',
    glowHex: 'rgba(56, 148, 255, 0.38)',
    dot: 'bg-[#186EE8]',
  },
  pink: {
    hex: '#F472B6',
    glowHex: 'rgba(236, 72, 153, 0.4)',
    dot: 'bg-[#EC4899]',
  },
  teal: {
    hex: '#2DD4BF',
    glowHex: 'rgba(20, 184, 166, 0.4)',
    dot: 'bg-[#14B8A6]',
  },
  orange: {
    hex: '#FB923C',
    glowHex: 'rgba(249, 115, 22, 0.4)',
    dot: 'bg-[#F97316]',
  },
  purple: {
    hex: '#C084FC',
    glowHex: 'rgba(147, 51, 234, 0.42)',
    dot: 'bg-[#9333EA]',
  },
};

const CircularDirectionTrack: React.FC<{
  direction: PlayDirection;
  activeColor: CardColor;
  reducedMotion: boolean;
}> = ({ direction, activeColor, reducedMotion }) => {
  const palette = ACTIVE_COLOR_STYLES[activeColor];
  const isClockwise = direction === 1;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center"
    >
      <div
        className="w-full h-full rounded-full transition-shadow duration-300"
        style={{
          background: `radial-gradient(circle, ${palette.glowHex} 0%, rgba(0,0,0,0.2) 60%, transparent 72%)`,
        }}
      />

      <motion.svg
        key={`dir-ring-${direction}`}
        viewBox="0 0 360 360"
        className="absolute inset-0 w-full h-full overflow-visible"
        initial={{ rotate: 0 }}
        animate={reducedMotion ? { rotate: 0 } : { rotate: isClockwise ? 360 : -360 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { repeat: Infinity, duration: 14, ease: 'linear' }
        }
      >
        <circle
          cx="180"
          cy="180"
          r="164"
          fill="rgba(0, 0, 0, 0.22)"
          stroke={palette.hex}
          strokeOpacity="0.45"
          strokeWidth="2.5"
        />

        {[0, 90, 180, 270].map((angle) => (
          <g
            key={angle}
            transform={
              isClockwise
                ? `rotate(${angle} 180 180)`
                : `rotate(${angle} 180 180) scale(-1, 1) translate(-360, 0)`
            }
          >
            <path
              d="M 110.7 31.4 A 164 164 0 0 1 230.7 24.0"
              fill="none"
              stroke={palette.hex}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeOpacity="0.92"
            />
            <polygon
              points="251.9,32.6 228.2,11.8 222.2,32.9"
              fill={palette.hex}
              stroke="#07130D"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        ))}
      </motion.svg>
    </div>
  );
};

interface OpponentBadgeProps {
  player: PlayerState;
  playerIndex: number;
  isCurrentTurn: boolean;
  isPartner: boolean;
  isFlipMode: boolean;
  isFlexMode: boolean;
  activeSide: FlipSide;
  variant: 'mobile' | 'top' | 'side';
  canCatch: boolean;
  colorblindSymbols: boolean;
  signal?: PartnerSignalMessage;
  onCatch: (idx: number) => void;
}

const OpponentSeat: React.FC<OpponentBadgeProps> = ({
  player,
  playerIndex,
  isCurrentTurn,
  isPartner,
  isFlipMode,
  isFlexMode,
  activeSide,
  variant,
  canCatch,
  colorblindSymbols,
  signal,
  onCatch,
}) => {
  const showFaceUpPartnerCards = isPartner && player.hand.length > 0;
  // In UNO Flip, players hold their active side facing themselves, so opponents see the OPPOSITE face!
  const showFlipOppositeCards = isFlipMode && player.hand.length > 0;
  const oppositeSide = getOppositeSide(activeSide);
  const showCardFaces = showFaceUpPartnerCards || showFlipOppositeCards;
  const displayedFaceSide: FlipSide = showFlipOppositeCards ? oppositeSide : activeSide;
  const maxVisible = variant === 'mobile' ? 5 : variant === 'top' ? 7 : 5;
  const visibleCards = showCardFaces ? player.hand.slice(0, maxVisible) : [];
  const visibleBacks = Math.min(player.hand.length, variant === 'top' ? 6 : 5);
  const extraCount = showCardFaces
    ? player.hand.length - visibleCards.length
    : player.hand.length - visibleBacks;

  if (variant === 'mobile') {
    return (
      <div
        aria-label={`${player.name}${isPartner ? ' (Partner)' : ''}, ${player.hand.length} cards, ${
          player.score
        } points${isCurrentTurn ? ', current turn' : ''}`}
        className="relative flex flex-col items-center gap-1 min-w-0 flex-1"
      >
        {/* Partner Speech Bubble */}
        <AnimatePresence>
          {signal && (
            <motion.div
              key={signal.id}
              initial={{ opacity: 0, y: 6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.92 }}
              className="absolute -bottom-7 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-lg bg-white text-slate-950 font-display font-bold text-[11px] shadow-lg whitespace-nowrap border border-amber-400"
            >
              {signal.text}
            </motion.div>
          )}
        </AnimatePresence>

        <div
          className={`w-full px-1.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all duration-200 ${
            isCurrentTurn
              ? 'bg-amber-400/22 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
              : isPartner
              ? 'bg-sky-950/60 border-sky-300/45'
              : 'bg-black/48 border-white/12'
          }`}
        >
          <PlayerAvatar
            avatarId={player.avatar}
            size="xs"
            active={isCurrentTurn}
            teamBadge={player.team}
          />
          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center gap-1 font-display font-bold text-[11px] text-white truncate leading-tight">
              <span className="truncate">{player.name}</span>
              {player.remoteDisconnected && (
                <span className="text-[9px] font-semibold text-amber-300 shrink-0">· Off</span>
              )}
            </div>
            <div className="flex items-center gap-1 text-[10px] font-mono-num text-slate-200 leading-tight mt-0.5">
              <span className={player.hand.length === 1 ? 'text-amber-300 font-bold' : ''}>
                {player.hand.length}c
              </span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span>{player.score}p</span>
              {isFlexMode && (
                <>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span
                    className={`inline-flex items-center gap-0.5 font-semibold ${
                      player.powerCardOn ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {player.powerCardOn ? '✓' : '✘'}
                  </span>
                </>
              )}
              {player.hand.length === 1 && player.calledUno && (
                <span className="font-display font-black text-amber-300">UNO</span>
              )}
            </div>
          </div>
        </div>

        {canCatch && player.unoVulnerable && (
          <button
            type="button"
            onClick={() => onCatch(playerIndex)}
            className="w-full px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-display font-bold text-[11px] shadow-md cursor-pointer min-h-[28px]"
          >
            Catch +2
          </button>
        )}
      </div>
    );
  }

  if (variant === 'top') {
    return (
      <div
        aria-label={`${player.name}${isPartner ? ' (Your Partner)' : ''}, ${
          player.hand.length
        } cards, ${player.score} points${isCurrentTurn ? ', current turn' : ''}`}
        className="relative flex items-center justify-center gap-3 px-2 py-0.5"
      >
        <div
          className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-all duration-200 ${
            isCurrentTurn
              ? 'bg-amber-400/22 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
              : isPartner
              ? 'bg-sky-950/60 border-sky-300/50'
              : 'bg-black/48 border-white/12'
          }`}
        >
          <PlayerAvatar
            avatarId={player.avatar}
            size="sm"
            active={isCurrentTurn}
            teamBadge={player.team}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-sm text-white truncate max-w-[130px]">
                {player.name}
              </span>
              {isPartner && (
                <span className="text-[11px] font-semibold text-sky-300">Partner</span>
              )}
              {player.remoteDisconnected && (
                <span className="text-[11px] font-semibold text-amber-300">Offline</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 font-mono-num text-xs text-slate-200">
              <span className={player.hand.length === 1 ? 'text-amber-300 font-bold' : ''}>
                {player.hand.length} {player.hand.length === 1 ? 'card' : 'cards'}
              </span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span>{player.score} pts</span>
              {isFlexMode && (
                <>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-sans font-semibold ${
                      player.powerCardOn ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {player.powerCardOn ? (
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-3 h-3" aria-hidden="true" />
                    )}
                    {player.powerCardOn ? 'Flex ✓' : 'Off ✘'}
                  </span>
                </>
              )}
              {player.hand.length === 1 && player.calledUno && (
                <span className="font-display font-black text-amber-300 ml-0.5">UNO!</span>
              )}
            </div>
          </div>
        </div>

        {/* Face-Up Partner Cards (2v2), Opposite-Side Cards (UNO Flip), or Card Backs (Classic) */}
        <div className="flex items-center">
          {showCardFaces
            ? visibleCards.map((card, i) => (
                <div
                  key={card.id}
                  style={{
                    marginLeft: i === 0 ? 0 : -12,
                    zIndex: i + 1,
                  }}
                >
                  <UnoCardView
                    card={card}
                    side={displayedFaceSide}
                    size="xs"
                    colorblindSymbols={colorblindSymbols}
                  />
                </div>
              ))
            : Array.from({ length: visibleBacks }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    marginLeft: i === 0 ? 0 : -18,
                    zIndex: i + 1,
                  }}
                >
                  <UnoCardView faceDown size="xs" />
                </div>
              ))}
          {extraCount > 0 && (
            <span className="ml-1.5 font-mono-num text-xs font-bold text-slate-100 drop-shadow">
              +{extraCount}
            </span>
          )}
        </div>

        {/* Floating Speech Bubble */}
        <AnimatePresence>
          {signal && (
            <motion.div
              key={signal.id}
              initial={{ opacity: 0, scale: 0.9, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -4 }}
              className="px-3 py-1 rounded-xl bg-white text-slate-950 font-display font-bold text-xs shadow-xl border-2 border-amber-400 whitespace-nowrap"
            >
              {signal.text}
            </motion.div>
          )}
        </AnimatePresence>

        {canCatch && player.unoVulnerable && (
          <button
            type="button"
            onClick={() => onCatch(playerIndex)}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-display font-bold text-xs shadow-lg transition-colors cursor-pointer min-h-[34px] whitespace-nowrap"
          >
            Catch UNO (+2)
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      aria-label={`${player.name}, ${player.hand.length} cards, ${player.score} points${
        isCurrentTurn ? ', current turn' : ''
      }`}
      className="relative flex flex-col items-center gap-2 w-[152px] lg:w-[174px]"
    >
      <div className="flex items-center justify-center h-[56px]">
        {showCardFaces
          ? visibleCards.map((card, i) => {
              const mid = (visibleCards.length - 1) / 2;
              const offset = i - mid;
              return (
                <div
                  key={card.id}
                  style={{
                    marginLeft: i === 0 ? 0 : -16,
                    transform: `rotate(${offset * 5}deg)`,
                    zIndex: i + 1,
                  }}
                >
                  <UnoCardView
                    card={card}
                    side={displayedFaceSide}
                    size="xs"
                    colorblindSymbols={colorblindSymbols}
                  />
                </div>
              );
            })
          : Array.from({ length: visibleBacks }).map((_, i) => {
              const mid = (visibleBacks - 1) / 2;
              const offset = i - mid;
              return (
                <div
                  key={i}
                  style={{
                    marginLeft: i === 0 ? 0 : -22,
                    transform: `rotate(${offset * 5}deg)`,
                    zIndex: i + 1,
                  }}
                >
                  <UnoCardView faceDown size="xs" />
                </div>
              );
            })}
        {extraCount > 0 && (
          <span className="ml-1.5 font-mono-num text-xs font-bold text-slate-200">
            +{extraCount}
          </span>
        )}
      </div>

      <div
        className={`w-full px-2.5 py-1.5 rounded-xl border transition-all duration-200 flex items-center gap-2 ${
          isCurrentTurn
            ? 'bg-amber-400/22 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.3)]'
            : 'bg-black/48 border-white/12'
        }`}
      >
        <PlayerAvatar
          avatarId={player.avatar}
          size="sm"
          active={isCurrentTurn}
          teamBadge={player.team}
        />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-1 font-display font-bold text-sm text-white truncate">
            <span className="truncate">{player.name}</span>
            {player.remoteDisconnected && (
              <span className="text-[10px] font-semibold text-amber-300 shrink-0">· Off</span>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-300 font-mono-num">
            <span className={player.hand.length === 1 ? 'text-amber-300 font-bold' : ''}>
              {player.hand.length}c
            </span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>{player.score}p</span>
            {isFlexMode && (
              <>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span
                  className={`font-sans font-bold ${
                    player.powerCardOn ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {player.powerCardOn ? '✓' : '✘'}
                </span>
              </>
            )}
          </div>
          {player.hand.length === 1 && player.calledUno && (
            <div className="font-display font-black text-[11px] text-amber-300 leading-tight">
              UNO!
            </div>
          )}
        </div>
      </div>

      {canCatch && player.unoVulnerable && (
        <button
          type="button"
          onClick={() => onCatch(playerIndex)}
          className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-display font-bold text-xs shadow-lg transition-colors cursor-pointer min-h-[34px] whitespace-nowrap"
        >
          Catch UNO (+2)
        </button>
      )}
    </div>
  );
};

export const GameTableView: React.FC<GameTableViewProps> = ({
  state,
  settings,
  focusedCardIndex,
  activeSignals,
  onFocusCardIndex,
  onPlayCard,
  onDrawCard,
  onPlayDrawnCard,
  onKeepDrawnCard,
  onCallUno,
  onCatchUno,
  onSendPartnerSignal,
  onSortHand,
  onSelectTheme,
  onToggleSound,
  onToggleColorblind,
  onOpenRules,
  onExitToLobby,
  roomCode,
}) => {
  const handContainerRef = useRef<HTMLDivElement | null>(null);
  const [fanWidth, setFanWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 24, 960) : 720
  );
  const [hoveredCardIdx, setHoveredCardIdx] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);

  useEffect(() => {
    const el = handContainerRef.current;
    if (!el) return;
    const update = () => {
      setFanWidth(el.clientWidth || window.innerWidth - 24);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const viewerIndex = state.viewingPlayerIndex;
  const viewer = state.players[viewerIndex];
  const currentPlayer = state.players[state.currentPlayerIndex];
  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const visibleDiscardStack = state.discardPile.slice(-4);
  const humanCount = getHumanCount(state.players);
  const isAllBotSpectator = humanCount === 0;
  const is2v2 = state.gameMode === 'teams2v2';
  const isFlip = state.gameMode === 'flip';
  const isAllWild = state.gameMode === 'all_wild';
  const isFlex = state.gameMode === 'flex';
  const isDarkSide = isFlip && state.activeSide === 'dark';
  const oppositeSide = getOppositeSide(state.activeSide);
  const topDrawCard = state.drawPile[state.drawPile.length - 1];
  const partnerIndex = getPartnerIndex(viewerIndex, state.gameMode, state.players.length);
  const partner = partnerIndex !== null ? state.players[partnerIndex] : null;
  const theme = getTableTheme(settings.tableTheme);

  const isViewerTurn =
    !isAllBotSpectator &&
    state.currentPlayerIndex === viewerIndex &&
    state.phase === 'PLAYING';

  const isViewerDrawnDecision =
    !isAllBotSpectator &&
    state.currentPlayerIndex === viewerIndex &&
    state.phase === 'DRAWN_CARD_DECISION' &&
    Boolean(state.drawnPlayableCard);

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    if (!isViewerTurn || !topDiscard) return set;
    for (const card of viewer.hand) {
      if (
        canPlayCard(
          card,
          topDiscard,
          state.activeColor,
          state.pendingDrawStack,
          state.activeSide,
          isFlex ? viewer.powerCardOn : false
        )
      ) {
        set.add(card.id);
      }
    }
    return set;
  }, [
    isViewerTurn,
    topDiscard,
    viewer.hand,
    viewer.powerCardOn,
    isFlex,
    state.activeColor,
    state.pendingDrawStack,
    state.activeSide,
  ]);

  const viewerHasPlayable = playableIds.size > 0;
  const wildDrawIsCleanLegal = useMemo(
    () => isWildDrawNoBluffLegal(viewer.hand, state.activeColor, state.activeSide),
    [viewer.hand, state.activeColor, state.activeSide]
  );

  const seatLayout = useMemo(() => {
    const count = state.players.length;
    const rel = (offset: number) => (viewerIndex + offset) % count;

    if (count === 2) {
      return {
        top: rel(1),
        left: null as number | null,
        right: null as number | null,
        mobileOrder: [rel(1)],
      };
    }
    if (count === 3) {
      return {
        top: null as number | null,
        left: rel(1),
        right: rel(2),
        mobileOrder: [rel(1), rel(2)],
      };
    }
    return {
      left: rel(1),
      top: rel(2),
      right: rel(3),
      mobileOrder: [rel(1), rel(2), rel(3)],
    };
  }, [state.players.length, viewerIndex]);

  const canCallUno =
    !isAllBotSpectator &&
    ((isViewerTurn && viewer.hand.length === 2 && !viewer.calledUno) ||
      (viewer.hand.length === 1 && viewer.unoVulnerable));

  const colorStyle = ACTIVE_COLOR_STYLES[state.activeColor];
  const deckLayers = Math.max(1, Math.min(5, Math.ceil(state.drawPile.length / 20)));
  const viewerSignal = activeSignals[viewerIndex];

  // Curved Fan Geometry — strict natural Z-order (zIndex = index + 1) so no card ever covers a neighbor's corner
  const handCount = viewer.hand.length;
  const isCompactWidth = fanWidth < 540;
  const baseCardW = isCompactWidth ? 76 : fanWidth < 768 ? 88 : 96;
  const baseCardH = isCompactWidth ? 112 : fanWidth < 768 ? 130 : 142;

  const safeWidth = Math.max(240, fanWidth - 28);
  const idealStep = baseCardW * (isCompactWidth ? 0.54 : 0.58);
  const neededStep = handCount <= 1 ? 0 : (safeWidth - baseCardW) / (handCount - 1);
  const cardStep = handCount <= 1 ? 0 : Math.min(idealStep, Math.max(22, neededStep));

  const totalFanSpan = handCount <= 1 ? baseCardW : cardStep * (handCount - 1) + baseCardW;
  const fanScale = totalFanSpan > safeWidth ? Math.max(0.72, safeWidth / totalFanSpan) : 1;

  const maxSpreadDeg = settings.reducedMotion
    ? 0
    : Math.min(isCompactWidth ? 32 : 40, Math.max(0, handCount - 1) * 4.6);
  const maxArchDrop = settings.reducedMotion
    ? 0
    : Math.min(isCompactWidth ? 18 : 24, Math.max(0, handCount - 1) * 2.8);

  return (
    <div
      className={`relative min-h-[100dvh] w-full flex flex-col overflow-x-hidden text-slate-100 select-none ${
        settings.reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {state.ariaAnnouncement}
      </div>

      {/* Tabletop Surface Backdrop with Selected Theme + Dark Side Twilight Atmosphere */}
      <div
        className="fixed inset-0 -z-10 overflow-hidden transition-colors duration-500"
        style={{ backgroundColor: isDarkSide ? '#12091E' : theme.baseBg }}
      >
        <img
          src={unoTableFeltImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover scale-105 transition-opacity duration-500 ${
            isDarkSide ? 'opacity-18 grayscale' : theme.feltOpacity
          }`}
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b transition-all duration-500 ${
            isDarkSide
              ? 'from-[#090412]/80 via-[#1E0C32]/72 to-[#090412]/90'
              : theme.overlayGradient
          }`}
        />
      </div>

      {/* Row 1: Compact Top HUD Header */}
      <header className="shrink-0 z-30 px-3 sm:px-6 py-2 bg-black/42 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2 relative">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitToLobby}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Lobby</span>
          </button>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-200 whitespace-nowrap">
            <span>
              {isFlex
                ? 'UNO Flex'
                : isAllWild
                ? 'UNO All Wild'
                : isFlip
                ? 'UNO Flip'
                : is2v2
                ? '2v2 Teams'
                : 'Classic'}
            </span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="font-mono-num">Round {state.roundNumber}</span>
            {roomCode && (
              <>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span className="font-mono-num font-bold text-amber-300">Room {roomCode}</span>
              </>
            )}
            {settings.allowStacking && !isFlex && (
              <>
                <span aria-hidden="true" className="text-white/30">·</span>
                <span>{isFlip || isAllWild ? 'Stack On' : '+2/+4 Stack'}</span>
              </>
            )}
          </div>
        </div>

        {/* Center Active Mode / Color & Direction */}
        <div className="flex items-center gap-2 sm:gap-3.5 text-xs sm:text-sm font-medium text-white whitespace-nowrap">
          {isFlip && (
            <>
              <div
                className={`inline-flex items-center gap-1 font-display font-bold ${
                  isDarkSide ? 'text-fuchsia-300' : 'text-amber-200'
                }`}
              >
                {isDarkSide ? (
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isDarkSide ? 'Dark Side' : 'Light Side'}</span>
              </div>
              <span aria-hidden="true" className="text-white/30">·</span>
            </>
          )}

          {isFlex && (
            <>
              <div className="inline-flex items-center gap-1 text-amber-300 font-display font-bold">
                <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Flex</span>
              </div>
              <span aria-hidden="true" className="text-white/30">·</span>
            </>
          )}

          {isAllWild ? (
            <div className="inline-flex items-center gap-1.5 text-amber-300 font-display font-bold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Wild</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 sm:gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-full border border-white/75 shrink-0 ${colorStyle.dot}`}
                aria-hidden="true"
              />
              {settings.colorblindSymbols && (
                <ColorblindEmblem color={state.activeColor} size={13} className="text-white" />
              )}
              <span className="font-display font-bold">{COLOR_LABELS[state.activeColor]}</span>
            </div>
          )}

          <span aria-hidden="true" className="text-white/30">·</span>

          <div className="inline-flex items-center gap-1 text-slate-100">
            {state.direction === 1 ? (
              <RotateCw className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            )}
            <span className="text-xs sm:text-sm">{state.direction === 1 ? 'CW' : 'CCW'}</span>
          </div>
        </div>

        {/* Utility Controls including Live Table Theme Switcher */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 relative">
          <button
            type="button"
            onClick={() => setThemePickerOpen((o) => !o)}
            aria-expanded={themePickerOpen}
            aria-label="Change table theme and color"
            title="Table Theme & Color"
            className={`p-2 rounded-lg transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center ${
              themePickerOpen
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Palette className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleColorblind}
            aria-pressed={settings.colorblindSymbols}
            aria-label={
              settings.colorblindSymbols
                ? 'Hide colorblind suit symbols'
                : 'Show colorblind suit symbols'
            }
            title="Colorblind suit symbols"
            className={`p-2 rounded-lg transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center ${
              settings.colorblindSymbols
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-200 hover:text-white hover:bg-white/10'
            }`}
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            title={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            className="p-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenRules}
            aria-label="Open UNO rules and scoring"
            title="Rules & Scoring"
            className="p-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Floating Live Theme Picker Dropdown */}
          {themePickerOpen && (
            <div
              role="menu"
              aria-label="Choose table theme"
              className="absolute right-0 top-11 z-40 w-48 p-2 rounded-xl bg-[#0D1915]/95 backdrop-blur-md border border-white/15 shadow-2xl space-y-1"
            >
              {TABLE_THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTheme(item.id);
                    setThemePickerOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer ${
                    settings.tableTheme === item.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-100 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/70 shrink-0"
                    style={{ backgroundColor: item.swatch }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Row 2: Main 3D Tabletop Arena */}
      <main className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-3 sm:px-6 pt-2 pb-1">
        {/* Mobile Opponents Row + Mobile 2v2 Partner Visible Cards Strip */}
        <div className="flex md:hidden flex-col items-center gap-2 w-full max-w-md mx-auto z-10">
          <div className="flex items-start justify-center gap-1.5 w-full">
            {seatLayout.mobileOrder.map((idx) => (
              <OpponentSeat
                key={state.players[idx].id}
                player={state.players[idx]}
                playerIndex={idx}
                isCurrentTurn={state.currentPlayerIndex === idx}
                isPartner={is2v2 && idx === partnerIndex}
                isFlipMode={isFlip}
                isFlexMode={isFlex}
                activeSide={state.activeSide}
                variant="mobile"
                canCatch={!isAllBotSpectator}
                colorblindSymbols={settings.colorblindSymbols}
                signal={activeSignals[idx]}
                onCatch={onCatchUno}
              />
            ))}
          </div>

          {/* On Mobile in 2v2: show opposite partner's face-up mini cards neatly right under the opponent row */}
          {is2v2 && partner && partner.hand.length > 0 && (
            <div className="flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl bg-sky-950/55 border border-sky-300/35">
              <span className="text-[10px] font-semibold text-sky-200 whitespace-nowrap">
                {partner.name}&apos;s hand:
              </span>
              <div className="flex items-center">
                {partner.hand.slice(0, 7).map((card, i) => (
                  <div key={card.id} style={{ marginLeft: i === 0 ? 0 : -12, zIndex: i + 1 }}>
                    <UnoCardView
                      card={card}
                      side={state.activeSide}
                      size="xs"
                      colorblindSymbols={settings.colorblindSymbols}
                    />
                  </div>
                ))}
                {partner.hand.length > 7 && (
                  <span className="ml-1 font-mono-num text-[10px] font-bold text-sky-100">
                    +{partner.hand.length - 7}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Top Seat (Opposite Partner in 2v2 / Opposite-Side in UNO Flip) */}
        {seatLayout.top !== null && (
          <div className="hidden md:flex shrink-0 justify-center z-10">
            <OpponentSeat
              player={state.players[seatLayout.top]}
              playerIndex={seatLayout.top}
              isCurrentTurn={state.currentPlayerIndex === seatLayout.top}
              isPartner={is2v2 && seatLayout.top === partnerIndex}
              isFlipMode={isFlip}
              isFlexMode={isFlex}
              activeSide={state.activeSide}
              variant="top"
              canCatch={!isAllBotSpectator}
              colorblindSymbols={settings.colorblindSymbols}
              signal={activeSignals[seatLayout.top]}
              onCatch={onCatchUno}
            />
          </div>
        )}

        {/* Middle Row: Desktop Left Seat — Circular Moving Arrow Track — Desktop Right Seat */}
        <div className="flex-1 min-h-0 flex items-center justify-center md:justify-between gap-4 lg:gap-8">
          <div className="hidden md:flex shrink-0 items-center justify-start min-w-[155px] lg:min-w-[176px]">
            {seatLayout.left !== null && (
              <OpponentSeat
                player={state.players[seatLayout.left]}
                playerIndex={seatLayout.left}
                isCurrentTurn={state.currentPlayerIndex === seatLayout.left}
                isPartner={false}
                isFlipMode={isFlip}
                isFlexMode={isFlex}
                activeSide={state.activeSide}
                variant="side"
                canCatch={!isAllBotSpectator}
                colorblindSymbols={settings.colorblindSymbols}
                signal={activeSignals[seatLayout.left]}
                onCatch={onCatchUno}
              />
            )}
          </div>

          {/* 3D Circular Moving Direction Orbit + Center Piles */}
          <div className="flex-1 min-w-0 flex flex-col items-center justify-center scene-3d py-1">
            <div className="table-surface-3d relative w-[270px] h-[270px] sm:w-[320px] sm:h-[320px] lg:w-[350px] lg:h-[350px] flex items-center justify-center">
              <CircularDirectionTrack
                direction={state.direction}
                activeColor={state.activeColor}
                reducedMotion={settings.reducedMotion}
              />

              {/* Active +N Draw Stack Counter Badge */}
              {state.pendingDrawStack && (
                <div className="absolute top-5 sm:top-6 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-xl bg-red-600 text-white font-display font-black text-xs sm:text-sm shadow-lg border border-amber-300 whitespace-nowrap">
                  Stack +{state.pendingDrawStack.count} Active
                </div>
              )}

              <motion.div
                key={isFlip ? `piles-${state.activeSide}` : 'piles-classic'}
                initial={isFlip && !settings.reducedMotion ? { rotateY: 90, opacity: 0.75 } : false}
                animate={{ rotateY: 0, opacity: 1 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="relative z-10 flex items-start justify-center gap-5 sm:gap-7"
              >
                {/* 3D Draw Pile (shows opposite-side top face in UNO Flip!) */}
                <div className="flex flex-col items-center gap-2.5">
                  <div className="relative">
                    {Array.from({ length: deckLayers }).map((_, idx) => (
                      <div
                        key={idx}
                        aria-hidden="true"
                        style={{
                          transform: `translateY(${(deckLayers - idx) * 1.6}px) translateX(${
                            (deckLayers - idx) * -0.5
                          }px)`,
                        }}
                        className={`pointer-events-none absolute inset-0 rounded-[11px] sm:rounded-[12px] border shadow-sm ${
                          isFlip && !isDarkSide
                            ? 'bg-[#1D1626] border-white/20'
                            : 'bg-[#E8E6DF] border-black/35'
                        }`}
                      />
                    ))}

                    <div
                      className={`relative transition-transform duration-150 ${
                        isViewerTurn ? 'hover:-translate-y-1.5 active:translate-y-0' : ''
                      }`}
                    >
                      <UnoCardView
                        card={isFlip && topDrawCard ? topDrawCard : undefined}
                        side={oppositeSide}
                        faceDown={!(isFlip && topDrawCard)}
                        size="md"
                        playable={isViewerTurn && !viewerHasPlayable}
                        colorblindSymbols={settings.colorblindSymbols}
                        onClick={isViewerTurn ? onDrawCard : undefined}
                        ariaLabel={
                          state.pendingDrawStack
                            ? `Take +${state.pendingDrawStack.count} stacked penalty cards`
                            : `Draw pile, ${state.drawPile.length} cards remaining${
                                isViewerTurn ? '. Click to draw a card.' : ''
                              }`
                        }
                      />
                    </div>
                  </div>

                  <div className="text-center leading-tight pt-0.5">
                    <div className="text-[11px] sm:text-xs font-semibold text-white drop-shadow">
                      {isViewerTurn && state.pendingDrawStack ? (
                        <span className="text-amber-300">
                          Take +{state.pendingDrawStack.count}
                        </span>
                      ) : isViewerTurn && !viewerHasPlayable ? (
                        <span className="text-amber-300">Tap to Draw</span>
                      ) : (
                        <span>Draw</span>
                      )}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-200/90 mt-0.5">
                      {state.drawPile.length} left
                    </div>
                  </div>
                </div>

                {/* 3D Discard Pile */}
                <div className="flex flex-col items-center gap-2.5">
                  <div className="relative w-[76px] h-[112px] sm:w-[88px] sm:h-[130px] lg:w-[96px] lg:h-[142px]">
                    <AnimatePresence initial={false}>
                      {visibleDiscardStack.map((card, i) => {
                        const isTop = i === visibleDiscardStack.length - 1;
                        const topFace = getCardFace(card, state.activeSide);
                        return (
                          <motion.div
                            key={card.id}
                            initial={
                              isTop && !settings.reducedMotion
                                ? { opacity: 0, scale: 1.18, y: -20, rotate: card.discardTilt - 8 }
                                : false
                            }
                            animate={{
                              opacity: 1,
                              scale: 1,
                              x: Math.max(-4, Math.min(4, card.discardOffsetX)),
                              y: Math.max(-3, Math.min(3, card.discardOffsetY)),
                              rotate: Math.max(-6, Math.min(6, card.discardTilt)),
                            }}
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 30,
                            }}
                            style={{ zIndex: i + 1 }}
                            className="absolute inset-0"
                          >
                            <UnoCardView
                              card={card}
                              side={state.activeSide}
                              size="md"
                              colorblindSymbols={settings.colorblindSymbols}
                              activeWildColor={
                                isTop && !isAllWild && topFace.color === 'black'
                                  ? state.activeColor
                                  : undefined
                              }
                              ariaLabel={
                                isTop
                                  ? isAllWild
                                    ? `Top discard: ${getCardLabel(card, state.activeSide)}. All Wild mode — any card can be played.`
                                    : `Top discard: ${getCardLabel(
                                        card,
                                        state.activeSide
                                      )}. Active color is ${COLOR_LABELS[state.activeColor]}.`
                                  : undefined
                              }
                            />
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  <div className="text-center leading-tight pt-0.5">
                    <div className="text-[11px] sm:text-xs font-semibold text-white inline-flex items-center gap-1 drop-shadow">
                      {isAllWild ? (
                        <span className="text-amber-300">All Wild</span>
                      ) : (
                        <>
                          {settings.colorblindSymbols && (
                            <ColorblindEmblem color={state.activeColor} size={11} />
                          )}
                          <span>{COLOR_LABELS[state.activeColor]}</span>
                        </>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-200/90 mt-0.5 max-w-[104px] truncate">
                      {topDiscard ? getCardLabel(topDiscard, state.activeSide) : 'Discard'}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>

          <div className="hidden md:flex shrink-0 items-center justify-end min-w-[155px] lg:min-w-[176px]">
            {seatLayout.right !== null && (
              <OpponentSeat
                player={state.players[seatLayout.right]}
                playerIndex={seatLayout.right}
                isCurrentTurn={state.currentPlayerIndex === seatLayout.right}
                isPartner={false}
                isFlipMode={isFlip}
                isFlexMode={isFlex}
                activeSide={state.activeSide}
                variant="side"
                canCatch={!isAllBotSpectator}
                colorblindSymbols={settings.colorblindSymbols}
                signal={activeSignals[seatLayout.right]}
                onCatch={onCatchUno}
              />
            )}
          </div>
        </div>

        {/* Action Banner */}
        <div className="shrink-0 flex items-center justify-center px-2">
          <p
            key={state.banner.id}
            className="text-xs sm:text-sm font-medium text-slate-100 bg-black/45 backdrop-blur-sm border border-white/12 px-4 py-1.5 rounded-xl text-center max-w-xl truncate"
          >
            {state.banner.text}
          </p>
        </div>
      </main>

      {/* Row 3: Viewer Avatar + Controls + 2v2 Quick-Chat + Non-Blocking Curved Fanned Hand Directly Over Felt */}
      <section
        aria-label={`${viewer.name}'s hand and controls`}
        className="shrink-0 z-20 pt-1 pb-3 sm:pb-4 px-3 sm:px-6"
      >
        {/* Lightweight Transparent Controls & Avatar Strip */}
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2 pb-1 relative">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayerAvatar
              avatarId={viewer.avatar}
              size="sm"
              active={isViewerTurn || isViewerDrawnDecision}
              teamBadge={viewer.team}
            />
            <div className="min-w-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {viewer.name}
                </span>
                <span className="font-mono-num text-xs text-slate-100 whitespace-nowrap">
                  {viewer.hand.length}c · {viewer.score} pts
                </span>
                {isFlex && (
                  <span
                    aria-label={
                      viewer.powerCardOn
                        ? 'Your Power Card is Green Checkmark (Flex ready)'
                        : 'Your Power Card is Red X (Flex off)'
                    }
                    className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
                      viewer.powerCardOn ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    <span aria-hidden="true" className="text-white/30">·</span>
                    {viewer.powerCardOn ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{viewer.powerCardOn ? 'Power ✓' : 'Power ✘'}</span>
                  </span>
                )}
              </div>
              <div
                className={`text-xs font-semibold truncate ${
                  isViewerTurn || isViewerDrawnDecision ? 'text-amber-300' : 'text-slate-200'
                }`}
              >
                {isViewerDrawnDecision
                  ? 'Play the drawn card or keep it'
                  : isViewerTurn && state.pendingDrawStack
                  ? viewerHasPlayable
                    ? `Stack a draw card or take +${state.pendingDrawStack.count}`
                    : `Must take +${state.pendingDrawStack.count} cards`
                  : isViewerTurn
                  ? viewerHasPlayable
                    ? 'Your turn — tap a highlighted card'
                    : 'No match — draw 1 card'
                  : `${currentPlayer.name}'s turn`}
              </div>
            </div>

            {/* Viewer's Own Sent Quick-Chat Bubble */}
            <AnimatePresence>
              {viewerSignal && (
                <motion.div
                  key={viewerSignal.id}
                  initial={{ opacity: 0, scale: 0.9, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -4 }}
                  className="px-2.5 py-1 rounded-xl bg-white text-slate-950 font-display font-bold text-xs shadow-lg border-2 border-amber-400 whitespace-nowrap"
                >
                  {viewerSignal.text}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {/* 2v2 Partner Quick-Chat Toggle */}
            {is2v2 && !isAllBotSpectator && (
              <button
                type="button"
                onClick={() => setChatOpen((o) => !o)}
                aria-expanded={chatOpen}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer min-h-[38px] whitespace-nowrap ${
                  chatOpen
                    ? 'bg-sky-400 text-slate-950 border-sky-300'
                    : 'bg-sky-950/65 hover:bg-sky-900/75 text-sky-100 border-sky-300/40'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Partner Call</span>
              </button>
            )}

            {isViewerDrawnDecision && state.drawnPlayableCard && (
              <>
                <button
                  type="button"
                  onClick={onPlayDrawnCard}
                  className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs sm:text-sm shadow-md transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
                >
                  Play {getCardLabel(state.drawnPlayableCard, state.activeSide)}
                </button>
                <button
                  type="button"
                  onClick={onKeepDrawnCard}
                  className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-black/45 hover:bg-black/60 text-white border border-white/20 font-semibold text-xs sm:text-sm transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
                >
                  Keep &amp; Pass
                </button>
              </>
            )}

            {isViewerTurn && (
              <button
                type="button"
                onClick={onDrawCard}
                className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-md transition-colors cursor-pointer min-h-[38px] whitespace-nowrap ${
                  state.pendingDrawStack
                    ? 'bg-red-600 hover:bg-red-500 text-white font-bold'
                    : !viewerHasPlayable
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold'
                    : 'bg-black/42 hover:bg-black/60 text-white border border-white/20'
                }`}
              >
                {state.pendingDrawStack
                  ? `Take +${state.pendingDrawStack.count}`
                  : 'Draw Card'}
              </button>
            )}

            {!isAllBotSpectator && viewer.hand.length > 1 && (
              <button
                type="button"
                onClick={onSortHand}
                title="Sort hand by color and value"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-black/42 hover:bg-black/60 text-slate-100 border border-white/20 text-xs sm:text-sm font-medium transition-colors cursor-pointer min-h-[38px] whitespace-nowrap"
              >
                <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sort</span>
              </button>
            )}

            {!isAllBotSpectator && (
              <button
                type="button"
                onClick={() => onCallUno(viewerIndex)}
                disabled={!canCallUno}
                className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl font-display font-black italic text-sm tracking-wide transition-all min-h-[38px] whitespace-nowrap ${
                  canCallUno
                    ? 'bg-[#E52B0F] hover:bg-[#F53B1E] text-[#FFD60A] shadow-[0_0_24px_rgba(229,43,15,0.7)] ring-2 ring-amber-300 cursor-pointer active:scale-95'
                    : viewer.calledUno && viewer.hand.length <= 2
                    ? 'bg-emerald-600/45 text-emerald-100 border border-emerald-400/50 cursor-default'
                    : 'bg-black/35 text-slate-400 border border-white/12 cursor-not-allowed'
                }`}
              >
                {viewer.calledUno && viewer.hand.length <= 2 ? 'UNO Called' : 'UNO!'}
              </button>
            )}
          </div>
        </div>

        {/* 2v2 Quick-Chat Bar (appears cleanly when toggled) */}
        <AnimatePresence>
          {is2v2 && chatOpen && !isAllBotSpectator && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="max-w-4xl mx-auto mb-2 p-2 rounded-xl bg-black/60 backdrop-blur-md border border-sky-300/30 flex flex-wrap items-center justify-center gap-1.5"
            >
              {PARTNER_QUICK_SIGNALS.map((sig) => (
                <button
                  key={sig.kind}
                  type="button"
                  onClick={() => {
                    onSendPartnerSignal(sig.kind);
                    setChatOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer min-h-[32px] whitespace-nowrap"
                >
                  {sig.accent && (
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${ACTIVE_COLOR_STYLES[sig.accent].dot}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{sig.label}</span>
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Curved Fanned Human Hand Directly Over Felt — Strict Natural Z-Order (NEVER blocks card behind!) */}
        <div ref={handContainerRef} className="w-full max-w-5xl mx-auto">
          {isAllBotSpectator ? (
            <div className="h-[110px] flex items-center justify-center text-sm text-slate-200 drop-shadow">
              All-Bot Spectator Mode — watching {currentPlayer.name} play
            </div>
          ) : (
            <div
              role="listbox"
              aria-label={`${viewer.name}'s cards`}
              className="relative w-full overflow-visible"
              style={{
                height: `${Math.round(baseCardH * fanScale + maxArchDrop + 40)}px`,
              }}
            >
              {viewer.hand.map((card, index) => {
                const isPlayable = playableIds.has(card.id);
                const isDrawnHighlight =
                  isViewerDrawnDecision && state.drawnPlayableCard?.id === card.id;
                const canActivate = isPlayable || isDrawnHighlight;
                const isFocused = index === focusedCardIndex;
                const isHovered = index === hoveredCardIdx;

                const t = handCount <= 1 ? 0 : (index / (handCount - 1)) * 2 - 1;
                const angle = t * (maxSpreadDeg / 2);
                const archDrop = t * t * maxArchDrop;
                const offsetX = (index - (handCount - 1) / 2) * cardStep * fanScale;

                // Subtle, clean vertical elevation for playable cards (and gentle hover lift)
                // WITHOUT changing z-index so neighboring cards' corners stay 100% visible!
                const baseLift = canActivate ? -14 : 0;
                const hoverExtra = isHovered && canActivate ? -8 : 0;
                const totalLift = baseLift + hoverExtra;

                const cardFace = getCardFace(card, state.activeSide);
                const isWildDrawBluffHint =
                  !isAllWild &&
                  !isFlex &&
                  isPlayable &&
                  !wildDrawIsCleanLegal &&
                  (cardFace.value === 'wild_draw_color' ||
                    (!settings.allowStacking &&
                      (cardFace.value === 'wild4' || cardFace.value === 'wild_draw2')));

                return (
                  <div
                    key={card.id}
                    onMouseEnter={() => setHoveredCardIdx(index)}
                    onMouseLeave={() => setHoveredCardIdx((prev) => (prev === index ? null : prev))}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: '6px',
                      // Strictly preserve natural fan stacking order so a playable card NEVER covers the card behind it
                      zIndex: index + 1,
                      transformOrigin: 'bottom center',
                      transform: `translateX(calc(-50% + ${offsetX}px)) translateY(${
                        archDrop + totalLift
                      }px) rotate(${angle}deg) scale(${fanScale})`,
                    }}
                    className="transition-transform duration-150 ease-out"
                  >
                    <UnoCardView
                      card={card}
                      side={state.activeSide}
                      size="md"
                      playable={canActivate}
                      dimmed={isViewerTurn && !canActivate}
                      selected={isFocused && canActivate}
                      colorblindSymbols={settings.colorblindSymbols}
                      onFocus={() => onFocusCardIndex(index)}
                      onClick={() => {
                        onFocusCardIndex(index);
                        if (isDrawnHighlight) {
                          onPlayDrawnCard();
                        } else if (isPlayable) {
                          onPlayCard(card);
                        }
                      }}
                      ariaLabel={`${getCardLabel(card, state.activeSide)}${
                        canActivate
                          ? isWildDrawBluffHint
                            ? ' — playable (bluff: you hold active color, opponent may challenge)'
                            : ' — playable'
                          : ' — not playable'
                      }`}
                      className={canActivate ? 'cursor-pointer' : 'cursor-not-allowed'}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
