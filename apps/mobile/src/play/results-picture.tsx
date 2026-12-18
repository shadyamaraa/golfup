// A tournament's results as a picture (08 · «Хуваалцах»): the picture itself,
// drawn with the app's own views so that the phone can make an image of it
// (src/play/results-picture-run). What stands on it, and how many lines it
// has room for, is worked out in src/play/results-picture-model.ts; this
// file draws that by the same measures (PICTURE), and nothing here can grow:
// every block has its height, every word its one line — two for the
// tournament's name — and what does not fit is cut short.
//
// A casual game's result is drawn by the same views (12 · «Хуваалцах»; what
// stands on it: src/play/game-picture-model.ts): its boards are a
// tournament's, and a game played as matches has a row a match.
//
// It is laid out in units of three pixels (pictureUnit), at its full size:
// 1080 by 1350 pixels on every phone, whatever the phone's own screen. The
// panel that shows it scales it down (src/play/use-picture.tsx). The words
// keep their size whatever size of letters the phone is set to: it is a
// picture, not a page to read in the app.
//
// The look is V1's own picture (src/results-image.js) in this app's colours
// and letters: navy all over, the accent for what is won and what is under
// par, white tiles under a mark, a sponsor and the QR code.
import { useMemo, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, StyleSheet, Text, View, type ColorValue, type StyleProp, type TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { qrCode, qrPath } from '@ubgolf/core/qr';
import { color, font } from '../theme/tokens';
import { TrophyIcon } from '../ui/icons';
import type { CupTeam } from './results-model';
import {
  PICTURE,
  type PictureBoard, type PictureBody, type PictureChampion, type PictureLine, type PictureMatch, type PictureSession, type PictureSide,
  type PictureStanding, type ResultsPicture,
} from './results-picture-model';
import { LONG_NAME, type Cell, type Sponsor } from './tournament-model';

// The light border a camera needs around the code is the white tile's, with two modules of the drawing's own.
const QR_QUIET = 2;

/** A word of the picture: one line, cut short past it, and the size it was drawn at whatever the phone's letters are set to. */
function P({ style, lines = 1, children }: { style: StyleProp<TextStyle>; lines?: number; children: ReactNode }) {
  return <Text style={style} numberOfLines={lines} allowFontScaling={false}>{children}</Text>;
}

// Under par is the accent's, as V1's picture has it; a dash for nothing yet is quiet.
const inkOf = (tone: Cell['tone']): ColorValue => (tone === 'under' ? color.accent : tone === 'none' ? color.onNavyMuted : color.white);
const letters = (text: string) => Array.from(text).length;

export function ResultsPictureView({ picture, unit, ref }: { picture: ResultsPicture; unit: number; ref?: Ref<ComponentRef<typeof View>> }) {
  const s = useMemo(() => styles(unit), [unit]);
  // A mark the phone could not draw is left out, and the name has the room.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = picture.logo && picture.logo !== failed ? picture.logo : null;
  const body = picture.body;
  return (
    // `collapsable`: the phone makes its image of this very view, so it has to be one.
    <View ref={ref} collapsable={false} style={s.picture}>
      <View style={s.head}>
        <View style={s.strip} />
        <View style={s.masthead}>
          <P style={s.brand}>{picture.brand.toUpperCase()}</P>
          <P style={s.bar}>{picture.bar.toUpperCase()}</P>
        </View>
        <View style={s.title}>
          {logo && (
            <View style={s.logoTile}>
              <Image source={{ uri: logo }} style={s.whole} resizeMode="contain" fadeDuration={0} accessible={false} onError={() => setFailed(logo)} />
            </View>
          )}
          <View style={s.titleWords}>
            <P style={[s.name, letters(picture.name) > LONG_NAME && s.nameLong]} lines={2}>{picture.name}</P>
            {picture.where ? <P style={s.where}>{picture.where}</P> : null}
            {picture.facts ? <P style={s.facts}>{picture.facts}</P> : null}
          </View>
        </View>
        <View style={s.headRule} />
      </View>

      <View style={s.body}>
        {body.kind === 'board' && <Boards body={body} final={picture.final} s={s} unit={unit} />}
        {body.kind === 'cup' && <Cup body={body} s={s} unit={unit} />}
        {body.kind === 'matches' && <Matches body={body} s={s} />}
        {body.kind === 'singles' && (
          <View>
            {body.champion && <ChampionPanel champion={body.champion} final={picture.final} s={s} unit={unit} />}
            {body.champion && (body.lines.length > 0 || body.more) ? <View style={s.gap} /> : null}
            {body.lines.map((line, i) => <StandingLine key={line.key} line={line} odd={i % 2 === 0} s={s} />)}
            {body.more ? <P style={s.more}>{body.more}</P> : null}
          </View>
        )}
      </View>

      {picture.sponsors.length > 0 && (
        <View style={s.sponsors}>
          <View style={s.sponsorsTitleBox}><P style={s.sponsorsTitle} lines={2}>{picture.sponsorsTitle.toUpperCase()}</P></View>
          {picture.sponsors.map(sponsor => <Plaque key={sponsor.key} sponsor={sponsor} s={s} />)}
        </View>
      )}

      <Foot picture={picture} s={s} unit={unit} />
    </View>
  );
}

// ---- A board ----

function Boards({ body, final, s, unit }: { body: Extract<PictureBody, { kind: 'board' }>; final: boolean; s: Styles; unit: number }) {
  if (body.boards.length > 1) {
    const columns = (
      <View style={s.columns}>
        {body.boards.map(board => <Board key={board.key} board={board} final={final} narrow s={s} unit={unit} />)}
      </View>
    );
    // A game of skins in more flights than two: the line under the boards counts the others.
    return body.rest ? <View>{columns}<P style={s.rest}>{body.rest}</P></View> : columns;
  }
  return <>{body.boards.map(board => <Board key={board.key} board={board} final={final} narrow={false} s={s} unit={unit} />)}</>;
}

function Board({ board, final, narrow, s, unit }: { board: PictureBoard; final: boolean; narrow: boolean; s: Styles; unit: number }) {
  const c = board.champion;
  return (
    <View style={narrow ? s.column : undefined}>
      {c && (narrow ? <ChampionNarrow champion={c} final={final} s={s} unit={unit} /> : <ChampionPanel champion={c} final={final} s={s} unit={unit} />)}
      {c && (board.lines.length > 0 || board.more) ? <View style={s.gap} /> : null}
      {board.lines.map((line, i) => <BoardLine key={line.key} line={line} odd={i % 2 === 0} narrow={narrow} s={s} />)}
      {board.more ? <P style={narrow ? s.moreNarrow : s.more}>{board.more}</P> : null}
    </View>
  );
}

/**
 * Who won a board or leads it, with the picture's width to themselves: the
 * cup and what the panel is of; the name — two who are level one under the
 * other, more than two counted; a team's members; the rounds; and at the
 * panel's end the total with the strokes under it.
 */
function ChampionPanel({ champion: c, final, s, unit }: { champion: PictureChampion; final: boolean; s: Styles; unit: number }) {
  // Two who are level are set alike: both smaller where either is long.
  const long = c.names.some(name => letters(name) > PICTURE.longName);
  return (
    <View style={[s.champion, final && s.won]}>
      <View style={s.championWords}>
        <View style={s.captionLine}>
          <TrophyIcon size={11 * unit} color={color.accent} />
          <P style={s.caption}>{c.caption.toUpperCase()}</P>
        </View>
        {c.tied ? <P style={s.championName}>{c.tied}</P> : null}
        {c.names.map((name, i) => <P key={i} style={[s.championName, long && s.championNameLong]}>{name}</P>)}
        {c.members ? <P style={s.championSub}>{c.members}</P> : null}
        {c.rounds ? <P style={s.championSub}>{c.rounds}</P> : null}
      </View>
      <View style={s.championEnd}>
        <P style={[s.figure, { color: inkOf(c.total.tone) }]}>{c.total.text}</P>
        {c.under ? <P style={s.under}>{c.under}</P> : null}
      </View>
    </View>
  );
}

/**
 * The same in half the width, where two boards stand side by side: the name
 * has the panel's width, and the total stands under it. Under one name there
 * is one more line: a team's members, or else the rounds.
 */
function ChampionNarrow({ champion: c, final, s, unit }: { champion: PictureChampion; final: boolean; s: Styles; unit: number }) {
  const sub = c.members ?? c.rounds;
  const long = c.names.some(name => letters(name) > PICTURE.longNameNarrow);
  return (
    <View style={[s.championNarrow, final && s.won]}>
      <View style={s.captionLine}>
        <TrophyIcon size={10 * unit} color={color.accent} />
        <P style={s.captionNarrow}>{c.caption.toUpperCase()}</P>
      </View>
      <View style={s.namesNarrow}>
        {c.tied ? <P style={s.nameNarrow}>{c.tied}</P> : null}
        {c.names.map((name, i) => <P key={i} style={[s.nameNarrow, long && s.nameNarrowLong]}>{name}</P>)}
        {sub && c.names.length < 2 ? <P style={s.subNarrow}>{sub}</P> : null}
      </View>
      <View style={s.totalNarrow}>
        <P style={[s.figureNarrow, { color: inkOf(c.total.tone) }]}>{c.total.text}</P>
        {c.under ? <P style={s.underNarrow}>{c.under}</P> : null}
      </View>
    </View>
  );
}

function BoardLine({ line, odd, narrow, s }: { line: PictureLine; odd: boolean; narrow: boolean; s: Styles }) {
  return (
    <View style={[narrow ? s.lineNarrow : s.line, odd && s.odd]}>
      <P style={narrow ? s.posNarrow : s.pos}>{line.pos}</P>
      <P style={narrow ? s.whoNarrow : s.who}>{line.name}</P>
      <P style={[narrow ? s.totalCellNarrow : s.totalCell, { color: inkOf(line.total.tone) }]}>{line.total.text}</P>
      {line.strokes !== null && <P style={s.strokes}>{line.strokes}</P>}
    </View>
  );
}

// ---- A draw of singles ----

function StandingLine({ line, odd, s }: { line: PictureStanding; odd: boolean; s: Styles }) {
  return (
    <View style={[s.line, odd && s.odd]}>
      <P style={s.pos}>{line.pos}</P>
      <P style={s.who}>{line.name}</P>
      <P style={s.wlh}>{line.wlh}</P>
      <P style={[s.totalCell, { color: color.white }]}>{line.points}</P>
    </View>
  );
}

// ---- A cup ----

function Cup({ body, s, unit }: { body: Extract<PictureBody, { kind: 'cup' }>; s: Styles; unit: number }) {
  return (
    <View>
      <View style={[s.teams, { height: (PICTURE.teams + (body.names ? PICTURE.teamName : 0)) * unit }]}>
        <Team side={body.a} names={body.names} s={s} />
        <Team side={body.b} names={body.names} s={s} />
      </View>
      {body.note ? <View style={s.note}><P style={s.noteText}>{body.note}</P></View> : null}
      {body.sessions.length > 0 || body.more ? <View style={s.gap} /> : null}
      {body.sessions.map((session, i) => <SessionLine key={session.key} session={session} height={body.rowHeight * unit} odd={i % 2 === 0} s={s} />)}
      {body.more ? <P style={s.more}>{body.more}</P> : null}
    </View>
  );
}

/**
 * One of a cup's two teams: what it is — «Ялагч», «Тэргүүлж байна» — its mark
 * or its colour beside the name a scoreboard has room for, its whole name,
 * and its points. The side that took the cup is framed as a champion is; the
 * side behind is drawn quieter. Both panels keep the same lines, said or not,
 * so that the two names and the two figures stand level. A long short name
 * has the mark's height for its two lines.
 */
function Team({ side, names, s }: { side: CupTeam; names: boolean; s: Styles }) {
  const [failed, setFailed] = useState<string | null>(null);
  const logo = side.logo && side.logo !== failed ? side.logo : null;
  // A team that goes by a long name has two lines for it, in smaller letters.
  const long = letters(side.short) > PICTURE.longShort;
  return (
    <View style={[s.team, side.won && s.won]}>
      <P style={s.teamCaption}>{(side.caption ?? '').toUpperCase()}</P>
      <View style={s.teamMark}>
        {logo
          ? (
            <View style={s.teamLogoTile}>
              <Image source={{ uri: logo }} style={s.whole} resizeMode="contain" fadeDuration={0} accessible={false} onError={() => setFailed(logo)} />
            </View>
          )
          : <View style={[s.teamSquare, { backgroundColor: side.color }]} />}
        <P style={[s.teamShort, long && s.teamShortLong]} lines={long ? 2 : 1}>{side.short}</P>
      </View>
      {names ? <P style={s.teamName}>{side.name ?? ''}</P> : null}
      <P style={[s.teamPoints, side.won && { color: color.accent }, side.behind && s.behind]}>{side.points}</P>
    </View>
  );
}

function SessionLine({ session, height, odd, s }: { session: PictureSession; height: number; odd: boolean; s: Styles }) {
  return (
    <View style={[s.session, { height }, odd && s.odd]}>
      <P style={s.sessionTitle}>{session.title}</P>
      <P style={s.sessionPoints}>{`${session.a} – ${session.b}`}</P>
    </View>
  );
}

// ---- A casual game's matches ----

function Matches({ body, s }: { body: Extract<PictureBody, { kind: 'matches' }>; s: Styles }) {
  // Every tall match of the picture has its names in one size: the largest in which the longest of them has room.
  const most = Math.max(0, ...body.flights.flatMap(f => f.matches.flatMap(m => [...m.a.names, ...m.b.names].map(letters))));
  const name = !body.pairs && most <= PICTURE.sideLong ? s.nameSolo : most <= PICTURE.sideLonger ? s.nameTall : s.nameTallLong;
  return (
    <View>
      {body.flights.map((flight, i) => (
        <View key={flight.key} style={i > 0 ? s.flightNext : undefined}>
          {flight.label ? <P style={s.flight}>{flight.label.toUpperCase()}</P> : null}
          {flight.matches.map((match, j) => (body.tall
            ? <MatchTall key={match.key} match={match} first={j === 0} pairs={body.pairs} name={name} s={s} />
            : <MatchLine key={match.key} match={match} odd={j % 2 === 0} pairs={body.pairs} s={s} />))}
        </View>
      ))}
      {body.more ? <P style={s.matchMore}>{body.more}</P> : null}
    </View>
  );
}

/**
 * A match with room to itself: the side named first at the left, the other
 * at the right — a team's two players one under the other, its one ball
 * under them — and between them how the match stands, over how far it has
 * got. The side that won it, or is up in it, is in the accent; so are the
 * result and the frame once the match is over.
 */
function MatchTall({ match, first, pairs, name, s }: { match: PictureMatch; first: boolean; pairs: boolean; name: StyleProp<TextStyle>; s: Styles }) {
  return (
    <View style={[s.matchTall, pairs && s.matchTallPairs, !first && s.matchTallNext, match.decided && s.won]}>
      <Side side={match.a} end={false} name={name} ball={s.ballTall} s={s} />
      <View style={s.standTall}>
        <P style={[s.resultTall, match.decided && s.up]}>{match.result}</P>
        <P style={s.subTall}>{match.sub.toUpperCase()}</P>
      </View>
      <Side side={match.b} end name={name} ball={s.ballTall} s={s} />
    </View>
  );
}

/** The same close, where the matches are many: one under another, every other one shaded as a board's lines are. */
function MatchLine({ match, odd, pairs, s }: { match: PictureMatch; odd: boolean; pairs: boolean; s: Styles }) {
  const name = pairs ? s.namePair : s.nameLine;
  return (
    <View style={[s.match, pairs && s.matchPairs, odd && s.odd]}>
      <Side side={match.a} end={false} name={name} ball={s.ballLine} s={s} />
      <View style={s.stand}>
        <P style={[s.result, match.decided && s.up]}>{match.result}</P>
        <P style={s.sub}>{match.sub.toUpperCase()}</P>
      </View>
      <Side side={match.b} end name={name} ball={s.ballLine} s={s} />
    </View>
  );
}

/** A side of a match: its players, a name a line, and under them the team's ball where it plays one. */
function Side({ side, end, name, ball, s }: { side: PictureSide; end: boolean; name: StyleProp<TextStyle>; ball: StyleProp<TextStyle>; s: Styles }) {
  return (
    <View style={s.side}>
      {side.names.map((player, i) => <P key={i} style={[name, side.up && s.up, end && s.right]}>{player}</P>)}
      {side.ball ? <P style={[ball, end && s.right]}>{side.ball}</P> : null}
    </View>
  );
}

// ---- The sponsors, the foot ----

/** A sponsor on a white tile: its mark, or its name where it has none a phone can draw. */
function Plaque({ sponsor, s }: { sponsor: Sponsor; s: Styles }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={s.plaque}>
      {sponsor.logo && !failed
        ? <Image source={{ uri: sponsor.logo }} style={s.whole} resizeMode="contain" fadeDuration={0} accessible={false} onError={() => setFailed(true)} />
        : <P style={s.plaqueName} lines={2}>{sponsor.name}</P>}
    </View>
  );
}

/** The QR code of the results' page on the web, and beside it the site, what the code is for, and the hashtags. */
function Foot({ picture, s, unit }: { picture: ResultsPicture; s: Styles; unit: number }) {
  const code = useMemo(() => qrCode(picture.link), [picture.link]);
  const side = (PICTURE.foot - 14 - 4) * unit;
  return (
    <View style={s.foot}>
      <View style={s.footRule} />
      {code && (
        <View style={s.qrTile}>
          <Svg width={side} height={side} viewBox={`0 0 ${code.size + 2 * QR_QUIET} ${code.size + 2 * QR_QUIET}`}>
            <Path d={qrPath(code, QR_QUIET)} fill={color.navy} />
          </Svg>
        </View>
      )}
      <View style={s.footWords}>
        <P style={s.site}>{picture.site}</P>
        <P style={s.scan}>{picture.scan}</P>
        <P style={s.hashtags}>{picture.hashtags}</P>
      </View>
    </View>
  );
}

// ---- The measures, in units ----

type Styles = ReturnType<typeof styles>;

function styles(unit: number) {
  const u = (n: number) => n * unit;
  // One pixel, and two: a rule, a frame.
  const px = unit / 3;
  const numbers = { fontVariant: ['tabular-nums' as const] };
  // A word's own box and no more, on every phone. Every line is at least as tall as its letters' own (the display
  // letters' 1.18 of their size, the text's 1.21): a lower one would cut the mark over a «Й» or a «Ё» on some phones.
  const word = { includeFontPadding: false } as const;
  const display = (size: number, line: number) => ({ ...word, fontFamily: font.display, fontSize: u(size), lineHeight: u(line), color: color.white });
  const text = (family: string, size: number, line: number, ink: ColorValue = color.white) => ({ ...word, fontFamily: family, fontSize: u(size), lineHeight: u(line), color: ink });
  const padX = u(PICTURE.padX);
  return StyleSheet.create({
    picture: { width: u(PICTURE.wide), height: u(PICTURE.tall), backgroundColor: color.navy, overflow: 'hidden' },
    whole: { width: '100%', height: '100%' },
    gap: { height: u(PICTURE.gap) },
    odd: { backgroundColor: color.navyRaised },
    won: { borderColor: color.accent },

    // The head: the strip, the app's name with how far the results have got, and the title.
    // The rule under the head, and the one over the foot, is a line laid over its block and not the block's border: a
    // border would take its pixel from the room inside, and what is centred there (the QR code) would stand half a pixel off.
    head: { height: u(PICTURE.head), paddingHorizontal: padX },
    headRule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: px, backgroundColor: color.onNavyLine },
    strip: { position: 'absolute', top: 0, left: 0, right: 0, height: u(3), backgroundColor: color.accent },
    masthead: { marginTop: u(12), height: u(15), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: u(10) },
    brand: { ...display(12, 15), flexShrink: 0, letterSpacing: u(1.2) },
    bar: { ...text(font.textBold, 7.5, 12, color.accent), flexShrink: 1, minWidth: 0, textAlign: 'right', letterSpacing: u(0.6), ...numbers },
    title: { marginTop: u(7), height: u(76), flexDirection: 'row', alignItems: 'center', gap: u(12) },
    logoTile: { flexShrink: 0, width: u(56), height: u(56), borderRadius: u(6), backgroundColor: color.white, padding: u(5), overflow: 'hidden' },
    titleWords: { flex: 1, minWidth: 0 },
    name: { ...display(21, 25), letterSpacing: u(0.2), textTransform: 'uppercase' },
    nameLong: { fontSize: u(18), lineHeight: u(22) },
    where: { ...text(font.textMedium, 9.5, 12, color.onNavyMuted), marginTop: u(2), ...numbers },
    facts: { ...text(font.text, 9, 12, color.onNavyMuted), ...numbers },

    // What stands in it stands in its middle: a short board or a cup of few sessions has the room over it and under it alike.
    body: { flex: 1, minHeight: 0, paddingHorizontal: padX, paddingVertical: u(PICTURE.bodyPad), justifyContent: 'center', overflow: 'hidden' },
    columns: { flexDirection: 'row', gap: u(PICTURE.columnGap) },
    column: { flex: 1, minWidth: 0 },

    // Who won or leads: a frame, in the accent once it is won.
    champion: {
      height: u(PICTURE.champion), borderWidth: 2 * px, borderColor: color.onNavyLine, borderRadius: u(6), paddingHorizontal: u(12),
      flexDirection: 'row', alignItems: 'center', gap: u(10),
    },
    championWords: { flex: 1, minWidth: 0 },
    captionLine: { height: u(12), flexDirection: 'row', alignItems: 'center', gap: u(4) },
    caption: { ...text(font.textBold, 8, 12, color.accent), flexShrink: 1, minWidth: 0, letterSpacing: u(0.6) },
    championName: display(21, 25),
    championNameLong: { fontSize: u(17) },
    championSub: { ...text(font.text, PICTURE.subSize, 12, color.onNavyMuted), ...numbers },
    championEnd: { flexShrink: 0, alignItems: 'flex-end' },
    figure: { ...display(36, 43), ...numbers },
    under: { ...text(font.textMedium, 8.5, 11, color.onNavyMuted), ...numbers },

    championNarrow: {
      height: u(PICTURE.championNarrow), borderWidth: 2 * px, borderColor: color.onNavyLine, borderRadius: u(6), paddingHorizontal: u(9),
      justifyContent: 'center',
    },
    captionNarrow: { ...text(font.textBold, 7, 11, color.accent), flexShrink: 1, minWidth: 0, letterSpacing: u(0.35) },
    namesNarrow: { height: u(38), marginTop: u(2), justifyContent: 'center' },
    nameNarrow: display(15.5, 19),
    nameNarrowLong: { fontSize: u(13) },
    subNarrow: { ...text(font.text, 8, 11, color.onNavyMuted), ...numbers },
    totalNarrow: { height: u(29), marginTop: u(1), flexDirection: 'row', alignItems: 'baseline', gap: u(6) },
    figureNarrow: { ...display(24, 29), flexShrink: 0, ...numbers },
    underNarrow: { ...text(font.textMedium, 8, 11, color.onNavyMuted), flexShrink: 1, minWidth: 0, ...numbers },

    // A line under them: the place, the name, the total, the strokes.
    line: { height: u(PICTURE.line), borderRadius: u(3), paddingHorizontal: u(8), flexDirection: 'row', alignItems: 'center', gap: u(6) },
    pos: { ...display(12, 16), width: u(24), color: color.accent, ...numbers },
    who: { ...text(font.textMedium, 11, 15), flex: 1, minWidth: 0 },
    totalCell: { ...display(14, 18), width: u(36), textAlign: 'right', ...numbers },
    strokes: { ...text(font.textMedium, 9, 13, color.onNavyMuted), width: u(28), textAlign: 'right', ...numbers },
    wlh: { ...text(font.textMedium, 9, 13, color.onNavyMuted), width: u(44), textAlign: 'right', ...numbers },
    more: { ...text(font.textMedium, 8.5, PICTURE.more, color.onNavyMuted), height: u(PICTURE.more), paddingLeft: u(38), ...numbers },
    lineNarrow: { height: u(PICTURE.lineNarrow), borderRadius: u(3), paddingHorizontal: u(6), flexDirection: 'row', alignItems: 'center', gap: u(4) },
    posNarrow: { ...display(11, 15), width: u(20), color: color.accent, ...numbers },
    whoNarrow: { ...text(font.textMedium, 10, 14), flex: 1, minWidth: 0 },
    totalCellNarrow: { ...display(13, 17), width: u(30), textAlign: 'right', ...numbers },
    moreNarrow: { ...text(font.textMedium, 8, PICTURE.moreNarrow, color.onNavyMuted), height: u(PICTURE.moreNarrow), paddingLeft: u(30), ...numbers },
    rest: { ...text(font.textMedium, 8, PICTURE.rest, color.onNavyMuted), height: u(PICTURE.rest), textAlign: 'center', ...numbers },

    // A cup: the two teams side by side, the line under them, a row for each session.
    teams: { flexDirection: 'row', gap: u(PICTURE.columnGap) },
    team: {
      flex: 1, minWidth: 0, borderWidth: 2 * px, borderColor: color.onNavyLine, borderRadius: u(6), paddingHorizontal: u(8),
      alignItems: 'center', justifyContent: 'center',
    },
    teamCaption: { ...text(font.textBold, 7.5, 11, color.accent), height: u(11), letterSpacing: u(0.5) },
    teamMark: { height: u(28), marginTop: u(2), maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: u(6) },
    teamLogoTile: { flexShrink: 0, width: u(28), height: u(28), borderRadius: u(4), backgroundColor: color.white, padding: u(2), overflow: 'hidden' },
    teamSquare: { flexShrink: 0, width: u(14), height: u(14), borderRadius: u(3), borderWidth: px, borderColor: color.onNavyLine },
    teamShort: { ...display(17, 20), flexShrink: 1, minWidth: 0 },
    teamShortLong: { fontSize: u(11.5), lineHeight: u(14) },
    teamName: { ...text(font.text, 7.5, PICTURE.teamName, color.onNavyMuted), height: u(PICTURE.teamName), maxWidth: '100%' },
    teamPoints: { ...display(36, 43), marginTop: u(2), ...numbers },
    behind: { fontFamily: font.displaySemi, color: color.onNavyMuted },
    note: { height: u(PICTURE.note), justifyContent: 'flex-end', alignItems: 'center' },
    noteText: { ...text(font.textSemi, 9.5, 12), maxWidth: '100%' },
    session: { borderRadius: u(3), paddingHorizontal: u(8), flexDirection: 'row', alignItems: 'center', gap: u(8) },
    sessionTitle: { ...text(font.textMedium, 9.5, 13), flex: 1, minWidth: 0, ...numbers },
    sessionPoints: { ...display(12, 15), flexShrink: 0, ...numbers },

    // A casual game's matches: a flight's number over its own, and a match a row — tall, in a frame, where they are few;
    // close, shaded as a board's lines are, where they are many. A side's words fill its half, so that the side at the
    // right can stand against the right edge. Whoever is up is in the accent: the weight of the letters does not change
    // with it, so that a name takes the same room whoever leads.
    flight: { ...text(font.textBold, 8, 12, color.accent), height: u(PICTURE.flight), letterSpacing: u(0.6), ...numbers },
    flightNext: { marginTop: u(PICTURE.flightGap) },
    up: { color: color.accent },
    right: { textAlign: 'right' },
    side: { flex: 1, minWidth: 0 },
    matchTall: {
      height: u(PICTURE.matchTall), borderWidth: 2 * px, borderColor: color.onNavyLine, borderRadius: u(6), paddingHorizontal: u(10),
      flexDirection: 'row', alignItems: 'center', gap: u(6),
    },
    matchTallPairs: { height: u(PICTURE.matchTallPairs) },
    matchTallNext: { marginTop: u(PICTURE.matchGap) },
    nameSolo: display(17, 21),
    nameTall: display(14, 17),
    nameTallLong: display(12, 15),
    ballTall: { ...text(font.textMedium, 8, 10, color.onNavyMuted), ...numbers },
    standTall: { flexShrink: 0, width: u(80) },
    resultTall: { ...display(19, 23), textAlign: 'center', ...numbers },
    subTall: { ...text(font.textBold, 7, 10, color.onNavyMuted), textAlign: 'center', letterSpacing: u(0.5), ...numbers },
    match: { height: u(PICTURE.match), borderRadius: u(3), paddingHorizontal: u(8), flexDirection: 'row', alignItems: 'center', gap: u(6) },
    matchPairs: { height: u(PICTURE.matchPairs) },
    nameLine: text(font.textSemi, 10.5, 14),
    namePair: text(font.textSemi, 10, 12.5),
    ballLine: { ...text(font.textMedium, 7.5, 10, color.onNavyMuted), ...numbers },
    stand: { flexShrink: 0, width: u(72) },
    result: { ...display(14, 17), textAlign: 'center', ...numbers },
    sub: { ...text(font.textBold, 6.5, 9, color.onNavyMuted), textAlign: 'center', letterSpacing: u(0.4), ...numbers },
    matchMore: { ...text(font.textMedium, 8.5, PICTURE.more, color.onNavyMuted), height: u(PICTURE.more), paddingLeft: u(8), ...numbers },

    // The sponsors' strip: what it is, and a white tile for each.
    sponsors: { height: u(PICTURE.sponsors), paddingHorizontal: padX, flexDirection: 'row', alignItems: 'center', gap: u(8) },
    sponsorsTitleBox: { width: u(58), justifyContent: 'center' },
    sponsorsTitle: { ...text(font.textBold, 7, 9, color.onNavyMuted), letterSpacing: u(0.5) },
    plaque: { width: u(57), height: u(24), borderRadius: u(3), backgroundColor: color.white, padding: u(3), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    plaqueName: { ...text(font.textBold, 7, 9, color.navy), textAlign: 'center' },

    foot: { height: u(PICTURE.foot), paddingHorizontal: padX, flexDirection: 'row', alignItems: 'center', gap: u(12) },
    footRule: { position: 'absolute', left: 0, right: 0, top: 0, height: px, backgroundColor: color.onNavyLine },
    qrTile: { flexShrink: 0, width: u(PICTURE.foot - 14), height: u(PICTURE.foot - 14), borderRadius: u(4), backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
    footWords: { flex: 1, minWidth: 0 },
    site: { ...display(14, 17), letterSpacing: u(0.4) },
    scan: { ...text(font.textMedium, 8.5, 12, color.onNavyMuted) },
    hashtags: { ...text(font.textBold, 9, 13, color.accent) },
  });
}
