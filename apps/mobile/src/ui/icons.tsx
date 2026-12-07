// Stroke icons for the tab bar and buttons (react-native-svg), so no icon font
// has to load. 24 × 24, 2 px stroke, colour from the caller.
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

type P = { size?: number; color: ColorValue };
const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const });

export const HomeIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" stroke={color} strokeWidth={2} strokeLinejoin="round" /></Svg>
);
export const FlagIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M6 21V3l11 4-11 4" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /></Svg>
);
export const PlusIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={2.4} strokeLinecap="round" /></Svg>
);
export const ClubIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M4 21V9l8-5 8 5v12M9 21v-6h6v6" stroke={color} strokeWidth={2} strokeLinejoin="round" /></Svg>
);
export const UserIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={2} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" stroke={color} strokeWidth={2} strokeLinecap="round" /></Svg>
);
export const PeopleIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={9} cy={8} r={3.5} stroke={color} strokeWidth={2} /><Path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.2 2.2 3.8 5" stroke={color} strokeWidth={2} strokeLinecap="round" /></Svg>
);
export const CloseIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M6 6l12 12M18 6 6 18" stroke={color} strokeWidth={2.2} strokeLinecap="round" /></Svg>
);
