import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

type RulesTab = 'classic' | 'flip' | 'all_wild' | 'flex';

interface RulesModalProps {
  open: boolean;
  defaultTab?: RulesTab;
  onClose: () => void;
}

const CLASSIC_DECK_ROWS = [
  { category: 'Number', name: '0', colors: 'Red, Yellow, Green, Blue', perColor: '1', total: '4', points: '0' },
  { category: 'Number', name: '1 to 9', colors: 'Red, Yellow, Green, Blue', perColor: '2 each', total: '72', points: 'Face value (1–9)' },
  { category: 'Action', name: 'Skip', colors: 'Red, Yellow, Green, Blue', perColor: '2', total: '8', points: '20' },
  { category: 'Action', name: 'Reverse', colors: 'Red, Yellow, Green, Blue', perColor: '2', total: '8', points: '20' },
  { category: 'Action', name: 'Draw Two (+2)', colors: 'Red, Yellow, Green, Blue', perColor: '2', total: '8', points: '20' },
  { category: 'Wild', name: 'Wild', colors: 'Black (Any color)', perColor: '—', total: '4', points: '50' },
  { category: 'Wild', name: 'Wild Draw Four (+4)', colors: 'Black (Any color)', perColor: '—', total: '4', points: '50' },
];

const FLIP_LIGHT_ROWS = [
  { category: 'Number', name: '1 to 9', colors: 'Red, Yellow, Green, Blue', total: '72', points: '1–9' },
  { category: 'Action', name: 'Draw One (+1)', colors: 'Red, Yellow, Green, Blue', total: '8', points: '10' },
  { category: 'Action', name: 'Skip', colors: 'Red, Yellow, Green, Blue', total: '8', points: '20' },
  { category: 'Action', name: 'Reverse', colors: 'Red, Yellow, Green, Blue', total: '8', points: '20' },
  { category: 'Action', name: 'Flip', colors: 'Red, Yellow, Green, Blue', total: '8', points: '20' },
  { category: 'Wild', name: 'Wild', colors: 'Black (Any Light color)', total: '4', points: '40' },
  { category: 'Wild', name: 'Wild Draw Two (+2)', colors: 'Black (Any Light color)', total: '4', points: '50' },
];

const FLIP_DARK_ROWS = [
  { category: 'Number', name: '1 to 9', colors: 'Pink, Teal, Orange, Purple', total: '72', points: '1–9' },
  { category: 'Action', name: 'Draw Five (+5)', colors: 'Pink, Teal, Orange, Purple', total: '8', points: '20' },
  { category: 'Action', name: 'Skip Everyone', colors: 'Pink, Teal, Orange, Purple', total: '8', points: '30' },
  { category: 'Action', name: 'Reverse', colors: 'Pink, Teal, Orange, Purple', total: '8', points: '20' },
  { category: 'Action', name: 'Flip', colors: 'Pink, Teal, Orange, Purple', total: '8', points: '20' },
  { category: 'Wild', name: 'Wild', colors: 'Black (Any Dark color)', total: '4', points: '40' },
  { category: 'Wild', name: 'Wild Draw Color', colors: 'Black (Any Dark color)', total: '4', points: '60' },
];

const ALL_WILD_ROWS = [
  { name: 'Wild', effect: 'No action; simply gets a card out of your hand.', total: '54', points: '20' },
  { name: 'Wild Skip', effect: 'Next player loses their turn.', total: '14', points: '50' },
  { name: 'Wild Reverse', effect: 'Flips turn direction (acts as Skip in 2-player).', total: '14', points: '50' },
  { name: 'Wild Draw Two (+2)', effect: 'Next player draws 2 cards and loses their turn.', total: '10', points: '50' },
  { name: 'Wild Skip Two (×2)', effect: 'Next two players lose their turns.', total: '6', points: '50' },
  { name: 'Wild Draw Four (+4)', effect: 'Next player draws 4 cards and loses their turn.', total: '6', points: '50' },
  { name: 'Wild Targeted Draw Two', effect: 'Pick any opponent to draw 2 cards; they keep their turn.', total: '4', points: '50' },
  { name: 'Wild Forced Swap', effect: 'Trade your entire hand with any other player.', total: '4', points: '50' },
];

const FLEX_DECK_ROWS = [
  { name: 'Number Cards (1–8)', standard: 'Match primary color or number (includes 24 Flex Dual-Color & 16 Power-Flip cards).', flex: 'Flex Numbers can match secondary color while keeping primary color active; Flip icons flip your Power Card.', total: '64', points: '1–8' },
  { name: 'Flex Skip', standard: 'Next player loses their turn.', flex: 'Skips ALL other players so your turn comes right back.', total: '8', points: '20' },
  { name: 'Flex Reverse', standard: 'Reverses play direction.', flex: 'Reverses direction AND skips the next player.', total: '8', points: '20' },
  { name: 'Flex Draw Two', standard: 'Next player draws 2 cards and loses turn.', flex: 'Every other player draws 1 card; next player plays normally.', total: '8', points: '20' },
  { name: 'Wild All Flip', standard: 'All players flip Power Cards (✓ ↔ ✘) & choose active color.', flex: 'Always flips everyone’s Power Card.', total: '4', points: '50' },
  { name: 'Flex Wild All Draw', standard: 'Choose the active color.', flex: 'Choose color & every other player draws 2 cards.', total: '4', points: '50' },
  { name: 'Flex Wild Target Draw Two', standard: 'Next player draws 2 cards & choose color.', flex: 'Pick ANY player to draw 2 cards & choose color.', total: '4', points: '50' },
  { name: 'Flex Wild Draw Four', standard: 'Next player draws 4 cards & choose color.', flex: 'Pick ANY player to draw 4 cards & choose color.', total: '4', points: '50' },
  { name: 'Power Cards (✓ / ✘)', standard: 'Dealt Green ✓ face-up to each player.', flex: 'Resets to Green ✓ automatically whenever all players are on Red ✘.', total: '8', points: '—' },
];

export const RulesModal: React.FC<RulesModalProps> = ({
  open,
  defaultTab = 'classic',
  onClose,
}) => {
  const [tab, setTab] = useState<RulesTab>(defaultTab);

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
    }
  }, [open, defaultTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="uno-rules-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#0F1B17] border border-white/15 rounded-2xl p-6 sm:p-8 text-slate-100 shadow-2xl space-y-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="space-y-3">
            <div>
              <h2 id="uno-rules-title" className="font-display text-2xl font-bold text-white">
                {tab === 'flex'
                  ? 'UNO Flex Rules & 112-Card Deck'
                  : tab === 'all_wild'
                  ? 'UNO All Wild Rules & 112-Card Deck'
                  : tab === 'flip'
                  ? 'UNO Flip Rules & 112-Card Double-Sided Deck'
                  : 'Official UNO Rules & 108-Card Deck'}
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                {tab === 'flex'
                  ? 'Standard matching enhanced with Green ✓ / Red ✘ Power Cards, dual-color numbers, and Flex effects.'
                  : tab === 'all_wild'
                  ? 'Every single card is wild — no colors or numbers to match, play any card on any turn.'
                  : tab === 'flip'
                  ? 'Every card has a Light Side (white border) and a harsher Dark Side (black border).'
                  : 'Standard Classic & 2v2 Teams gameplay and official scoring breakdown.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Ruleset tabs"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-black/40 border border-white/10 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'classic'}
                onClick={() => setTab('classic')}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'classic'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Classic &amp; 2v2 (108)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'flip'}
                onClick={() => setTab('flip')}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'flip'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                UNO Flip (112)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'all_wild'}
                onClick={() => setTab('all_wild')}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'all_wild'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                All Wild (112)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'flex'}
                onClick={() => setTab('flex')}
                className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'flex'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                UNO Flex (112)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules dialog"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {tab === 'classic' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/15 text-xs text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">Category</th>
                    <th className="py-2.5 pr-3 font-semibold">Card Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Colors</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Per Color</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 font-semibold text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {CLASSIC_DECK_ROWS.map((row) => (
                    <tr key={row.name} className="text-slate-200">
                      <td className="py-2.5 pr-3 text-slate-400">{row.category}</td>
                      <td className="py-2.5 pr-3 font-semibold text-white">{row.name}</td>
                      <td className="py-2.5 pr-3">{row.colors}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num">{row.perColor}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-white">
                        {row.total}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-amber-300">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/20 text-white font-semibold">
                    <td colSpan={4} className="py-3 pr-3">
                      Official Deck Total
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num text-amber-300">108</td>
                    <td className="py-3 text-right text-xs text-slate-400">Target: 500 pts</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 text-sm text-slate-300 leading-relaxed">
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">Turn &amp; Action Rules</h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>Each player starts with 7 cards. Match the discard pile by color, number, or symbol, or play a Wild.</li>
                  <li>
                    <strong className="text-white">Draw 1 Rule:</strong> If you cannot or choose not to play, draw 1 card. If that card is playable, you may play it immediately or keep it and pass.
                  </li>
                  <li>
                    <strong className="text-white">2-Player Reverse:</strong> In a 2-player game, Reverse acts as a Skip and gives you another turn immediately.
                  </li>
                  <li>
                    <strong className="text-white">Stacking (+2 &amp; +4):</strong> When enabled in Lobby, you can stack +2 or +4 onto a +2, and +4 onto another +4 to pass the growing penalty.
                  </li>
                  <li>
                    <strong className="text-white">2v2 Teams:</strong> Opposite seats partner together. You see your partner&apos;s face-up cards and send quick tactical signals.
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">
                  Wild +4 Challenge, UNO &amp; Controls
                </h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">Wild Draw Four:</strong> Legal only when holding no cards matching the active color. Next player may Challenge — if bluffed, offender draws 4; if legal, challenger draws 6.
                  </li>
                  <li>
                    <strong className="text-white">Calling UNO:</strong> Press <strong className="text-amber-300">UNO!</strong> before or right after playing down to 1 card, or opponents can Catch you for +2 cards.
                  </li>
                  <li>
                    <strong className="text-white">Scoring:</strong> Round winner scores the point total of all cards remaining in opponents&apos; hands. First to 500 wins.
                  </li>
                  <li>
                    <strong className="text-white">Keyboard:</strong> Left/Right browse hand, Enter plays, <span className="font-mono-num">D</span> draws, <span className="font-mono-num">U</span> calls UNO, <span className="font-mono-num">P</span> passes.
                  </li>
                </ul>
              </div>
            </div>
          </>
        )}

        {tab === 'flip' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl bg-white/5 border border-white/15 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-white">
                    Light Side (White Border)
                  </h3>
                  <span className="font-mono-num text-xs text-amber-300">112 Faces</span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-400">
                      <th className="py-1.5 pr-2 font-semibold">Card</th>
                      <th className="py-1.5 pr-2 font-semibold text-right">Count</th>
                      <th className="py-1.5 font-semibold text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 text-slate-200">
                    {FLIP_LIGHT_ROWS.map((row) => (
                      <tr key={row.name}>
                        <td className="py-1.5 pr-2">
                          <div className="font-semibold text-white">{row.name}</div>
                          <div className="text-[11px] text-slate-400">{row.colors}</div>
                        </td>
                        <td className="py-1.5 pr-2 text-right font-mono-num">{row.total}</td>
                        <td className="py-1.5 text-right font-mono-num text-amber-300">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-[#180F24]/85 border border-fuchsia-400/25 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-fuchsia-200">
                    Dark Side (Black Border)
                  </h3>
                  <span className="font-mono-num text-xs text-fuchsia-300">112 Faces</span>
                </div>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-slate-400">
                      <th className="py-1.5 pr-2 font-semibold">Card</th>
                      <th className="py-1.5 pr-2 font-semibold text-right">Count</th>
                      <th className="py-1.5 font-semibold text-right">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 text-slate-200">
                    {FLIP_DARK_ROWS.map((row) => (
                      <tr key={row.name}>
                        <td className="py-1.5 pr-2">
                          <div className="font-semibold text-white">{row.name}</div>
                          <div className="text-[11px] text-slate-400">{row.colors}</div>
                        </td>
                        <td className="py-1.5 pr-2 text-right font-mono-num">{row.total}</td>
                        <td className="py-1.5 text-right font-mono-num text-fuchsia-300">{row.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1 text-sm text-slate-300 leading-relaxed">
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">Flipping &amp; Visibility</h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">Starts on Light Side:</strong> Deal 7 cards. Your active side faces you while the opposite side of every card faces opponents and the draw pile.
                  </li>
                  <li>
                    <strong className="text-white">Playing Flip:</strong> Immediately flips every hand, the draw pile, and the discard pile to the opposite side (Light ↔ Dark).
                  </li>
                  <li>
                    <strong className="text-white">Skip Everyone (Dark):</strong> Skips all other players so you immediately take another turn.
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">
                  Harsh Dark Penalties &amp; Scoring
                </h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">Draw One &amp; Draw Five:</strong> Next player draws 1 (Light) or 5 (Dark) cards and loses their turn.
                  </li>
                  <li>
                    <strong className="text-white">Wild Draw Two &amp; Wild Draw Color:</strong> Only legal without the active color; challengeable! Wild Draw Color forces draws until pulling the chosen Dark color (+2 extra on failed challenge).
                  </li>
                  <li>
                    <strong className="text-white">Scoring:</strong> Tallied from the active side showing when someone goes out. First to 500 wins.
                  </li>
                </ul>
              </div>
            </div>
          </>
        )}

        {tab === 'all_wild' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/15 text-xs text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">Card Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Action Effect</th>
                    <th className="py-2.5 pr-3 font-semibold text-right">Count</th>
                    <th className="py-2.5 font-semibold text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {ALL_WILD_ROWS.map((row) => (
                    <tr key={row.name} className="text-slate-200">
                      <td className="py-2.5 pr-3 font-semibold text-white whitespace-nowrap">{row.name}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{row.effect}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-white">
                        {row.total}
                      </td>
                      <td className="py-2.5 text-right font-mono-num text-amber-300">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/20 text-white font-semibold">
                    <td colSpan={2} className="py-3 pr-3">
                      UNO All Wild Deck Total
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-num text-amber-300">112</td>
                    <td className="py-3 text-right text-xs text-slate-400">Target: 500 pts</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1 text-sm text-slate-300 leading-relaxed">
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">Setup &amp; Fast Turns</h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">No Color/Number Matching:</strong> Every card is wild, so you can play any card on any turn (or draw 1 card and optionally play it right away).
                  </li>
                  <li>
                    <strong className="text-white">Opening Card:</strong> Deal 7 cards each and flip 1 card to start the discard pile — ignore its action if it&apos;s an action card.
                  </li>
                  <li>
                    <strong className="text-white">Wild Skip Two:</strong> Skips the next two players in turn order!
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">
                  Targeting, Swaps &amp; Scoring
                </h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">Targeted Draw Two:</strong> Choose any opponent to draw 2 cards — they do not lose their turn.
                  </li>
                  <li>
                    <strong className="text-white">Forced Swap:</strong> Trade your entire hand with any chosen opponent. If you end up with 1 card, hit <strong className="text-amber-300">UNO!</strong> immediately!
                  </li>
                  <li>
                    <strong className="text-white">Scoring:</strong> 20 points per regular Wild and 50 points per Wild Action card left in opponents&apos; hands. First to 500 wins.
                  </li>
                </ul>
              </div>
            </div>
          </>
        )}

        {tab === 'flex' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/15 text-xs text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Card</th>
                    <th className="py-2 pr-3 font-semibold">Standard / Setup</th>
                    <th className="py-2 pr-3 font-semibold">Flex Effect (Power ✓ → ✘)</th>
                    <th className="py-2 pr-2 font-semibold text-right">Count</th>
                    <th className="py-2 font-semibold text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {FLEX_DECK_ROWS.map((row) => (
                    <tr key={row.name} className="text-slate-200">
                      <td className="py-2 pr-3 font-semibold text-white whitespace-nowrap">{row.name}</td>
                      <td className="py-2 pr-3 text-slate-300">{row.standard}</td>
                      <td className="py-2 pr-3 text-emerald-200/90">{row.flex}</td>
                      <td className="py-2 pr-2 text-right font-mono-num font-semibold text-white">
                        {row.total}
                      </td>
                      <td className="py-2 text-right font-mono-num text-amber-300">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/20 text-white font-semibold">
                    <td colSpan={3} className="py-2.5 pr-3">
                      UNO Flex Deck Total (104 Cards + 8 Power Cards)
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono-num text-amber-300">112</td>
                    <td className="py-2.5 text-right text-xs text-slate-400">Target: 500 pts</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-1 text-sm text-slate-300 leading-relaxed">
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">Power Cards &amp; Color Continuity</h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">Starting Deal:</strong> Everyone starts with 1 Power Card on its Green <span className="text-emerald-300 font-bold">✓</span> side and 7 cards. Opening discard flips until a number card appears.
                  </li>
                  <li>
                    <strong className="text-white">Using Flex:</strong> You can only activate a Flex color or Flex action while your Power Card is Green <span className="text-emerald-300 font-bold">✓</span>. Using Flex flips it to Red <span className="text-rose-300 font-bold">✘</span>.
                  </li>
                  <li>
                    <strong className="text-white">Color Continuity:</strong> Flex number cards show a primary center color and a secondary Flex color — after playing one via its Flex color, play resumes on its primary center color.
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-base font-bold text-white">Resetting Power Cards &amp; Scoring</h3>
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    <strong className="text-white">3 Ways to Flip Back to Green ✓:</strong> (1) Every player&apos;s Power Card is on Red ✘ (all reset together), (2) Someone plays <strong className="text-white">Wild All Flip</strong>, or (3) You play a number card with a <strong className="text-white">Flip symbol</strong>.
                  </li>
                  <li>
                    <strong className="text-white">UNO! Call:</strong> Call UNO when down to 1 card or risk a +2 penalty if caught before the next turn.
                  </li>
                  <li>
                    <strong className="text-white">Scoring:</strong> Numbers 1–8 = face value, Actions = 20 pts, Wilds = 50 pts. First to 500 wins.
                  </li>
                </ul>
              </div>
            </div>
          </>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer min-h-[42px]"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
};
