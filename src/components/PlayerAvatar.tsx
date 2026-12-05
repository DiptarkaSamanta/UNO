import React from 'react';
import { AvatarId } from '../game/types';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  bg: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'ace', label: 'Captain', bg: 'from-sky-400 to-blue-600' },
  { id: 'nova', label: 'Nova', bg: 'from-teal-400 to-emerald-600' },
  { id: 'leo', label: 'Leo', bg: 'from-amber-400 to-orange-500' },
  { id: 'maya', label: 'Maya', bg: 'from-rose-400 to-pink-600' },
  { id: 'kai', label: 'Kai', bg: 'from-emerald-400 to-green-600' },
  { id: 'zara', label: 'Zara', bg: 'from-violet-400 to-purple-600' },
  { id: 'robo', label: 'Volt', bg: 'from-cyan-400 to-indigo-600' },
  { id: 'fox', label: 'Fox', bg: 'from-orange-400 to-red-600' },
];

function AvatarSvg({ id }: { id: AvatarId }) {
  switch (id) {
    case 'ace':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          {/* Shoulders */}
          <path d="M12 64c2-12 10-18 20-18s18 6 20 18z" fill="#1E293B" />
          <path d="M26 46l6 10 6-10z" fill="#F8FAFC" />
          <path d="M30 50l2 8 2-8z" fill="#E11D48" />
          {/* Neck & Head */}
          <rect x="27" y="38" width="10" height="10" rx="4" fill="#F1C29B" />
          <circle cx="32" cy="30" r="14" fill="#F7CEAC" />
          {/* Stylish swept silver hair */}
          <path d="M18 27c0-10 7-17 16-17 7 0 13 4 14 12-4-4-11-5-18-3-6 2-9 4-12 8z" fill="#E2E8F0" />
          {/* Beard */}
          <path d="M21 34c2 8 7 11 11 11s9-3 11-11c-2 3-6 5-11 5s-9-2-11-5z" fill="#CBD5E1" />
          {/* Aviator Sunglasses */}
          <rect x="20" y="25" width="11" height="7" rx="3" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.4" />
          <rect x="33" y="25" width="11" height="7" rx="3" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.4" />
          <line x1="31" y1="28" x2="33" y2="28" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M22 27l4 3" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M35 27l4 3" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          {/* Smile */}
          <path d="M28 37c2 1.8 6 1.8 8 0" fill="none" stroke="#7C2D12" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'nova':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 64c3-12 10-18 20-18s17 6 20 18z" fill="#6D28D9" />
          {/* Back hair */}
          <path d="M15 28c0-12 8-18 17-18s17 6 17 18v14c0 3-4 5-7 5H22c-3 0-7-2-7-5V28z" fill="#312E81" />
          <rect x="27" y="39" width="10" height="9" rx="4" fill="#E8B491" />
          <circle cx="32" cy="30" r="13.5" fill="#F5C6A5" />
          {/* Bangs */}
          <path d="M18 27c2-9 9-14 16-13 6 1 11 5 12 13-5-4-11-6-17-4-5 1-8 3-11 4z" fill="#4338CA" />
          {/* Eyes */}
          <circle cx="26.5" cy="30.5" r="2.2" fill="#1E1B4B" />
          <circle cx="37.5" cy="30.5" r="2.2" fill="#1E1B4B" />
          <circle cx="27.2" cy="29.8" r="0.7" fill="#FFFFFF" />
          <circle cx="38.2" cy="29.8" r="0.7" fill="#FFFFFF" />
          {/* Blush & Smile */}
          <circle cx="23" cy="34" r="2.2" fill="#FB7185" fillOpacity="0.4" />
          <circle cx="41" cy="34" r="2.2" fill="#FB7185" fillOpacity="0.4" />
          <path d="M27.5 36.5c2.2 2.4 6.8 2.4 9 0" fill="none" stroke="#9F1239" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'leo':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M11 64c3-13 11-18 21-18s18 5 21 18z" fill="#0F172A" />
          <path d="M24 47h16v17H24z" fill="#F59E0B" />
          <rect x="27" y="39" width="10" height="9" rx="4" fill="#D4956A" />
          <circle cx="32" cy="31" r="13.5" fill="#E5A87E" />
          {/* Headphones */}
          <path d="M16 30a16 16 0 0 1 32 0" fill="none" stroke="#1E293B" strokeWidth="3.5" />
          <rect x="14" y="27" width="5" height="10" rx="2.5" fill="#EF4444" />
          <rect x="45" y="27" width="5" height="10" rx="2.5" fill="#EF4444" />
          {/* Cap */}
          <path d="M18 24c2-8 7-12 14-12s12 4 14 12H18z" fill="#1D4ED8" />
          <path d="M16 24h32c1 0 2 1 1 2.5H15c-1-1.5 0-2.5 1-2.5z" fill="#1E40AF" />
          {/* Eyes & Grin */}
          <circle cx="26.5" cy="31.5" r="2.1" fill="#0F172A" />
          <circle cx="37.5" cy="31.5" r="2.1" fill="#0F172A" />
          <path d="M26.5 37c2.5 3 8.5 3 11 0z" fill="#FFFFFF" />
        </svg>
      );
    case 'maya':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 64c3-12 10-18 20-18s17 6 20 18z" fill="#0D9488" />
          {/* Curly puff hair */}
          <circle cx="20" cy="22" r="9" fill="#291A14" />
          <circle cx="44" cy="22" r="9" fill="#291A14" />
          <circle cx="32" cy="17" r="11" fill="#291A14" />
          <circle cx="17" cy="31" r="7" fill="#291A14" />
          <circle cx="47" cy="31" r="7" fill="#291A14" />
          <rect x="27" y="39" width="10" height="9" rx="4" fill="#9A5B3A" />
          <circle cx="32" cy="31" r="13" fill="#B56E49" />
          {/* Round glasses */}
          <circle cx="26" cy="31" r="4.8" fill="#FFFFFF" fillOpacity="0.18" stroke="#FDE047" strokeWidth="1.6" />
          <circle cx="38" cy="31" r="4.8" fill="#FFFFFF" fillOpacity="0.18" stroke="#FDE047" strokeWidth="1.6" />
          <line x1="30.8" y1="31" x2="33.2" y2="31" stroke="#FDE047" strokeWidth="1.6" />
          <circle cx="26" cy="31" r="1.8" fill="#1C1917" />
          <circle cx="38" cy="31" r="1.8" fill="#1C1917" />
          <path d="M27.5 37.5c2.2 2 6.8 2 9 0" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'kai':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 64c3-12 10-18 20-18s17 6 20 18z" fill="#14532D" />
          <rect x="27" y="39" width="10" height="9" rx="4" fill="#E3B18A" />
          <circle cx="32" cy="31" r="13.5" fill="#F2C39E" />
          {/* Spiky dark hair */}
          <path d="M17 26l4-11 6 5 5-8 5 8 7-5 3 11z" fill="#18181B" />
          {/* Red headband */}
          <rect x="18.5" y="21.5" width="27" height="4.2" rx="2" fill="#DC2626" />
          {/* Confident eyes & smirk */}
          <circle cx="26.5" cy="31.5" r="2.1" fill="#18181B" />
          <circle cx="37.5" cy="31.5" r="2.1" fill="#18181B" />
          <path d="M23 28.5l6 1" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M41 28.5l-6 1" stroke="#18181B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M28 37.5c3 1.4 6.5 0.5 8.5-1.2" fill="none" stroke="#7C2D12" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'zara':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 64c3-12 10-18 20-18s17 6 20 18z" fill="#BE185D" />
          {/* Sleek dark ponytail/crown */}
          <circle cx="32" cy="13" r="7" fill="#1C1917" />
          <rect x="27" y="39" width="10" height="9" rx="4" fill="#BA7A54" />
          <circle cx="32" cy="31" r="13.5" fill="#CE8D66" />
          <path d="M18.5 28c1-9 7-14 13.5-14s12.5 5 13.5 14c-4-5-9-7-13.5-7s-9.5 2-13.5 7z" fill="#1C1917" />
          {/* Gold hoop earrings */}
          <circle cx="18" cy="35" r="3" fill="none" stroke="#FACC15" strokeWidth="1.8" />
          <circle cx="46" cy="35" r="3" fill="none" stroke="#FACC15" strokeWidth="1.8" />
          {/* Eyes & Smile */}
          <circle cx="26.5" cy="31" r="2.1" fill="#1C1917" />
          <circle cx="37.5" cy="31" r="2.1" fill="#1C1917" />
          <path d="M27.5 37c2.2 2.2 6.8 2.2 9 0" fill="none" stroke="#881337" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'robo':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M14 64c2-11 9-16 18-16s16 5 18 16z" fill="#334155" />
          {/* Antenna */}
          <line x1="32" y1="10" x2="32" y2="17" stroke="#E2E8F0" strokeWidth="2.5" />
          <circle cx="32" cy="9" r="3" fill="#FACC15" />
          {/* Robot Head */}
          <rect x="16" y="17" width="32" height="28" rx="9" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
          {/* Visor */}
          <rect x="20" y="23" width="24" height="12" rx="5" fill="#0F172A" />
          {/* Glowing Cyan Eyes */}
          <circle cx="26.5" cy="29" r="3" fill="#38BDF8" />
          <circle cx="37.5" cy="29" r="3" fill="#38BDF8" />
          {/* Happy mouth LED */}
          <path d="M26 39.5h12" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'fox':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <path d="M13 64c3-11 10-16 19-16s16 5 19 16z" fill="#1E293B" />
          {/* Ears */}
          <polygon points="16,28 19,10 30,22" fill="#EA580C" />
          <polygon points="18,25 20,14 27,22" fill="#FEF3C7" />
          <polygon points="48,28 45,10 34,22" fill="#EA580C" />
          <polygon points="46,25 44,14 37,22" fill="#FEF3C7" />
          {/* Face */}
          <ellipse cx="32" cy="33" rx="16" ry="14" fill="#F97316" />
          {/* Cream cheeks */}
          <path d="M16 34c4-2 10 1 16 11-9 2-15-3-16-11z" fill="#FFFBEB" />
          <path d="M48 34c-4-2-10 1-16 11 9 2 15-3 16-11z" fill="#FFFBEB" />
          {/* Eyes & Nose */}
          <circle cx="26" cy="31" r="2.3" fill="#1C1917" />
          <circle cx="38" cy="31" r="2.3" fill="#1C1917" />
          <circle cx="26.7" cy="30.2" r="0.8" fill="#FFFFFF" />
          <circle cx="38.7" cy="30.2" r="0.8" fill="#FFFFFF" />
          <polygon points="29,37 35,37 32,40.5" fill="#1C1917" />
        </svg>
      );
  }
}

export const PlayerAvatar: React.FC<{
  avatarId: AvatarId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
  teamBadge?: 'A' | 'B';
  className?: string;
}> = ({ avatarId, size = 'md', active = false, teamBadge, className = '' }) => {
  const option = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];

  const sizeClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'md'
      ? 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl'
      : 'w-14 h-14 rounded-2xl';

  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`overflow-hidden bg-gradient-to-br ${option.bg} ${sizeClass} border-2 transition-all duration-200 ${
          active
            ? 'border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.65)] scale-105'
            : 'border-white/75 shadow-md'
        }`}
      >
        <AvatarSvg id={avatarId} />
      </div>
      {teamBadge && (
        <span
          className={`absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-md text-[9px] font-display font-black leading-none border border-white/80 shadow ${
            teamBadge === 'A'
              ? 'bg-sky-500 text-white'
              : 'bg-rose-500 text-white'
          }`}
        >
          T{teamBadge}
        </span>
      )}
    </div>
  );
};
