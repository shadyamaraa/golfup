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

export const space = { tileGap: 8, padX: 16, padY: 14, inset: 12 } as const;
export const radius = { button: 6, tag: 3, card: 16, chip: 10 } as const;
// A card's lift off the ground: soft, and the same on every card.
export const shadow = { card: '0px 3px 12px rgba(11, 31, 51, 0.07)', raised: '0px 8px 24px rgba(11, 31, 51, 0.16)' } as const;
export const touch = 44;
// A block of a screen as a card: inset from the screen's edges, round-cornered, lifted off the ground — the
// look the owner chose on 2026-12-20 for every screen. What is measured by the phone's width inside one is
// measured by the card's (`cardWidth`).
export const cardBox = { marginHorizontal: space.inset, borderRadius: radius.card, backgroundColor: color.tile, boxShadow: shadow.card, overflow: 'hidden' } as const;
export const cardWidth = (screen: number) => screen - 2 * space.inset;
