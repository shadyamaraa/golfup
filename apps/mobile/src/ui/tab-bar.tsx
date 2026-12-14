// The bottom bar (screen decisions, «Навигаци»): Нүүр, Тоглох, the «+» that
// starts a game, Клуб, Account — as the design draws it. The bar's top edge
// has a cup under the place the member is in, and a golf ball sits in the
// cup with that place's drawing on it. Choosing another place rolls the ball
// there: the cup flows along the edge, the drawings in the bar duck as it
// passes under them, the «+» dips, and the unread count rides up onto the
// ball when it comes to Account. What moves, and by how much, is worked out
// in tab-bar-model.ts, which keeps the prototype's numbers; this file draws
// the bar and plays a move back.
//
// The page shows through the cup — not a colour: a tab's screen reaches
// UNDER_BAR points under the bar's top edge, and leaves that much more room
// at the foot of what it scrolls.
//
// The cup cannot be redrawn sixty times a second from here without the ball
// stuttering whenever a tab is slow to open. So the bar is cut into pieces
// that only ever slide and stretch — the edge at either side of the cup, the
// cup's two halves, the band under them — and a move is handed over whole,
// as a list of frames, to the phone's own animation thread.
//
// A member who asked the phone for less motion, or who has a screen reader
// on, gets the cup in its new place at once (use-still.ts).
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { color, font } from '../theme/tokens';
import { PlusIcon } from './icons';
import {
  BAND_FROM, BAR_HEIGHT, CUP, EDGE_HEIGHT, HALF_HEIGHT, HALF_WIDTH, PLUS_RISE, RISE, UNDER_BAR,
  atRest, flight, halfCupPath, partWay, placeCentres, tracks,
  type Flight,
} from './tab-bar-model';
import { useStill } from './use-still';

const NATIVE = Platform.OS !== 'web';

// The four places' drawings, as the design draws them in the bar and on the
// ball (24 × 24, stroked). The screens' own icons are in icons.tsx.
type Drawing = { paths: string[]; circle?: [number, number, number]; dots?: [number, number, number][] };
const DRAWINGS: Record<string, Drawing> = {
  index: { paths: ['M3 10.5 12 3l9 7.5', 'M5 9.5V20h14V9.5', 'M10 20v-5h4v5'] },
  play: { paths: ['M7 21V4', 'M7 4l11 3.5L7 11', 'M4 21h7'] },
  // «Бусад» / «More» (the owner's name for the club's place, 2026-12-14): three dots, as apps draw «more».
  club: { paths: [], dots: [[5, 12, 2], [12, 12, 2], [19, 12, 2]] },
  account: { circle: [12, 8, 4], paths: ['M4 21c0-4 3.6-7 8-7s8 3 8 7'] },
};

function PlaceDrawing({ name, size, ink, weight }: { name: string; size: number; ink: string; weight: number }) {
  const drawing = DRAWINGS[name];
  if (!drawing) return null;
  const line = { stroke: ink, strokeWidth: weight, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      {drawing.circle ? <Circle cx={drawing.circle[0]} cy={drawing.circle[1]} r={drawing.circle[2]} {...line} /> : null}
      {drawing.paths.map(d => <Path key={d} d={d} {...line} />)}
      {drawing.dots?.map(([cx, cy, r]) => <Circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill={ink} />)}
    </Svg>
  );
}

// The ball's dimples: rows of dots, every other row shifted, cut to a circle.
const DIMPLES: [number, number[]][] = [
  [4.5, [20.8]],
  [9.7, [12.4, 18, 23.6, 29.2]],
  [14.9, [9.6, 15.2, 20.8, 26.4, 32]],
  [20.1, [6.8, 12.4, 18, 23.6, 29.2, 34.8]],
  [25.3, [9.6, 15.2, 20.8, 26.4, 32]],
  [30.5, [12.4, 18, 23.6, 29.2]],
  [35.7, [20.8]],
];
const BALL = CUP.ball * 2;
const FACE = 21;   // a place's drawing on the ball

/** One move of the cup as the bar holds it: the frames, the value that runs through them, and the two places the ball shows. */
type Run = {
  flight: Flight;
  progress: Animated.Value;
  faces: [number, number];   // the place the ball left, and the one it goes to
  width: number;             // the bar's width the move was worked out for
  moving: boolean;           // false: the cup was put there at once
};

const resting = (x: number, place: number, width: number): Run => ({
  flight: atRest(x), progress: new Animated.Value(1, { useNativeDriver: NATIVE }), faces: [place, place], width, moving: false,
});

export function TabBar({ state, descriptors, emitter, navigateToTab, insets, plus }: BottomTabBarProps & {
  /** The route that is no place to be in: the «+». */
  plus: string;
}) {
  const still = useStill();
  const { routes } = state;
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? windowWidth;
  const centres = useMemo(() => placeCentres(width, routes.length), [width, routes.length]);
  const plusAt = routes.findIndex(r => r.name === plus);
  const badgeAt = routes.findIndex(r => descriptors[r.key]?.options.tabBarBadge != null);

  // The cup stays under the place the member was in while the «+» is the route in front.
  const [place, setPlace] = useState(() => (state.index === plusAt ? routes.findIndex(r => r.name !== plus) : state.index));
  if (state.index !== plusAt && state.index !== place) setPlace(state.index);
  const target = centres[place];

  const [run, setRun] = useState<Run>(() => resting(target, place, width));

  // Another place was chosen, or the bar changed its width, or the phone now
  // asks for stillness. The running move is asked where it has got to — the
  // phone's animation thread knows, this side does not — and the next move
  // starts from there, at the speed the cup has: a second place chosen while
  // the ball is on its way turns it round without a jump.
  useEffect(() => {
    const there = run.flight.to === target && run.width === width;
    if (there && !(still && run.moving)) return;
    let wanted = true;
    run.progress.stopAnimation(reached => {
      if (!wanted) return;
      if (still || run.width !== width) { setRun(resting(target, place, width)); return; }
      const from = partWay(run.flight, reached);
      setRun({
        flight: flight(from, target),
        progress: new Animated.Value(0, { useNativeDriver: NATIVE }),
        faces: [from.mix > 0.5 ? run.faces[1] : run.faces[0], place],
        width,
        moving: true,
      });
    });
    return () => { wanted = false; };
  }, [run, target, place, width, still]);

  // A move is played from its first frame to its last at an even pace: the frames carry the motion.
  useLayoutEffect(() => {
    if (!run.moving) return;
    const play = Animated.timing(run.progress, {
      toValue: 1, duration: run.flight.seconds * 1000, easing: Easing.linear, useNativeDriver: NATIVE, isInteraction: false,
    });
    play.start();
    return () => play.stop();
  }, [run]);

  const moves = useMemo(() => {
    const tr = tracks(run.flight, centres, Math.max(plusAt, 0), Math.max(badgeAt, 0));
    const one = tr.at.length < 2;
    const at = one ? [0, 1] : tr.at;
    const line = (values: number[]) => run.progress.interpolate({ inputRange: at, outputRange: one ? [values[0], values[0]] : values });
    const lineOf = (values: number[], shift: number) => line(values.map(v => v + shift));
    const degrees = (values: number[]) => {
      const turns = values.map(v => `${v.toFixed(2)}deg`);
      return run.progress.interpolate({ inputRange: at, outputRange: one ? [turns[0], turns[0]] : turns });
    };
    return {
      // The flat edge laps a point over each half of the cup, navy on navy, so no seam shows between them.
      leftEdge: lineOf(tr.leftEdge, 1),
      rightEdge: lineOf(tr.rightEdge, -1),
      leftHalf: [{ translateX: line(tr.leftBoxX) }, { translateY: line(tr.boxY) }, { scaleX: line(tr.left) }, { scaleY: line(tr.depth) }],
      rightHalf: [{ translateX: line(tr.rightBoxX) }, { translateY: line(tr.boxY) }, { scaleX: line(tr.right) }, { scaleY: line(tr.depth) }],
      ball: [{ translateX: line(tr.ballX) }, { translateY: line(tr.ballY) }, { rotate: degrees(tr.turn) }],
      faceOld: line(tr.faceOld),
      faceNew: line(tr.faceNew),
      seen: tr.seen.map(line),
      duck: tr.duck.map(line),
      dip: line(tr.dip),
      badge: [{ translateX: line(tr.badgeX) }, { translateY: line(tr.badgeY) }],
    };
  }, [run, centres, plusAt, badgeAt]);

  return (
    <View
      style={[s.wrap, { height: RISE + BAR_HEIGHT + insets.bottom }]}
      onLayout={e => setMeasured(e.nativeEvent.layout.width)}
    >
      <View style={s.bar} aria-hidden>
        <View style={s.band} />
        <Animated.View style={[s.edge, { left: -width, width, transform: [{ translateX: moves.leftEdge }] }]} />
        <Animated.View style={[s.edge, { left: 0, width, transform: [{ translateX: moves.rightEdge }] }]} />
        <Animated.View style={[s.half, { transform: moves.leftHalf }]}>
          <Svg width={HALF_WIDTH} height={HALF_HEIGHT}><Path d={LEFT_HALF} fill={color.navy} /></Svg>
        </Animated.View>
        <Animated.View style={[s.half, { transform: moves.rightHalf }]}>
          <Svg width={HALF_WIDTH} height={HALF_HEIGHT}><Path d={RIGHT_HALF} fill={color.navy} /></Svg>
        </Animated.View>
      </View>

      <Animated.View style={[s.ball, { transform: moves.ball }]} aria-hidden>
        <Svg width={BALL} height={BALL} viewBox={`0 0 ${BALL} ${BALL}`}>
          <Circle cx={CUP.ball} cy={CUP.ball} r={CUP.ball - 1} fill={color.white} stroke={color.navy} strokeWidth={1.75} />
          <G fill={color.navy} opacity={0.16}>
            {DIMPLES.map(([cy, row]) => row.map(cx => <Circle key={`${cx} ${cy}`} cx={cx} cy={cy} r={1.25} />))}
          </G>
        </Svg>
        <Animated.View style={[s.face, { opacity: moves.faceOld }]}>
          <PlaceDrawing name={routes[run.faces[0]]?.name} size={FACE} ink={color.navy} weight={2.1} />
        </Animated.View>
        <Animated.View style={[s.face, { opacity: moves.faceNew }]}>
          <PlaceDrawing name={routes[run.faces[1]]?.name} size={FACE} ink={color.navy} weight={2.1} />
        </Animated.View>
      </Animated.View>

      <View style={s.places} role="tablist">
        {routes.map((route, i) => {
          const focused = i === state.index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => { emitter.emit({ type: 'tabLongPress', target: route.key }); };
          if (i === plusAt) {
            return (
              <Pressable key={route.key} style={s.plusPlace} role="button" aria-label={options.tabBarAccessibilityLabel ?? label} onPress={onPress} onLongPress={onLongPress}>
                <Animated.View style={[s.plus, { transform: [{ translateY: moves.dip }] }]}>
                  <PlusIcon size={26} color={color.navy} />
                </Animated.View>
              </Pressable>
            );
          }
          const here = i === place;
          const ink = here ? color.white : color.onNavyMuted;
          return (
            <Pressable
              key={route.key}
              style={s.place}
              // VoiceOver reads a «tab» wrongly here; React Navigation's own bar calls it a button on an iPhone too.
              role={Platform.OS === 'ios' ? 'button' : 'tab'}
              aria-selected={here}
              aria-label={options.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={onLongPress}
            >
              <Animated.View style={[s.drawing, { opacity: moves.seen[i], transform: [{ translateY: moves.duck[i] }] }]}>
                <PlaceDrawing name={route.name} size={22} ink={ink} weight={1.75} />
              </Animated.View>
              <Text style={[s.label, here && s.labelHere]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{label}</Text>
              {options.tabBarBadge != null ? (
                // The count keeps its size whatever the phone's text size: its pill is 16 points high. A screen reader has it in the tab's name.
                <Animated.View style={[s.badge, { transform: moves.badge }]}>
                  <Text style={s.badgeText} numberOfLines={1} allowFontScaling={false}>{options.tabBarBadge}</Text>
                </Animated.View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const LEFT_HALF = halfCupPath('left');
const RIGHT_HALF = halfCupPath('right');

const s = StyleSheet.create({
  // The bar's own room in the column is what is left of it under the screen: the rest lies over the screen's foot.
  wrap: { marginTop: -(RISE + UNDER_BAR), pointerEvents: 'box-none' },
  bar: { position: 'absolute', left: 0, right: 0, top: RISE, bottom: 0, overflow: 'hidden', pointerEvents: 'none' },
  band: { position: 'absolute', left: 0, right: 0, top: BAND_FROM, bottom: 0, backgroundColor: color.navy },
  edge: { position: 'absolute', top: 0, height: EDGE_HEIGHT, backgroundColor: color.navy },
  half: { position: 'absolute', left: 0, top: 0, width: HALF_WIDTH, height: HALF_HEIGHT },
  ball: { position: 'absolute', left: 0, top: RISE, width: BALL, height: BALL, pointerEvents: 'none' },
  face: { position: 'absolute', left: (BALL - FACE) / 2, top: (BALL - FACE) / 2, width: FACE, height: FACE },
  // The row starts where the bar's own room does, so that the «+», which stands above the edge, is inside it whole:
  // a press on the part of it over the edge is a press within its own bounds, on any phone.
  places: { position: 'absolute', left: 0, right: 0, top: 0, height: RISE + BAR_HEIGHT, paddingTop: RISE, paddingHorizontal: 4, paddingBottom: 6, flexDirection: 'row', pointerEvents: 'box-none' },
  place: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  drawing: { width: 22, height: 22 },
  label: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 13, color: color.onNavyMuted },
  labelHere: { fontFamily: font.textBold, color: color.white },
  badge: { position: 'absolute', left: '50%', top: 6, marginLeft: 5, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: color.red, pointerEvents: 'none' },
  badgeText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 16, color: color.white, textAlign: 'center' },
  plusPlace: { flex: 1, alignItems: 'center', marginTop: -PLUS_RISE },
  plus: { width: 56, height: 56, borderRadius: 28, borderWidth: 4, borderColor: color.navy, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
});
