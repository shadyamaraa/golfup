// B · Tour, the brand direction chosen for V2 (design canvas, «Брэндийн
// чиглэлүүд»). Screens use these names, never a raw colour or size.

export const color = {
  navy: '#0C3051',      // header, tab bar, primary buttons, live score panels
  navyRaised: '#15406A',
  ink: '#0B1F33',       // body text
  muted: '#51606F',     // secondary text (passes 4.5:1 on white and on ground)
  onNavyMuted: '#C9D6E3',
  onNavyLine: '#5F7C9B', // an outlined button on navy: the hole arrows, the map's 2D and 3D
  ground: '#EDF0F4',    // screen background; tiles sit on it 8 px apart
  tile: '#FFFFFF',
  line: '#DCE2EA',
  field: '#C3CCD8',     // input and outline-button border
  cell: '#F3F5F8',
  red: '#C2253A',       // «ШУУД» tag, errors
  ask: '#FFF4E0',       // yellow tile: only what waits on the member
  askLine: '#EBD9B4',
  accent: '#DD8910',    // the line under the chosen section (Тоглолт / Тэмцээн)
  dash: '#8A99AB',      // an empty seat's dashed outline
  white: '#FFFFFF',
} as const;

export const font = {
  display: 'RobotoCondensed_700Bold',
  displaySemi: 'RobotoCondensed_600SemiBold',
  text: 'Inter_400Regular',
  textMedium: 'Inter_500Medium',
  textSemi: 'Inter_600SemiBold',
  textBold: 'Inter_700Bold',
} as const;

export const space = { tileGap: 8, padX: 16, padY: 14 } as const;
export const radius = { button: 6, tag: 3 } as const;
export const touch = 44;
