// The flight's card under the rows of score entry, as V1's scorer has it:
// a row a player with every hole entered, nine holes a page, the hole on the
// screen underlined, and «‹ · · ›» between the two nines. The page follows
// the hole on the screen; stepping to the other nine by hand stays there
// until the hole moves again. Pressing the card opens the holes to step to.
//
// What it draws is the Scorecard's own table (src/play/scorecard-model,
// src/play/card-grid), so the card here and the card over it cannot differ.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { CardGrid } from '../play/card-grid';
import type { CardTable } from '../play/scorecard-model';
import { color, radius } from '../theme/tokens';
import { BackIcon, ChevronRightIcon } from '../ui/icons';

/** The page a hole is on, as the game numbers it: the back nine's from hole 10 when the card has two. */
export const pageOfHole = (pages: number, hole: number) => (pages > 1 && hole > 9 ? 1 : 0);

export function FlightCard({ tables, hole, current, markScale, onPick }: {
  tables: CardTable[];
  /** The hole on the screen, as the game numbers it. */
  hole: number;
  /** The same hole, as the course numbers it: what the table underlines. */
  current: number;
  markScale: number;
  onPick: () => void;
}) {
  const want = pageOfHole(tables.length, hole);
  const [page, setPage] = useState(want);
  // The hole moved to the other nine: the page follows it (set while drawing, as React has a value follow another).
  const [followed, setFollowed] = useState(want);
  if (followed !== want) { setFollowed(want); setPage(want); }
  const table = tables[Math.min(page, tables.length - 1)];
  if (!table) return null;
  return (
    <View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${t('holesTitle')}: ${t('pickHole')}`} onPress={onPick}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <CardGrid table={{ ...table, si: null, current }} markScale={markScale} />
      </Pressable>
      {tables.length > 1 ? (
        <View style={s.pager}>
          <PageArrow label={t('holesFront9')} disabled={page === 0} onPress={() => setPage(0)}>
            <BackIcon size={18} color={color.ink} />
          </PageArrow>
          <View style={s.dots}>
            {tables.map((tb, i) => <View key={tb.key} style={[s.dot, i === page && s.dotOn]} />)}
          </View>
          <PageArrow label={t('holesBack9')} disabled={page === tables.length - 1} onPress={() => setPage(tables.length - 1)}>
            <ChevronRightIcon size={18} color={color.ink} />
          </PageArrow>
        </View>
      ) : null}
    </View>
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
