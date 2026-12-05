import { TableTheme } from './types';

export interface TableThemeOption {
  id: TableTheme;
  label: string;
  swatch: string;
  useFeltTexture: boolean;
  feltOpacity: string;
  baseBg: string;
  overlayGradient: string;
  lobbyGradient: string;
  isBrightTheme?: boolean;
}

export const TABLE_THEMES: TableThemeOption[] = [
  {
    id: 'emerald',
    label: 'Emerald Felt',
    swatch: '#166534',
    useFeltTexture: true,
    feltOpacity: 'opacity-92',
    baseBg: '#06140D',
    overlayGradient: 'from-[#0E4026]/50 via-[#092718]/58 to-[#05160E]/75',
    lobbyGradient: 'from-[#0D3A24]/92 via-[#0A2618]/94 to-[#06150E]/96',
  },
  {
    id: 'meadow',
    label: 'Sunlit Meadow',
    swatch: '#65A30D',
    useFeltTexture: false,
    feltOpacity: 'opacity-15',
    baseBg: '#1D4ED8',
    overlayGradient: 'from-[#0EA5E9]/88 via-[#3F8F29]/88 to-[#1B5E20]/94',
    lobbyGradient: 'from-[#0C4A6E]/92 via-[#1E4620]/94 to-[#102A18]/96',
    isBrightTheme: true,
  },
  {
    id: 'midnight',
    label: 'Midnight Blue',
    swatch: '#1E3A8A',
    useFeltTexture: true,
    feltOpacity: 'opacity-25 grayscale',
    baseBg: '#060D17',
    overlayGradient: 'from-[#102A4C]/86 via-[#0A1B33]/90 to-[#050C18]/94',
    lobbyGradient: 'from-[#10223A]/94 via-[#0B1728]/96 to-[#060D17]/98',
  },
  {
    id: 'mahogany',
    label: 'Mahogany Velvet',
    swatch: '#881337',
    useFeltTexture: true,
    feltOpacity: 'opacity-25 grayscale',
    baseBg: '#140607',
    overlayGradient: 'from-[#4C171E]/86 via-[#2E0E13]/90 to-[#160608]/94',
    lobbyGradient: 'from-[#3A1718]/94 via-[#260F10]/96 to-[#140708]/98',
  },
  {
    id: 'royal',
    label: 'Royal Amethyst',
    swatch: '#6B21A8',
    useFeltTexture: true,
    feltOpacity: 'opacity-22 grayscale',
    baseBg: '#11071E',
    overlayGradient: 'from-[#3B1866]/86 via-[#240E42]/90 to-[#100621]/95',
    lobbyGradient: 'from-[#2E1054]/94 via-[#1D0B38]/96 to-[#0F051F]/98',
  },
  {
    id: 'sunset',
    label: 'Terracotta Lounge',
    swatch: '#C2410C',
    useFeltTexture: true,
    feltOpacity: 'opacity-22 grayscale',
    baseBg: '#1A0C06',
    overlayGradient: 'from-[#7C2D12]/84 via-[#451A0B]/90 to-[#1F0B05]/94',
    lobbyGradient: 'from-[#5C220D]/94 via-[#381408]/96 to-[#1C0A04]/98',
  },
  {
    id: 'ocean',
    label: 'Coral Lagoon',
    swatch: '#0F766E',
    useFeltTexture: true,
    feltOpacity: 'opacity-25 grayscale',
    baseBg: '#051A1C',
    overlayGradient: 'from-[#0D5D63]/84 via-[#083B40]/90 to-[#041D21]/94',
    lobbyGradient: 'from-[#0B4B50]/94 via-[#073236]/96 to-[#04191C]/98',
  },
];

export function getTableTheme(id: TableTheme): TableThemeOption {
  return TABLE_THEMES.find((t) => t.id === id) ?? TABLE_THEMES[0];
}
