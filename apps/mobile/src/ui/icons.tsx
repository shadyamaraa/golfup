// Stroke icons for the tab bar and buttons (react-native-svg), so no icon font
// has to load. 24 × 24, 2 px stroke, colour from the caller.
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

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

// The Play screens' icons, drawn as on the design canvas.
const line = (color: ColorValue, w = 2) => ({ stroke: color, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

export const BackIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M15 6l-6 6 6 6" {...line(color)} /></Svg>
);
export const ChevronDownIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M6 9l6 6 6-6" {...line(color)} /></Svg>
);
export const ChevronUpIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M6 15l6-6 6 6" {...line(color)} /></Svg>
);
export const ChevronRightIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M9 6l6 6-6 6" {...line(color)} /></Svg>
);
export const ClockIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={12} cy={12} r={8} {...line(color, 1.75)} /><Path d="M12 8v4l3 2" {...line(color, 1.75)} /></Svg>
);
export const ArchiveIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Rect x={4} y={5} width={16} height={4} rx={1} {...line(color, 1.75)} /><Path d="M6 9v10h12V9M10 13h4" {...line(color, 1.75)} /></Svg>
);
export const LockIcon = ({ size = 13, color }: P) => (
  <Svg {...base(size)} aria-hidden><Rect x={5} y={11} width={14} height={9} rx={2} {...line(color)} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" {...line(color)} /></Svg>
);
export const ShareIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 15V4" {...line(color)} /><Path d="M8 8l4-4 4 4" {...line(color)} /><Path d="M5 12v7h14v-7" {...line(color)} /></Svg>
);
export const EditIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M4 20h4l10-10-4-4L4 16v4z" {...line(color)} /><Path d="M13 7l4 4" {...line(color)} /></Svg>
);
export const StarIcon = ({ size = 20, color, filled = false }: P & { filled?: boolean }) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z" {...line(color, 1.75)} fill={filled ? color : 'none'} /></Svg>
);
export const FoodIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10" {...line(color, 1.75)} /><Path d="M17 3c-2 2-3 4-3 7h3v11" {...line(color, 1.75)} /></Svg>
);
