// What comes up over a match's score entry (11): the holes, to open one and
// correct it, and the other matches of the tournament, to read. Each is a
// panel in the screen's one overlay (ui/sheet); what they show is worked out
// in score/match-score-model.
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { MatchLine } from '../play/match-view';
import { color, font } from '../theme/tokens';
import { Tag } from '../ui/kit';
import { Sheet } from '../ui/sheet';
import { ScoreStrip } from './match-parts';
import type { MatchesSheet as Matches, OpenPage } from './match-score-model';

// The panel's own side padding (ui/sheet).
const PAD_X = 16;

/**
 * The match's holes, to step to one: a hole that is in is opened to correct
 * it, the next one to play to enter it; the holes after that wait their turn,
 * and are drawn faint.
 */
export function HolePickSheet({ page, size, onPick, onClose }: { page: OpenPage; size: number; onPick: (hole: number) => void; onClose: () => void }) {
  return (
    <Sheet title={t('pickHole')} hint={t('msPickHint')} onClose={onClose}>
      <ScoreStrip rows={page.strip} size={size} onPick={onPick} />
      <Text style={s.legend}>{page.legend}</Text>
    </Sheet>
  );
}

/**
 * The tournament's matches as the Match Center lays them out — on the
 * course, stopped for a while, still to tee off, decided — each a row to
 * read: a cup's score over them. Nothing here leads away from the hole being
 * entered.
 */
export function MatchesSheet({ matches, onClose }: { matches: Matches; onClose: () => void }) {
  return (
    <Sheet title={t('mpMatches')} hint={matches.hint ?? undefined} tall onClose={onClose}>
      {/* A row reaches the panel's edges, as on the Match Center, and keeps the side padding itself. */}
      <View style={s.reach}>
        {matches.shelves.map(shelf => (
          <View key={shelf.key}>
            {/* Read out as one heading: «Шууд, 5 матч». */}
            <View style={s.shelfHead} accessible accessibilityRole="header" accessibilityLabel={`${shelf.mark}, ${shelf.count}`}>
              <Tag label={shelf.mark} tone={shelf.key === 'LIVE' ? 'live' : 'outline'} />
              <Text style={s.count} numberOfLines={1}>{shelf.count}</Text>
            </View>
            {shelf.groups.map(group => (
              <View key={group.key}>
                {group.label ? <Text style={s.groupLabel} accessibilityRole="header">{group.label}</Text> : null}
                {group.matches.map(row => <MatchLine key={row.key} row={row} />)}
              </View>
            ))}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  legend: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 16, color: color.muted },
  reach: { marginHorizontal: -PAD_X },
  shelfHead: { minHeight: 44, paddingHorizontal: PAD_X, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.cell },
  count: { fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink },
  groupLabel: {
    paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 8, borderTopWidth: 1, borderTopColor: color.line,
    fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted,
  },
});
