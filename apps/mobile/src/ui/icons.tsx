// Stroke icons for buttons and rows (react-native-svg), so no icon font has
// to load. 24 × 24, 2 px stroke, colour from the caller. The bottom bar's
// own drawings, in the bar and on the ball, are in tab-bar.tsx.
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: ColorValue };
const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const });

export const PlusIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={2.4} strokeLinecap="round" /></Svg>
);
export const ClubIcon = ({ size = 24, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M4 21V9l8-5 8 5v12M9 21v-6h6v6" stroke={color} strokeWidth={2} strokeLinejoin="round" /></Svg>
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
/** «⋯» on a row: what else can be done with it. Three dots, filled, as on the design canvas. */
export const MoreIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={5} cy={12} r={1.6} fill={color} /><Circle cx={12} cy={12} r={1.6} fill={color} /><Circle cx={19} cy={12} r={1.6} fill={color} /></Svg>
);
// Making a game (05): the date field's calendar, a chosen row's tick, the search field's glass.
export const CalendarIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Rect x={4} y={5} width={16} height={15} rx={2} {...line(color, 1.75)} /><Path d="M4 10h16M8 3v4M16 3v4" {...line(color, 1.75)} /></Svg>
);
export const CheckIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M5 12.5l4.5 4.5L19 7.5" {...line(color, 2.2)} /></Svg>
);
export const SearchIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={11} cy={11} r={6.5} {...line(color, 1.75)} /><Path d="M16 16l4 4" {...line(color, 1.75)} /></Svg>
);
export const FoodIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10" {...line(color, 1.75)} /><Path d="M17 3c-2 2-3 4-3 7h3v11" {...line(color, 1.75)} /></Svg>
);
// Score entry (09): the stepper's two signs, the hole map, ending the round, on to the next hole.
export const MinusIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M6 12h12" {...line(color, 2.25)} /></Svg>
);
export const AddIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 6v12M6 12h12" {...line(color, 2.25)} /></Svg>
);
export const MapIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4z" {...line(color, 1.75)} /><Path d="M9 4v13.5M15 6.5V20" {...line(color, 1.75)} /></Svg>
);
export const PennantIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M5 21V4" {...line(color)} /><Path d="M5 4h12l-2.5 4L17 12H5" {...line(color)} /></Svg>
);
export const ArrowRightIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M5 12h14M13 6l6 6-6 6" {...line(color)} /></Svg>
);
// A match's score entry (11), as on the design canvas: the key of a halved hole, the last hole taken away, a match
// stopped for a while and taken up again, and the mark of a hole a change is waiting on.
export const EvenIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M5 9h14M5 15h14" {...line(color, 2.5)} /></Svg>
);
export const UndoIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M4 9h10a5 5 0 0 1 0 10H9" {...line(color)} /><Path d="M8 5 4 9l4 4" {...line(color)} /></Svg>
);
export const PauseIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M9 6v12M15 6v12" {...line(color, 2.25)} /></Svg>
);
export const ResumeIcon = ({ size = 16, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M8 6v12l10-6z" {...line(color, 2.25)} /></Svg>
);
export const WaitIcon = ({ size = 12, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={12} cy={12} r={9} {...line(color, 2.5)} /><Path d="M12 7v5l3 2" {...line(color, 2.5)} /></Svg>
);
// The club hub (13) and Account (22): what each row is, a row that leaves the app, the way out.
export const CoachIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5z" {...line(color, 1.75)} /><Path d="M6.5 11.5V16c1.5 1.3 3.4 2 5.5 2s4-.7 5.5-2v-4.5" {...line(color, 1.75)} /><Path d="M21.5 9.5V15" {...line(color, 1.75)} /></Svg>
);
export const MembersIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Circle cx={9} cy={8} r={3.5} {...line(color, 1.75)} /><Path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" {...line(color, 1.75)} /><Path d="M16 4.7a3.5 3.5 0 0 1 0 6.6" {...line(color, 1.75)} /><Path d="M18.5 14.9c1.8.9 3 2.6 3 5.1" {...line(color, 1.75)} /></Svg>
);
export const ChartIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M3 20h18" {...line(color, 1.75)} /><Path d="M6 20v-8" {...line(color, 1.75)} /><Path d="M12 20V5" {...line(color, 1.75)} /><Path d="M18 20V9" {...line(color, 1.75)} /></Svg>
);
// The members' list (17): a member's bank account.
export const CardIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Rect x={3} y={6} width={18} height={13} rx={2} {...line(color, 1.75)} /><Path d="M3 10.5h18M7 15h4" {...line(color, 1.75)} /></Svg>
);
// «Заавар»: an open book.
export const GuideIcon = ({ size = 20, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 6.5C10.3 5.3 7.9 4.8 4 5v13c3.9-.2 6.3.3 8 1.5 1.7-1.2 4.1-1.7 8-1.5V5c-3.9-.2-6.3.3-8 1.5z" {...line(color, 1.75)} /><Path d="M12 6.5v13" {...line(color, 1.75)} /></Svg>
);
export const ExternalIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M14 5h5v5" {...line(color, 1.75)} /><Path d="M19 5l-8 8" {...line(color, 1.75)} /><Path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" {...line(color, 1.75)} /></Svg>
);
export const SignOutIcon = ({ size = 18, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M14 4h5v16h-5" {...line(color)} /><Path d="M4 12h10" {...line(color)} /><Path d="M10 8l4 4-4 4" {...line(color)} /></Svg>
);
// A tournament's results (08): the cup beside who won, as on the design canvas.
export const TrophyIcon = ({ size = 22, color }: P) => (
  <Svg {...base(size)} aria-hidden>
    <Path d="M8 4h8v5a4 4 0 0 1-8 0z" {...line(color, 1.75)} />
    <Path d="M8 6H5v1a3 3 0 0 0 3 3" {...line(color, 1.75)} />
    <Path d="M16 6h3v1a3 3 0 0 1-3 3" {...line(color, 1.75)} />
    <Path d="M12 13v4" {...line(color, 1.75)} />
    <Path d="M8 20h8" {...line(color, 1.75)} />
    <Path d="M9.5 20v-1.5a2.5 2.5 0 0 1 5 0V20" {...line(color, 1.75)} />
  </Svg>
);

// The sky over a game (04): the seven drawings V1 has for it (src/icons.js,
// wx-*), so a forecast looks the same in both apps. The names are the ones
// @ubgolf/core/weather gives a weather code.
export type SkyName = 'wx-sun' | 'wx-cloud-sun' | 'wx-cloud' | 'wx-fog' | 'wx-rain' | 'wx-snow' | 'wx-thunder';
const CLOUD = 'M6.3 10.9a4.8 4.8 0 0 1 9.4-1.4 3.7 3.7 0 0 1-.7 7.3H8.4a3.5 3.5 0 0 1-2.1-5.9z';
const SKY: Record<SkyName, { paths: string[]; sun?: [number, number, number]; flakes?: [number, number][] }> = {
  'wx-sun': { sun: [12, 12, 4.2], paths: ['M12 3.2v2M12 18.8v2M4.6 12h-2M21.4 12h-2M6.5 6.5 5 5M19 19l-1.5-1.5M17.5 6.5 19 5M5 19l1.5-1.5'] },
  'wx-cloud-sun': { sun: [8.2, 8.2, 3], paths: ['M8.2 3.5V2.3M3.5 8.2H2.3M4.9 4.9l-.9-.9M12.3 4.5l.9-.9', 'M8 15.4a4.4 4.4 0 0 1 8.6-1.3 3.4 3.4 0 0 1-.6 6.8H10A3.2 3.2 0 0 1 8 15.4z'] },
  'wx-cloud': { paths: ['M6.3 12.4a4.8 4.8 0 0 1 9.4-1.4 3.7 3.7 0 0 1-.7 7.3H8.4a3.5 3.5 0 0 1-2.1-5.9z'] },
  'wx-rain': { paths: [CLOUD, 'm8.7 20.7.8-1.9M12.3 20.7l.8-1.9M15.9 20.7l.8-1.9'] },
  'wx-snow': { paths: [CLOUD], flakes: [[9.2, 19.7], [12.7, 20.6], [16.2, 19.7]] },
  'wx-fog': { paths: ['M6.8 8.6a4.4 4.4 0 0 1 8.6-1.2 3.4 3.4 0 0 1 2.3 4.4', 'M4.5 14.5h15M6.5 17.8h11'] },
  'wx-thunder': { paths: ['M6.3 10.4a4.8 4.8 0 0 1 9.4-1.4 3.7 3.7 0 0 1-.7 7.3h-1.4', 'm12.6 12.3-2.3 4h2.5l-1.5 4'] },
};
export const SkyIcon = ({ name, size = 20, color }: P & { name: SkyName }) => {
  const sky = SKY[name] ?? SKY['wx-cloud'];
  return (
    <Svg {...base(size)} aria-hidden>
      {sky.sun && <Circle cx={sky.sun[0]} cy={sky.sun[1]} r={sky.sun[2]} {...line(color, 1.75)} />}
      {sky.paths.map(d => <Path key={d} d={d} {...line(color, 1.75)} />)}
      {sky.flakes?.map(([cx, cy]) => <Circle key={cx} cx={cx} cy={cy} r={0.65} fill={color} />)}
    </Svg>
  );
};
// The wind and the chance of rain beside a forecast, as on the design canvas.
export const WindIcon = ({ size = 14, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M3 9h11a3 3 0 1 0-3-3" {...line(color)} /><Path d="M3 14h15a3 3 0 1 1-3 3" {...line(color)} /></Svg>
);
export const DropIcon = ({ size = 14, color }: P) => (
  <Svg {...base(size)} aria-hidden><Path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" {...line(color)} /></Svg>
);
