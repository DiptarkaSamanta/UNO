import React from 'react';
import { getCardFace, getCardLabel } from '../game/engine';
import { CardColor, CardFace, FlipSide, UnoCard } from '../game/types';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

interface UnoCardViewProps {
  card?: UnoCard;
  side?: FlipSide;
  faceDown?: boolean;
  size?: CardSize;
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  colorblindSymbols?: boolean;
  activeWildColor?: CardColor;
  onClick?: () => void;
  onFocus?: () => void;
  className?: string;
  style?: React.CSSProperties;
  tabIndex?: number;
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<CardSize, string> = {
  xs: 'w-9 h-[54px] sm:w-10 sm:h-[60px] rounded-[6px] p-[2px]',
  sm: 'w-[68px] h-[100px] sm:w-[76px] sm:h-[112px] rounded-[10px] p-[3.5px]',
  md: 'w-[76px] h-[112px] sm:w-[88px] sm:h-[130px] lg:w-[96px] lg:h-[142px] rounded-[11px] p-[4px]',
  lg: 'w-[84px] h-[124px] sm:w-[100px] sm:h-[148px] lg:w-[112px] lg:h-[166px] rounded-[13px] p-[4.5px]',
};

const BG_GRADIENTS: Record<CardFace['color'], string> = {
  red: 'from-[#E52B0F] via-[#D41F08] to-[#A71402]',
  blue: 'from-[#186EE8] via-[#0B55C4] to-[#063A8D]',
  green: 'from-[#38A71C] via-[#2A8A12] to-[#1B6009]',
  yellow: 'from-[#F5C518] via-[#E5AD06] to-[#C48B00]',
  pink: 'from-[#F43F8C] via-[#DB2777] to-[#9D174D]',
  teal: 'from-[#14B8A6] via-[#0D9488] to-[#0B5C56]',
  orange: 'from-[#FB923C] via-[#EA580C] to-[#9A3412]',
  purple: 'from-[#A855F7] via-[#7E22CE] to-[#581C87]',
  black: 'from-[#282936] via-[#171821] to-[#0D0E14]',
};

const TEXT_HEX: Record<CardFace['color'], string> = {
  red: '#D41F08',
  blue: '#0B55C4',
  green: '#267E10',
  yellow: '#C98F00',
  pink: '#F472B6',
  teal: '#2DD4BF',
  orange: '#FB923C',
  purple: '#C084FC',
  black: '#171821',
};

export function ColorblindEmblem({
  color,
  size = 11,
  className = '',
}: {
  color: CardColor;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {color === 'red' && <circle cx="8" cy="8" r="6" />}
      {color === 'blue' && <polygon points="8,1 15,8 8,15 1,8" />}
      {color === 'green' && <polygon points="8,2 15,14 1,14" />}
      {color === 'yellow' && (
        <polygon points="8,1 10.1,5.6 15,6.2 11.4,9.6 12.3,14.5 8,12 3.7,14.5 4.6,9.6 1,6.2 5.9,5.6" />
      )}
      {color === 'pink' && (
        <path d="M8 14s-6-3.8-6-7.6A3.4 3.4 0 0 1 8 4.2a3.4 3.4 0 0 1 6 2.2C14 10.2 8 14 8 14z" />
      )}
      {color === 'teal' && <polygon points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5" />}
      {color === 'orange' && <rect x="2.5" y="2.5" width="11" height="11" rx="2" />}
      {color === 'purple' && <path d="M6 1h4v5h5v4h-5v5H6v-5H1V6h5V1z" />}
    </svg>
  );
}

function CornerIndex({
  face,
  cardId,
  side,
  size,
  colorblindSymbols,
}: {
  face: CardFace;
  cardId: string;
  side: FlipSide;
  size: CardSize;
  colorblindSymbols: boolean;
}) {
  const fontClass =
    size === 'xs'
      ? 'text-[10px]'
      : size === 'sm'
      ? 'text-[14px]'
      : size === 'md'
      ? 'text-[18px] sm:text-[21px]'
      : 'text-[20px] sm:text-[23px]';

  const emblemSize = size === 'xs' ? 7 : size === 'sm' ? 9 : 11;
  const needsUnderline = face.value === '6' || face.value === '9';
  const isDark = side === 'dark';

  const quadColors = isDark
    ? ['#F43F8C', '#14B8A6', '#FB923C', '#A855F7']
    : ['#E52B0F', '#186EE8', '#F5C518', '#329C17'];

  const renderGlyph = () => {
    switch (face.value) {
      case 'skip':
      case 'wild_skip':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-[18px] h-[18px] sm:w-5 sm:h-5'
            }
            fill="none"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="8.5" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        );
      case 'wild_skip2':
        return (
          <span className="inline-flex items-center gap-0.5 tracking-tighter">
            <svg
              viewBox="0 0 24 24"
              className={
                size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="3.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="8.5" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            <span className={size === 'xs' ? 'text-[8px]' : 'text-[11px] sm:text-[13px]'}>×2</span>
          </span>
        );
      case 'skip_all':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]'
            }
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" />
            <circle cx="12" cy="12" r="5.5" />
            <line x1="5" y1="5" x2="19" y2="19" />
          </svg>
        );
      case 'reverse':
      case 'wild_reverse':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[22px] sm:h-[22px]'
            }
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M16.5 3.5L21 8l-4.5 4.5V9.8H9.5c-1.4 0-2.5 1.1-2.5 2.5v.7H4.2v-.7c0-2.9 2.4-5.3 5.3-5.3h7V3.5z" />
            <path d="M7.5 20.5L3 16l4.5-4.5v2.7h7c1.4 0 2.5-1.1 2.5-2.5v-.7h2.8v.7c0 2.9-2.4 5.3-5.3 5.3h-7v3.5z" />
          </svg>
        );
      case 'flip':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]'
            }
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 9l4-4 4 4" />
            <path d="M8 5v10a4 4 0 0 0 4 4" />
            <path d="M20 15l-4 4-4-4" />
            <path d="M16 19V9a4 4 0 0 0-4-4" />
          </svg>
        );
      case 'wild_targeted_draw2':
        return (
          <span className="inline-flex items-center gap-0.5 tracking-tighter">
            <svg
              viewBox="0 0 24 24"
              className={
                size === 'xs' ? 'w-2.5 h-2.5' : size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="7" />
              <line x1="12" y1="2" x2="12" y2="6" />
              <line x1="12" y1="18" x2="12" y2="22" />
              <line x1="2" y1="12" x2="6" y2="12" />
              <line x1="18" y1="12" x2="22" y2="12" />
            </svg>
            <span className={size === 'xs' ? 'text-[8px]' : 'text-[11px] sm:text-[13px]'}>+2</span>
          </span>
        );
      case 'wild_forced_swap':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]'
            }
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 16l-4-4 4-4" />
            <path d="M3 12h18" />
            <path d="M17 8l4 4-4 4" />
          </svg>
        );
      case 'draw1':
        return <span className="tracking-tighter">+1</span>;
      case 'draw2':
      case 'wild_draw2':
        return <span className="tracking-tighter">+2</span>;
      case 'draw5':
        return <span className="tracking-tighter">+5</span>;
      case 'wild4':
        return <span className="tracking-tighter">+4</span>;
      case 'wild_draw_color':
        return <span className="tracking-tighter">+C</span>;
      case 'wild_all_flip':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]'
            }
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 9l4-4 4 4" />
            <path d="M8 5v10a4 4 0 0 0 4 4" />
            <path d="M20 15l-4 4-4-4" />
            <path d="M16 19V9a4 4 0 0 0-4-4" />
          </svg>
        );
      case 'wild_all_draw':
        return <span className="tracking-tighter">+2A</span>;
      case 'wild':
        return (
          <svg
            viewBox="0 0 24 24"
            className={
              size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-4 h-4' : 'w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]'
            }
            aria-hidden="true"
          >
            <g transform="rotate(-24 12 12)">
              <clipPath id={`corner-wild-${cardId}-${side}`}>
                <ellipse cx="12" cy="12" rx="8.5" ry="10.5" />
              </clipPath>
              <g clipPath={`url(#corner-wild-${cardId}-${side})`}>
                <rect x="0" y="0" width="12" height="12" fill={quadColors[0]} />
                <rect x="12" y="0" width="12" height="12" fill={quadColors[1]} />
                <rect x="0" y="12" width="12" height="12" fill={quadColors[2]} />
                <rect x="12" y="12" width="12" height="12" fill={quadColors[3]} />
              </g>
              <ellipse
                cx="12"
                cy="12"
                rx="8.5"
                ry="10.5"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </g>
          </svg>
        );
      default:
        return (
          <span className={needsUnderline ? 'underline decoration-2 underline-offset-2' : ''}>
            {face.value}
          </span>
        );
    }
  };

  return (
    <div
      className={`flex flex-col items-center leading-none font-display font-black italic text-white select-none ${fontClass}`}
      style={{
        textShadow:
          '0 1.5px 0 rgba(0,0,0,0.85), -1px -1px 0 rgba(0,0,0,0.65), 1px -1px 0 rgba(0,0,0,0.65), -1px 1px 0 rgba(0,0,0,0.65), 1px 2px 3px rgba(0,0,0,0.55)',
        filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.55))',
      }}
    >
      {renderGlyph()}
      {colorblindSymbols && face.color !== 'black' && size !== 'xs' && (
        <ColorblindEmblem
          color={face.color}
          size={emblemSize}
          className="mt-0.5 text-white drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.8)]"
        />
      )}
    </div>
  );
}

function CenterEmblem({
  face,
  cardId,
  side,
  size,
  activeWildColor,
}: {
  face: CardFace;
  cardId: string;
  side: FlipSide;
  size: CardSize;
  activeWildColor?: CardColor;
}) {
  const numClass =
    size === 'xs'
      ? 'text-[20px]'
      : size === 'sm'
      ? 'text-[34px] sm:text-[38px]'
      : size === 'md'
      ? 'text-[42px] sm:text-[50px]'
      : 'text-[52px] sm:text-[62px]';

  const iconSize =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
      ? 'w-8 h-8 sm:w-9 sm:h-9'
      : size === 'md'
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : 'w-13 h-13 sm:w-14 sm:h-14';

  const isDark = side === 'dark';
  const colorHex = TEXT_HEX[face.color];
  const cardStroke = isDark ? '#0B0C12' : '#FFFFFF';
  const quadColors = isDark
    ? ['#F43F8C', '#14B8A6', '#FB923C', '#A855F7']
    : ['#E52B0F', '#186EE8', '#F5C518', '#329C17'];

  if (face.value === 'skip') {
    return (
      <svg
        viewBox="0 0 48 48"
        className={`${iconSize} drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]`}
        fill="none"
        stroke={colorHex}
        strokeWidth="6.5"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="24" cy="24" r="16" />
        <line x1="12.5" y1="12.5" x2="35.5" y2="35.5" />
      </svg>
    );
  }

  if (face.value === 'skip_all') {
    return (
      <svg
        viewBox="0 0 48 48"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]`}
        fill="none"
        stroke={colorHex}
        strokeWidth="4.2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="24" cy="24" r="18" />
        <circle cx="24" cy="24" r="10.5" />
        <line x1="11" y1="11" x2="37" y2="37" strokeWidth="5" />
      </svg>
    );
  }

  if (face.value === 'reverse') {
    return (
      <svg
        viewBox="0 0 48 48"
        className={`${iconSize} drop-shadow-[0_2px_2px_rgba(0,0,0,0.28)]`}
        fill={colorHex}
        aria-hidden="true"
      >
        <path d="M31 7l10 9.5L31 26v-5.5H18.5c-2.8 0-5 2.2-5 5v1.5H8v-1.5C8 19.7 12.7 15 18.5 15H31V7z" />
        <path d="M17 41L7 31.5 17 22v5.5h12.5c2.8 0 5-2.2 5-5V21H40v1.5C40 28.3 35.3 33 29.5 33H17v8z" />
      </svg>
    );
  }

  if (face.value === 'flip') {
    return (
      <svg
        viewBox="0 0 52 52"
        className={`${iconSize} drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]`}
        fill="none"
        stroke={colorHex}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 20l9-10 9 10" />
        <path d="M18 11v20a8 8 0 0 0 8 8" />
        <path d="M43 32l-9 10-9-10" />
        <path d="M34 41V21a8 8 0 0 0-8-8" />
      </svg>
    );
  }

  if (face.value === 'draw1') {
    return (
      <svg
        viewBox="0 0 56 56"
        className={`${iconSize} drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]`}
        aria-hidden="true"
      >
        <rect
          x="16"
          y="10"
          width="24"
          height="34"
          rx="4.5"
          fill={colorHex}
          stroke={cardStroke}
          strokeWidth="3"
          transform="rotate(6 28 27)"
        />
      </svg>
    );
  }

  if (face.value === 'draw2') {
    return (
      <svg
        viewBox="0 0 56 56"
        className={`${iconSize} drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]`}
        aria-hidden="true"
      >
        <rect
          x="10"
          y="18"
          width="22"
          height="30"
          rx="4"
          fill={colorHex}
          stroke={cardStroke}
          strokeWidth="3"
          transform="rotate(-10 21 33)"
        />
        <rect
          x="24"
          y="8"
          width="22"
          height="30"
          rx="4"
          fill={colorHex}
          stroke={cardStroke}
          strokeWidth="3"
          transform="rotate(8 35 23)"
        />
      </svg>
    );
  }

  if (face.value === 'draw5') {
    return (
      <svg
        viewBox="0 0 68 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]`}
        aria-hidden="true"
      >
        {[-18, -9, 0, 9, 18].map((deg, idx) => (
          <rect
            key={idx}
            x={8 + idx * 9}
            y={18 - (idx % 2) * 5}
            width="16"
            height="24"
            rx="3"
            fill={colorHex}
            stroke="#0B0C12"
            strokeWidth="2.2"
            transform={`rotate(${deg} ${16 + idx * 9} 30)`}
          />
        ))}
      </svg>
    );
  }

  if (face.value === 'wild') {
    return (
      <svg
        viewBox="0 0 64 64"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]`}
        aria-hidden="true"
      >
        <g transform="rotate(-24 32 32)">
          <clipPath id={`wild-oval-${cardId}-${side}`}>
            <ellipse cx="32" cy="32" rx="22" ry="28" />
          </clipPath>
          <g clipPath={`url(#wild-oval-${cardId}-${side})`}>
            <rect x="0" y="0" width="32" height="32" fill={quadColors[0]} />
            <rect x="32" y="0" width="32" height="32" fill={quadColors[1]} />
            <rect x="0" y="32" width="32" height="32" fill={quadColors[2]} />
            <rect x="32" y="32" width="32" height="32" fill={quadColors[3]} />
          </g>
          <ellipse
            cx="32"
            cy="32"
            rx="22"
            ry="28"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.5"
          />
          {activeWildColor && (
            <circle
              cx="32"
              cy="32"
              r="9"
              fill={TEXT_HEX[activeWildColor]}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
          )}
        </g>
      </svg>
    );
  }

  if (face.value === 'wild_draw2') {
    return (
      <svg
        viewBox="0 0 60 56"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <rect
          x="10"
          y="16"
          width="21"
          height="29"
          rx="4"
          fill="#E52B0F"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          transform="rotate(-12 20 30)"
        />
        <rect
          x="27"
          y="9"
          width="21"
          height="29"
          rx="4"
          fill="#186EE8"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          transform="rotate(10 37 23)"
        />
      </svg>
    );
  }

  if (face.value === 'wild_draw_color') {
    return (
      <svg
        viewBox="0 0 68 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]`}
        aria-hidden="true"
      >
        <rect
          x="6"
          y="18"
          width="18"
          height="26"
          rx="3.5"
          fill="#F43F8C"
          stroke="#0B0C12"
          strokeWidth="2.4"
          transform="rotate(-14 15 31)"
        />
        <rect
          x="19"
          y="11"
          width="18"
          height="26"
          rx="3.5"
          fill="#14B8A6"
          stroke="#0B0C12"
          strokeWidth="2.4"
          transform="rotate(-5 28 24)"
        />
        <rect
          x="32"
          y="16"
          width="18"
          height="26"
          rx="3.5"
          fill="#FB923C"
          stroke="#0B0C12"
          strokeWidth="2.4"
          transform="rotate(5 41 29)"
        />
        <rect
          x="44"
          y="9"
          width="18"
          height="26"
          rx="3.5"
          fill="#A855F7"
          stroke="#0B0C12"
          strokeWidth="2.4"
          transform="rotate(14 53 22)"
        />
        {activeWildColor && (
          <circle
            cx="34"
            cy="31"
            r="8.5"
            fill={TEXT_HEX[activeWildColor]}
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        )}
      </svg>
    );
  }

  if (face.value === 'wild_skip') {
    return (
      <svg
        viewBox="0 0 60 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]`}
        aria-hidden="true"
      >
        <circle cx="30" cy="30" r="22" fill="#E52B0F" />
        <circle cx="30" cy="30" r="15" fill="none" stroke="#FFFFFF" strokeWidth="5.5" />
        <line
          x1="19"
          y1="19"
          x2="41"
          y2="41"
          stroke="#FFFFFF"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (face.value === 'wild_skip2') {
    return (
      <svg
        viewBox="0 0 64 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]`}
        aria-hidden="true"
      >
        <g transform="translate(-7, 6)">
          <circle cx="28" cy="26" r="16" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="28" cy="26" r="10" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          <line x1="21" y1="19" x2="35" y2="33" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        </g>
        <g transform="translate(10, -4)">
          <circle cx="32" cy="28" r="16" fill="#E52B0F" stroke="#FFFFFF" strokeWidth="2.5" />
          <circle cx="32" cy="28" r="10" fill="none" stroke="#FFFFFF" strokeWidth="4" />
          <line x1="25" y1="21" x2="39" y2="35" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (face.value === 'wild_reverse') {
    return (
      <svg
        viewBox="0 0 60 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]`}
        aria-hidden="true"
      >
        <circle cx="30" cy="30" r="22" fill="#186EE8" />
        <path
          d="M36 14l9 8.5L36 31v-4.8H24.5c-2.4 0-4.3 1.9-4.3 4.3v1.2h-4.8v-1.2c0-5 4.1-9.1 9.1-9.1H36V14z"
          fill="#FFFFFF"
        />
        <path
          d="M24 46l-9-8.5L24 29v4.8h11.5c2.4 0 4.3-1.9 4.3-4.3v-1.2h4.8v1.2c0 5-4.1 9.1-9.1 9.1H24V46z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (face.value === 'wild_targeted_draw2') {
    return (
      <svg
        viewBox="0 0 64 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <circle cx="32" cy="30" r="21" fill="#DB2777" />
        <circle cx="32" cy="30" r="14" fill="none" stroke="#FFFFFF" strokeWidth="3.2" />
        <line x1="32" y1="10" x2="32" y2="20" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="32" y1="40" x2="32" y2="50" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="12" y1="30" x2="22" y2="30" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="42" y1="30" x2="52" y2="30" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="32" cy="30" r="5" fill="#FACC15" />
      </svg>
    );
  }

  if (face.value === 'wild_forced_swap') {
    return (
      <svg
        viewBox="0 0 64 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <circle cx="32" cy="30" r="22" fill="#16A34A" />
        <rect x="13" y="18" width="13" height="20" rx="2.5" fill="#F5C518" stroke="#FFFFFF" strokeWidth="2" transform="rotate(-10 19 28)" />
        <rect x="38" y="22" width="13" height="20" rx="2.5" fill="#186EE8" stroke="#FFFFFF" strokeWidth="2" transform="rotate(10 44 32)" />
        <path d="M23 23h18m0 0l-4.5-4.5M41 23l-4.5 4.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M41 37H23m0 0l4.5-4.5M23 37l4.5 4.5" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
    );
  }

  if (face.value === 'wild4') {
    return (
      <svg
        viewBox="0 0 68 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <rect
          x="6"
          y="18"
          width="18"
          height="26"
          rx="3.5"
          fill="#E52B0F"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(-14 15 31)"
        />
        <rect
          x="19"
          y="11"
          width="18"
          height="26"
          rx="3.5"
          fill="#186EE8"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(-5 28 24)"
        />
        <rect
          x="32"
          y="16"
          width="18"
          height="26"
          rx="3.5"
          fill="#F5C518"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(5 41 29)"
        />
        <rect
          x="44"
          y="9"
          width="18"
          height="26"
          rx="3.5"
          fill="#329C17"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(14 53 22)"
        />
      </svg>
    );
  }

  if (face.value === 'wild_all_flip') {
    return (
      <svg
        viewBox="0 0 64 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <rect
          x="10"
          y="16"
          width="22"
          height="30"
          rx="4"
          fill="#16A34A"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(-12 21 31)"
        />
        <rect
          x="32"
          y="14"
          width="22"
          height="30"
          rx="4"
          fill="#DC2626"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          transform="rotate(12 43 29)"
        />
        <path
          d="M21 26l4-5 4 5M43 34l-4 5-4-5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25 22v10a6 6 0 0 0 6 6h2M39 38V28a6 6 0 0 0-6-6h-2"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (face.value === 'wild_all_draw') {
    return (
      <svg
        viewBox="0 0 68 60"
        className={`${iconSize} drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]`}
        aria-hidden="true"
      >
        <circle cx="34" cy="30" r="21" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2.4" />
        <rect x="15" y="15" width="13" height="19" rx="2.5" fill="#E52B0F" stroke="#FFFFFF" strokeWidth="1.8" transform="rotate(-16 21 24)" />
        <rect x="40" y="15" width="13" height="19" rx="2.5" fill="#186EE8" stroke="#FFFFFF" strokeWidth="1.8" transform="rotate(16 46 24)" />
        <rect x="27" y="25" width="14" height="20" rx="2.5" fill="#F5C518" stroke="#FFFFFF" strokeWidth="1.8" />
        <text
          x="34"
          y="35"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#0F172A"
          fontSize="11"
          fontWeight="900"
        >
          +2
        </text>
      </svg>
    );
  }

  const needsUnderline = face.value === '6' || face.value === '9';

  return (
    <span
      className={`font-display font-black italic leading-none select-none ${numClass}`}
      style={{
        color: colorHex,
        textShadow: isDark
          ? '0 2px 8px rgba(0,0,0,0.75)'
          : '0 2px 0 rgba(0,0,0,0.16), 1px 3px 6px rgba(0,0,0,0.22)',
      }}
    >
      <span className={needsUnderline ? 'underline decoration-[3px] underline-offset-4' : ''}>
        {face.value}
      </span>
    </span>
  );
}

export const UnoCardView: React.FC<UnoCardViewProps> = ({
  card,
  side = 'light',
  faceDown = false,
  size = 'md',
  playable = false,
  dimmed = false,
  selected = false,
  colorblindSymbols = false,
  activeWildColor,
  onClick,
  onFocus,
  className = '',
  style,
  tabIndex,
  ariaLabel,
}) => {
  const isInteractive = Boolean(onClick);
  const sizeClass = SIZE_CLASSES[size];
  const isDarkBorder = !faceDown && Boolean(card) && side === 'dark';
  const face = card ? getCardFace(card, side) : null;

  const cardInner =
    faceDown || !card || !face ? (
      <div className="relative w-full h-full rounded-[9%] bg-gradient-to-br from-[#232430] via-[#13141C] to-[#090A0E] overflow-hidden flex items-center justify-center">
        <div className="w-[82%] h-[68%] rounded-[50%] bg-gradient-to-br from-[#E82F12] to-[#A61402] -rotate-[26deg] shadow-[inset_0_2px_6px_rgba(255,255,255,0.25),0_2px_8px_rgba(0,0,0,0.6)] flex items-center justify-center border border-white/20">
          <span
            className={`font-display font-black italic tracking-tight text-[#FFD60A] select-none ${
              size === 'xs'
                ? 'text-[11px]'
                : size === 'sm'
                ? 'text-[18px]'
                : size === 'md'
                ? 'text-[24px] sm:text-[28px]'
                : 'text-[30px] sm:text-[34px]'
            }`}
            style={{
              textShadow: '0 2px 0 #14151D, -1px -1px 0 #14151D, 2px 3px 4px rgba(0,0,0,0.65)',
            }}
          >
            UNO
          </span>
        </div>
        <div className="pointer-events-none absolute inset-0 uno-card-sheen" />
      </div>
    ) : (
      <div
        className={`relative w-full h-full rounded-[9%] bg-gradient-to-br ${BG_GRADIENTS[face.color]} overflow-hidden flex items-center justify-center`}
      >
        {/* UNO Flex: Secondary Flex Color Diagonal Corner Band (top-right & bottom-left) */}
        {card.flexColor && (
          <>
            <div
              aria-hidden="true"
              className={`absolute top-0 right-0 w-[44%] h-[34%] bg-gradient-to-bl ${BG_GRADIENTS[card.flexColor]} opacity-95`}
              style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
            />
            <div
              aria-hidden="true"
              className={`absolute bottom-0 left-0 w-[44%] h-[34%] bg-gradient-to-tr ${BG_GRADIENTS[card.flexColor]} opacity-95`}
              style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }}
            />
          </>
        )}

        {/* Inner tilted oval — white on Light Side, obsidian dark on Dark Side */}
        <div
          className={`relative w-[84%] h-[70%] rounded-[50%] -rotate-[26deg] flex items-center justify-center overflow-hidden ${
            isDarkBorder
              ? 'bg-[#12131D] shadow-[inset_0_2px_8px_rgba(0,0,0,0.65),0_2px_6px_rgba(0,0,0,0.45)] border border-white/15'
              : 'bg-[#FFFDF8] shadow-[inset_0_2px_5px_rgba(0,0,0,0.16),0_2px_6px_rgba(0,0,0,0.25)]'
          }`}
        >
          {card.flexColor && (
            <div
              aria-hidden="true"
              className="absolute bottom-0 inset-x-0 h-[18%] opacity-90"
              style={{ backgroundColor: TEXT_HEX[card.flexColor] }}
            />
          )}
          <div className="rotate-[26deg] flex items-center justify-center relative z-10">
            <CenterEmblem
              face={face}
              cardId={card.id}
              side={side}
              size={size}
              activeWildColor={activeWildColor}
            />
          </div>
        </div>

        {/* Top-Left Corner Index */}
        <div className="absolute top-[5%] left-[7%]">
          <CornerIndex
            face={face}
            cardId={card.id}
            side={side}
            size={size}
            colorblindSymbols={colorblindSymbols}
          />
        </div>

        {/* UNO Flex: Secondary Flex Color Badge / Power Flip Icon / Flex Tag (Top-Right) */}
        {card.flexColor && size !== 'xs' && (
          <div
            aria-hidden="true"
            className="absolute top-[6%] right-[7%] flex items-center gap-0.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
          >
            {colorblindSymbols ? (
              <ColorblindEmblem color={card.flexColor} size={size === 'sm' ? 9 : 11} />
            ) : (
              <span
                className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-[1.5px] border-white shadow"
                style={{ backgroundColor: TEXT_HEX[card.flexColor] }}
              />
            )}
          </div>
        )}

        {card.powerFlip && size !== 'xs' && (
          <div
            aria-hidden="true"
            title="Flips your Power Card"
            className="absolute top-[6%] right-[7%] flex items-center justify-center w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full bg-slate-950/85 border border-white/80 text-white shadow"
          >
            <svg viewBox="0 0 16 16" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6l2.5-2.5L8 6" />
              <path d="M5.5 3.5V10a2.5 2.5 0 0 0 2.5 2.5" />
              <path d="M13 10l-2.5 2.5L8 10" />
              <path d="M10.5 12.5V6A2.5 2.5 0 0 0 8 3.5" />
            </svg>
          </div>
        )}

        {card.flexAction && size !== 'xs' && (
          <div
            aria-hidden="true"
            className="absolute top-[5%] right-[6%] px-1 py-[1px] rounded bg-amber-400 text-slate-950 font-display font-black text-[7px] sm:text-[8px] leading-none tracking-tight shadow"
          >
            FLEX
          </div>
        )}

        {/* Bottom-Right Mirrored Corner Index */}
        {size !== 'xs' && (
          <div className="absolute bottom-[5%] right-[7%] rotate-180">
            <CornerIndex
              face={face}
              cardId={card.id}
              side={side}
              size={size}
              colorblindSymbols={colorblindSymbols}
            />
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 uno-card-sheen" />
      </div>
    );

  const outerFrame = isDarkBorder
    ? 'bg-[#0B0C12] border border-white/30'
    : 'bg-[#FCFCFA] border border-black/15';

  const elevationClasses = playable
    ? isDarkBorder
      ? 'shadow-[0_12px_24px_rgba(0,0,0,0.65),0_0_0_2.5px_rgba(250,204,21,0.92)] cursor-pointer'
      : 'shadow-[0_12px_24px_rgba(0,0,0,0.55),0_0_0_2.5px_rgba(255,255,255,0.92)] cursor-pointer'
    : 'shadow-[0_6px_14px_rgba(0,0,0,0.42)]';

  const stateClasses = selected
    ? 'ring-[3px] ring-amber-300 ring-offset-2 ring-offset-transparent'
    : '';

  const dimClasses = dimmed ? 'brightness-[0.58] saturate-[0.68]' : 'brightness-100';

  const computedAria =
    ariaLabel ||
    (faceDown || !card
      ? 'Face-down UNO card'
      : `${getCardLabel(card, side)}${playable ? ' — playable' : ''}`);

  if (isInteractive) {
    return (
      <button
        type="button"
        onClick={onClick}
        onFocus={onFocus}
        tabIndex={tabIndex}
        aria-label={computedAria}
        aria-pressed={selected}
        style={style}
        className={`relative block shrink-0 select-none transition-[transform,opacity,box-shadow,filter] duration-150 ease-out ${outerFrame} ${sizeClass} ${elevationClasses} ${stateClasses} ${dimClasses} ${className}`}
      >
        {cardInner}
      </button>
    );
  }

  return (
    <div
      aria-label={computedAria}
      style={style}
      className={`relative shrink-0 select-none ${outerFrame} ${sizeClass} ${elevationClasses} ${dimClasses} ${className}`}
    >
      {cardInner}
    </div>
  );
};
