import React, { useEffect } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Crosshair,
  Eye,
  RotateCcw,
  ShieldAlert,
  Trophy,
  Zap,
} from 'lucide-react';
import { COLOR_LABELS, getColorsForSide, getCardValueLabel } from '../game/engine';
import {
  CardColor,
  CardValue,
  FlipSide,
  PlayerState,
  RoundSummary,
  TargetScore,
  WildDrawPendingChallenge,
} from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';
import { ColorblindEmblem, UnoCardView } from './UnoCardView';

const COLOR_BUTTON_STYLES: Record<
  CardColor,
  { bg: string; hover: string; shortcut: string; key: string }
> = {
  red: {
    bg: 'bg-[#D41F08] text-white',
    hover: 'hover:bg-[#E82E14]',
    shortcut: 'R',
    key: 'r',
  },
  yellow: {
    bg: 'bg-[#E5AD06] text-slate-950',
    hover: 'hover:bg-[#F5C518]',
    shortcut: 'Y',
    key: 'y',
  },
  green: {
    bg: 'bg-[#2A8A12] text-white',
    hover: 'hover:bg-[#35A619]',
    shortcut: 'G',
    key: 'g',
  },
  blue: {
    bg: 'bg-[#0B55C4] text-white',
    hover: 'hover:bg-[#176AE4]',
    shortcut: 'B',
    key: 'b',
  },
  pink: {
    bg: 'bg-[#DB2777] text-white',
    hover: 'hover:bg-[#EC4899]',
    shortcut: 'P',
    key: 'p',
  },
  teal: {
    bg: 'bg-[#0D9488] text-white',
    hover: 'hover:bg-[#14B8A6]',
    shortcut: 'T',
    key: 't',
  },
  orange: {
    bg: 'bg-[#EA580C] text-white',
    hover: 'hover:bg-[#F97316]',
    shortcut: 'O',
    key: 'o',
  },
  purple: {
    bg: 'bg-[#7E22CE] text-white',
    hover: 'hover:bg-[#9333EA]',
    shortcut: 'U',
    key: 'u',
  },
};

export const WildColorModal: React.FC<{
  playerName: string;
  activeSide: FlipSide;
  cardValue?: CardValue;
  isOpeningWild: boolean;
  isFlipWild?: boolean;
  colorblindSymbols: boolean;
  onSelectColor: (color: CardColor) => void;
  onCancel?: () => void;
}> = ({
  playerName,
  activeSide,
  cardValue,
  isOpeningWild,
  isFlipWild = false,
  colorblindSymbols,
  onSelectColor,
  onCancel,
}) => {
  const colors = getColorsForSide(activeSide);
  const canCancel = Boolean(onCancel) && !isOpeningWild && !isFlipWild;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && canCancel && onCancel) {
        e.preventDefault();
        onCancel();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === '1') onSelectColor(colors[0]);
      else if (key === '2') onSelectColor(colors[1]);
      else if (key === '3') onSelectColor(colors[2]);
      else if (key === '4') onSelectColor(colors[3]);
      else {
        const matched = colors.find((c) => COLOR_BUTTON_STYLES[c].key === key);
        if (matched) onSelectColor(matched);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelectColor, onCancel, canCancel, colors]);

  const subtitle = isOpeningWild
    ? `Opening Wild card — ${playerName}, pick the starting color.`
    : isFlipWild
    ? `Flipped onto a Wild — ${playerName}, pick the new ${
        activeSide === 'dark' ? 'Dark Side' : 'Light Side'
      } color.`
    : cardValue === 'wild_all_flip'
    ? `${playerName} played Wild All Flip — all Power Cards flip & choose the next color.`
    : cardValue === 'wild_all_draw'
    ? `${playerName} played Wild All Draw. Select the next active color.`
    : cardValue === 'wild_targeted_draw2'
    ? `${playerName} played Wild Target Draw Two. Select the next active color.`
    : cardValue === 'wild_draw_color'
    ? `${playerName} played Wild Draw Color. Next player draws until pulling your chosen color!`
    : cardValue === 'wild_draw2'
    ? `${playerName} played Wild Draw Two. Select the next color.`
    : cardValue === 'wild4'
    ? `${playerName} played Wild Draw Four. Select the next color.`
    : `${playerName} played Wild. Select the next color.`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wild-color-heading"
      onClick={canCancel ? onCancel : undefined}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/68 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md border rounded-2xl p-6 shadow-2xl space-y-5 ${
          activeSide === 'dark'
            ? 'bg-[#120D1F] border-purple-400/30'
            : 'bg-[#101C17] border-white/15'
        }`}
      >
        <div className="text-center space-y-1">
          <h2 id="wild-color-heading" className="font-display text-2xl font-bold text-white">
            Choose {activeSide === 'dark' ? 'Dark Side' : 'Active'} Color
          </h2>
          <p className="text-sm text-slate-300">{subtitle}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {colors.map((color) => {
            const style = COLOR_BUTTON_STYLES[color];
            return (
              <button
                key={color}
                type="button"
                onClick={() => onSelectColor(color)}
                className={`flex items-center justify-between px-4 py-4 rounded-xl font-display font-bold text-lg shadow-lg transition-transform duration-150 active:scale-[0.97] cursor-pointer min-h-[64px] ${style.bg} ${style.hover}`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {colorblindSymbols && <ColorblindEmblem color={color} size={18} />}
                  {COLOR_LABELS[color]}
                </span>
                <span className="font-mono-num text-xs opacity-75">[{style.shortcut}]</span>
              </button>
            );
          })}
        </div>

        {canCancel && onCancel && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-sm font-semibold text-slate-100 transition-colors cursor-pointer min-h-[42px]"
            >
              Cancel &amp; Return Card (Esc)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const Wild4ChallengeModal: React.FC<{
  challenge: WildDrawPendingChallenge;
  offenderName: string;
  victimName: string;
  colorblindSymbols: boolean;
  onDecision: (challengeBluff: boolean) => void;
}> = ({ challenge, offenderName, victimName, colorblindSymbols, onDecision }) => {
  const isDrawColor = challenge.cardValue === 'wild_draw_color';
  const isDraw2 = challenge.cardValue === 'wild_draw2';

  const cardTitle = isDrawColor
    ? 'Wild Draw Color Played'
    : isDraw2
    ? 'Wild Draw Two Played'
    : 'Wild Draw Four Played';

  const acceptLabel = isDrawColor
    ? `Draw Until ${COLOR_LABELS[challenge.chosenColor]}`
    : isDraw2
    ? 'Accept (+2 Cards)'
    : 'Accept (+4 Cards)';

  const acceptDesc = isDrawColor
    ? `Pull cards until ${COLOR_LABELS[challenge.chosenColor]}, then skip turn`
    : isDraw2
    ? 'Draw 2 cards and skip your turn'
    : 'Draw 4 cards and skip your turn';

  const challengeDesc = isDrawColor
    ? `Guilty: they draw until ${COLOR_LABELS[challenge.chosenColor]} · Legal: you draw +2 extra`
    : isDraw2
    ? 'Guilty: they draw 2 · Legal: you draw 4'
    : 'Guilty: they draw 4 · Legal: you draw 6';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wild4-challenge-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg bg-[#101C17] border border-white/15 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-400/15 text-amber-300 shrink-0">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 id="wild4-challenge-title" className="font-display text-2xl font-bold text-white">
              {cardTitle}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              <strong className="text-white">{offenderName}</strong> set the color to{' '}
              <strong className="text-white inline-flex items-center gap-1">
                {colorblindSymbols && (
                  <ColorblindEmblem color={challenge.chosenColor} size={13} />
                )}
                {COLOR_LABELS[challenge.chosenColor]}
              </strong>
              .
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-black/30 border border-white/10 text-sm text-slate-300 leading-relaxed">
          <strong className="text-white">{victimName}</strong>, a Wild Draw card is only legal if{' '}
          {offenderName} held no{' '}
          <strong className="text-white">{COLOR_LABELS[challenge.previousActiveColor]}</strong>{' '}
          cards. You may accept the penalty or challenge to inspect their hand.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => onDecision(false)}
            className="flex flex-col items-start px-4 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-left transition-colors cursor-pointer min-h-[60px]"
          >
            <span className="font-display font-bold text-base text-white">{acceptLabel}</span>
            <span className="text-xs text-slate-300 mt-0.5">{acceptDesc}</span>
          </button>

          <button
            type="button"
            onClick={() => onDecision(true)}
            className="flex flex-col items-start px-4 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-left transition-colors cursor-pointer min-h-[60px]"
          >
            <span className="font-display font-bold text-base">Challenge Bluff</span>
            <span className="text-xs text-slate-900/80 mt-0.5">{challengeDesc}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const TargetPlayerModal: React.FC<{
  playerName: string;
  cardValue: 'wild_targeted_draw2' | 'wild_forced_swap' | 'wild4';
  players: PlayerState[];
  currentPlayerIndex: number;
  onSelectTarget: (targetIndex: number) => void;
  onCancel?: () => void;
}> = ({
  playerName,
  cardValue,
  players,
  currentPlayerIndex,
  onSelectTarget,
  onCancel,
}) => {
  const isSwap = cardValue === 'wild_forced_swap';
  const isDraw4 = cardValue === 'wild4';
  const targets = players
    .map((player, index) => ({ player, index }))
    .filter((entry) => entry.index !== currentPlayerIndex);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCancel) {
        e.preventDefault();
        onCancel();
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= targets.length) {
        e.preventDefault();
        onSelectTarget(targets[num - 1].index);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSelectTarget, onCancel, targets]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="target-picker-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-[#0F1C17] border border-white/15 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              isSwap ? 'bg-emerald-500/20 text-emerald-300' : 'bg-pink-500/20 text-pink-300'
            }`}
          >
            {isSwap ? (
              <ArrowLeftRight className="w-6 h-6" aria-hidden="true" />
            ) : (
              <Crosshair className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 id="target-picker-heading" className="font-display text-xl sm:text-2xl font-bold text-white">
              {isSwap
                ? 'Wild Forced Swap'
                : isDraw4
                ? 'Flex Wild Draw Four'
                : 'Wild Targeted Draw Two'}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {isSwap
                ? `${playerName}, choose a player to trade entire hands with.`
                : isDraw4
                ? `${playerName}, pick any player to draw 4 cards.`
                : `${playerName}, pick any player to draw 2 cards.`}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {targets.map(({ player, index }, i) => (
            <button
              key={player.id}
              type="button"
              onClick={() => onSelectTarget(index)}
              className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-white/8 hover:bg-white/16 border border-white/12 hover:border-amber-300/70 transition-all cursor-pointer text-left min-h-[60px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar avatarId={player.avatar} size="sm" />
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-white truncate">
                    {player.name}
                  </div>
                  <div className="text-xs font-mono-num text-slate-300">
                    <span className={player.hand.length <= 2 ? 'text-amber-300 font-bold' : ''}>
                      {player.hand.length} {player.hand.length === 1 ? 'card' : 'cards'}
                    </span>
                    <span aria-hidden="true" className="mx-1.5 text-white/30">·</span>
                    <span>{player.score} pts</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-semibold text-amber-300">
                  {isSwap ? 'Swap' : isDraw4 ? '+4 Cards' : '+2 Cards'}
                </span>
                <span className="text-xs font-mono-num text-slate-400">({i + 1})</span>
              </div>
            </button>
          ))}
        </div>

        {onCancel && (
          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onCancel}
              className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-sm font-semibold text-slate-100 transition-colors cursor-pointer min-h-[42px]"
            >
              Cancel &amp; Return Card (Esc)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const FlexChoiceModal: React.FC<{
  playerName: string;
  cardValue: CardValue;
  onChoose: (useFlex: boolean) => void;
  onCancel: () => void;
}> = ({ playerName, cardValue, onChoose, onCancel }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === '1' || k === 's') {
        e.preventDefault();
        onChoose(false);
      } else if (k === '2' || k === 'f') {
        e.preventDefault();
        onChoose(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChoose, onCancel]);

  let standardDesc = 'Standard effect — keep your Green ✓ Power Card.';
  let flexDesc = 'Activate Flex effect — flip your Power Card to Red ✘.';

  if (cardValue === 'skip') {
    standardDesc = 'Next player loses their turn.';
    flexDesc = 'Skips ALL other players so your turn comes right back!';
  } else if (cardValue === 'reverse') {
    standardDesc = 'Reverses play direction.';
    flexDesc = 'Reverses direction AND skips the next player.';
  } else if (cardValue === 'draw2') {
    standardDesc = 'Next player draws 2 cards and loses their turn.';
    flexDesc = 'Every other player draws 1 card; next player plays normally.';
  } else if (cardValue === 'wild_all_draw') {
    standardDesc = 'Choose the active color (no extra draws).';
    flexDesc = 'Choose color & EVERY other player draws 2 cards!';
  } else if (cardValue === 'wild_targeted_draw2') {
    standardDesc = 'Next player draws 2 cards and choose the active color.';
    flexDesc = 'Pick ANY player to draw 2 cards and choose the active color.';
  } else if (cardValue === 'wild4') {
    standardDesc = 'Next player draws 4 cards and choose the active color.';
    flexDesc = 'Pick ANY player to draw 4 cards and choose the active color.';
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="flex-choice-heading"
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0F1C17] border border-white/15 rounded-2xl p-6 shadow-2xl space-y-5"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Power Card Active (Green ✓)</span>
          </div>
          <h2 id="flex-choice-heading" className="font-display text-2xl font-bold text-white">
            Play {getCardValueLabel(cardValue)}
          </h2>
          <p className="text-sm text-slate-300">
            {playerName}, keep your Power Card Green ✓ or flip it to Red ✘ to trigger the Flex side.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onChoose(false)}
            className="w-full flex items-start justify-between gap-3 p-4 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-left transition-colors cursor-pointer min-h-[68px]"
          >
            <div className="space-y-0.5">
              <div className="font-display font-bold text-base text-white">
                Standard Effect · Keep ✓
              </div>
              <div className="text-xs text-slate-300">{standardDesc}</div>
            </div>
            <span className="font-mono-num text-xs text-slate-400 shrink-0">[1]</span>
          </button>

          <button
            type="button"
            onClick={() => onChoose(true)}
            className="w-full flex items-start justify-between gap-3 p-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-left transition-colors cursor-pointer shadow-lg min-h-[68px]"
          >
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-display font-black text-base">
                <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
                Activate Flex · Flip to ✘
              </div>
              <div className="text-xs text-slate-900/85 font-medium">{flexDesc}</div>
            </div>
            <span className="font-mono-num text-xs font-bold text-slate-900/75 shrink-0">[2]</span>
          </button>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-sm font-semibold text-slate-100 transition-colors cursor-pointer min-h-[42px]"
          >
            Cancel &amp; Return Card (Esc)
          </button>
        </div>
      </div>
    </div>
  );
};


export const PassDeviceCurtain: React.FC<{
  nextPlayerName: string;
  onReveal: () => void;
}> = ({ nextPlayerName, onReveal }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onReveal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onReveal]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pass-device-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#07130E]/96 backdrop-blur-md"
    >
      <div className="w-full max-w-md text-center space-y-6">
        <p className="text-sm font-medium text-amber-300">Pass &amp; Play Privacy Shield</p>
        <div className="space-y-2">
          <h2 id="pass-device-title" className="font-display text-3xl sm:text-4xl font-black text-white">
            Pass to {nextPlayerName}
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            Hands are hidden between local human turns so nobody peeks.
          </p>
        </div>
        <button
          type="button"
          onClick={onReveal}
          autoFocus
          className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base shadow-xl transition-colors cursor-pointer min-h-[48px]"
        >
          <Eye className="w-5 h-5" aria-hidden="true" />
          Reveal {nextPlayerName}&apos;s Hand
        </button>
      </div>
    </div>
  );
};

export const RoundSummaryModal: React.FC<{
  summary: RoundSummary;
  isMatchOver: boolean;
  targetScore: TargetScore;
  colorblindSymbols: boolean;
  isOnlineRoom?: boolean;
  isOnlineHost?: boolean;
  onNextRound: () => void;
  onNewMatch: () => void;
  onBackToLobby: () => void;
}> = ({
  summary,
  isMatchOver,
  targetScore,
  colorblindSymbols,
  isOnlineRoom = false,
  isOnlineHost = true,
  onNextRound,
  onNewMatch,
  onBackToLobby,
}) => {
  const winner = summary.handBreakdowns[summary.winnerIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="round-summary-heading"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0F1C17] border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl bg-amber-400/15 text-amber-300 shrink-0">
              <Trophy className="w-7 h-7" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-amber-300">
                {isMatchOver
                  ? targetScore === 0
                    ? 'Single Round Complete'
                    : `Match Winner · Reached ${targetScore} Points`
                  : `Round ${summary.roundNumber} Complete`}
                {summary.endingSide === 'dark' ? ' · Dark Side Finish' : ''}
              </p>
              <h2
                id="round-summary-heading"
                className="font-display text-2xl sm:text-3xl font-black text-white mt-0.5"
              >
                {summary.winningTeam
                  ? `Team ${summary.winningTeam} Wins${isMatchOver ? ' the Match!' : ' the Round!'}`
                  : `${winner.playerName} Wins${isMatchOver ? ' the Match!' : ' the Round!'}`}
              </h2>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-xs text-slate-400">Round Points Earned</div>
            <div className="font-mono-num text-2xl font-bold text-amber-300">
              +{summary.pointsEarned} pts
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Remaining Hands &amp; Standings</span>
            {targetScore > 0 && <span className="font-mono-num">Target: {targetScore} pts</span>}
          </div>

          <div className="divide-y divide-white/10 border-y border-white/10">
            {summary.handBreakdowns.map((row) => {
              const isWinner = summary.winningTeam
                ? row.team === summary.winningTeam
                : row.playerIndex === summary.winnerIndex;
              return (
                <div key={row.playerIndex} className="py-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-display font-bold text-base text-white truncate">
                        {row.playerName}
                      </span>
                      {row.team && (
                        <span className="text-xs font-semibold text-amber-300">
                          Team {row.team}
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        {row.playerIndex === summary.winnerIndex
                          ? 'Out first · +0 remaining'
                          : isWinner
                          ? 'Winning partner'
                          : `${row.cardsRemaining.length} card${
                              row.cardsRemaining.length === 1 ? '' : 's'
                            } left · ${row.pointsContributed} pts`}
                      </span>
                    </div>
                    <div className="font-mono-num text-base font-bold text-white shrink-0">
                      {row.totalScore}{' '}
                      <span className="text-xs font-normal text-slate-400">pts</span>
                    </div>
                  </div>

                  {row.cardsRemaining.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {row.cardsRemaining.map((card) => (
                        <UnoCardView
                          key={card.id}
                          card={card}
                          side={summary.endingSide}
                          size="xs"
                          colorblindSymbols={colorblindSymbols}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onBackToLobby}
            className="px-4 py-2.5 text-sm font-semibold text-slate-200 hover:text-white bg-white/8 hover:bg-white/15 border border-white/15 rounded-xl transition-colors cursor-pointer min-h-[44px]"
          >
            {isOnlineRoom ? (isOnlineHost ? 'Room Lobby' : 'Leave Room') : 'Lobby Settings'}
          </button>

          {isOnlineRoom && !isOnlineHost ? (
            <span className="text-xs sm:text-sm font-medium text-slate-300">
              Waiting for room host to deal next hand...
            </span>
          ) : isMatchOver ? (
            <button
              type="button"
              onClick={onNewMatch}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Play Again
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextRound}
              className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors cursor-pointer min-h-[44px]"
            >
              Deal Round {summary.roundNumber + 1}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
