// The flight's card under the rows of score entry, as V1's scorer has it:
// a row a player with every hole entered, nine holes a page, the hole on the
// screen underlined, and «‹ · · ›» between the two nines. The two nines stand
// side by side on a track: a finger slides it from one to the other, the
// arrows step it, and the dots follow it. The track opens on the nine of the
// hole on the screen and follows that hole to the other nine; a nine slid or
// stepped to by hand stays until the hole changes its nine again. Pressing
// the card opens the holes to step to.
//
// What it draws is the Scorecard's own table (src/play/scorecard-model,
// src/play/card-grid), so the card here and the card over it cannot differ.
// Which nine is in sight is worked out in card-pages.ts.
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { t } from '../i18n';
import { CardGrid } from '../play/card-grid';
import type { CardTable } from '../play/scorecard-model';
import { color, radius } from '../theme/tokens';
import { BackIcon, ChevronRightIcon } from '../ui/icons';
import { useStill } from '../ui/use-still';
import { pageAt, pageOfHole } from './card-pages';

type CardProps = {
  tables: CardTable[];
  /** The hole on the screen, as the game numbers it. */
  hole: number;
  /** The same hole, as the course numbers it: what the table underlines. */
  current: number;
  /** How wide the card is — the screen's width: a nine takes the whole of it. */
  width: number;
  markScale: number;
  onPick: () => void;
};

export function FlightCard(props: CardProps) {
  const { tables, current, width, markScale, onPick } = props;
  if (tables.length === 0) return null;
  // A game of nine holes has one nine: nothing slides.
  if (tables.length === 1) return <Nine table={tables[0]} current={current} markScale={markScale} onPick={onPick} />;
  // A window that takes another width — a tablet's split view, a phone unfolded — has its track made afresh, on the
  // nine of the hole on the screen: a track is only ever put in its place as it is made, which every phone does well.
  return <Nines key={width} {...props} />;
}

/**
 * The card's two nines on their track. It is its own piece of the screen so
 * that the track starts afresh, on the nine of the hole on the screen,
 * whenever it is made.
 */
function Nines({ tables, hole, current, width, markScale, onPick }: CardProps) {
  const still = useStill();
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = tables.length;
  const want = pageOfHole(count, hole);
  // The nine in sight: what the dots, the arrows and a screen reader go by.
  const [page, setPage] = useState(want);
  // Where the track stands as it is made. A phone is told once, for told again it would put the track back there.
  const [start] = useState(() => ({ x: want * width, y: 0 }));
  // A browser's track cannot be told where to stand as it is made: it is put there before it is first seen.
  useLayoutEffect(() => {
    if (start.x > 0) track.current?.scrollTo({ x: start.x, animated: false });
  }, [start]);
  // And once more when the two nines first have their width, the way the phone's own lists open at a row that is
  // not their first: by then every phone's track can be moved. Their height changing later moves nothing.
  const laid = useRef(0);
  const settle = (all: number) => {
    if (all === laid.current) return;
    laid.current = all;
    if (page > 0) track.current?.scrollTo({ x: page * width, animated: false });
  };

  // The hole on the screen went to the other nine: the track follows it — sliding, unless the phone asks for the
  // screen to keep still.
  const followed = useRef(want);
  useEffect(() => {
    if (followed.current === want) return;
    followed.current = want;
    track.current?.scrollTo({ x: want * width, animated: !still });
  }, [want, width, still]);

  // The nine in sight follows the track, whoever moved it: a finger, an arrow, or the hole.
  const see = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = pageAt(e.nativeEvent.contentOffset.x, width, count);
    if (i !== page) setPage(i);
  };
  const step = (i: number) => track.current?.scrollTo({ x: i * width, animated: !still });
  return (
    <View>
      <ScrollView
        ref={track} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        // An iPhone scrolls a screen to its top at a tap on the status bar only while one thing on it answers that
        // tap: the screen's own list does, not this track.
        scrollsToTop={false} contentOffset={start}
        // Where a slide comes to rest is looked at too: a phone may say nothing of its last steps.
        onScroll={see} onMomentumScrollEnd={see} onContentSizeChange={settle}
      >
        {tables.map((table, i) => (
          // The nine out of sight is not read out, nor stopped at by a keyboard: what is heard is what is seen.
          <View key={table.key} style={{ width }} aria-hidden={i !== page}>
            <Nine table={table} current={current} markScale={markScale} onPick={onPick} reached={i === page} />
          </View>
        ))}
      </ScrollView>
      <View style={s.pager}>
        <PageArrow label={t('holesFront9')} disabled={page === 0} onPress={() => step(0)}>
          <BackIcon size={18} color={color.ink} />
        </PageArrow>
        <View style={s.dots}>
          {tables.map((table, i) => <View key={table.key} style={[s.dot, i === page && s.dotOn]} />)}
        </View>
        <PageArrow label={t('holesBack9')} disabled={page === count - 1} onPress={() => step(count - 1)}>
          <ChevronRightIcon size={18} color={color.ink} />
        </PageArrow>
      </View>
    </View>
  );
}

/** One nine of the card. Pressing it opens the holes to step to. `reached`: a keyboard stops at it. */
function Nine({ table, current, markScale, onPick, reached = true }: {
  table: CardTable; current: number; markScale: number; onPick: () => void; reached?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${t('holesTitle')}: ${t('pickHole')}`} onPress={onPick}
      tabIndex={reached ? 0 : -1} style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      <CardGrid table={{ ...table, si: null, current }} markScale={markScale} />
    </Pressable>
  );
}

function PageArrow({ label, disabled, onPress, children }: { label: string; disabled: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [s.arrow, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 8, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  arrow: { width: 56, height: 36, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.field },
  dotOn: { backgroundColor: color.navy },
});
