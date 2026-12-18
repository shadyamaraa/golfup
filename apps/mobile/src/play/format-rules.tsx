// «Форматын дүрэм», drawn: a format's rulebook (./format-rules-model) as a
// tile of a tournament's «Мэдээлэл» tab and as a shelf of a team game's page.
//
// V1 draws the rulebook's HTML: the opening lines, then each part folded
// behind its title (a <details>), any number of them open at a time. The
// tile is that, in the app's parts. On a game's page V1 folds the whole
// rulebook behind «Форматын дүрэм» and the format's block behind its own
// title inside it; the shelf folds once, and shows the block opened under its
// title — a game has one block, and a second fold would only hide it again.
//
// The words are the rulebook's and stay as they are in both languages; the
// heading is the app's.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { ChevronDownIcon, ChevronUpIcon } from '../ui/icons';
import { Tile } from '../ui/kit';
import type { RulesBlock, RulesDoc, RulesSection } from './format-rules-model';

/** A rulebook on a tournament's «Мэдээлэл»: its opening lines, and each part behind a row that opens it. */
export function RulesTile({ doc }: { doc: RulesDoc }) {
  // Which parts are open, for the rulebook they were opened in: another one starts folded.
  const [state, setState] = useState<{ doc: RulesDoc; open: readonly number[] }>({ doc, open: [] });
  const open = state.doc === doc ? state.open : [];
  const turn = (at: number) => setState({ doc, open: open.includes(at) ? open.filter(i => i !== at) : [...open, at] });
  return (
    <Tile title={t('mpRulesTitle')}>
      <Blocks blocks={doc.lead} />
      {doc.sections.length > 0 && (
        <View>
          {doc.sections.map((section, i) => <Fold key={i} section={section} open={open.includes(i)} onPress={() => turn(i)} />)}
        </View>
      )}
    </Tile>
  );
}

/** A rulebook on a game's page: one row, «Форматын дүрэм», that opens all of it. */
export function RulesShelf({ doc }: { doc: RulesDoc }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.shelf}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={() => setOpen(was => !was)} style={({ pressed }) => [s.shelfHead, pressed && { opacity: 0.6 }]}
      >
        <Text style={s.shelfTitle} numberOfLines={1}>{t('mpRulesTitle')}</Text>
        {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      </Pressable>
      {open && (
        <View style={s.shelfBody}>
          <Blocks blocks={doc.lead} />
          {doc.sections.map((section, i) => (
            <View key={i} style={s.blocks}>
              <Text style={s.partTitle} accessibilityRole="header">{section.title}</Text>
              <Blocks blocks={section.blocks} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** A part behind its title. The title is as long as the rulebook wrote it, and takes the lines it needs. */
function Fold({ section, open, onPress }: { section: RulesSection; open: boolean; onPress: () => void }) {
  return (
    <View style={s.rule}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={onPress} style={({ pressed }) => [s.fold, pressed && { opacity: 0.6 }]}
      >
        <Text style={s.foldTitle}>{section.title}</Text>
        {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      </Pressable>
      {open && <View style={s.unfolded}><Blocks blocks={section.blocks} /></View>}
    </View>
  );
}

function Blocks({ blocks }: { blocks: readonly RulesBlock[] }) {
  if (!blocks.length) return null;
  return <View style={s.blocks}>{blocks.map((block, i) => <Block key={i} block={block} />)}</View>;
}

/** A block's words, the bold ones bold; a line break in them is the rulebook's own. */
function Block({ block }: { block: RulesBlock }) {
  const words = block.runs.map((run, i) => (run.bold ? <Text key={i} style={s.bold}>{run.text}</Text> : run.text));
  if (block.kind === 'item') {
    return (
      <View style={s.item}>
        <View style={s.dot} />
        <Text style={[s.text, s.itemText]}>{words}</Text>
      </View>
    );
  }
  if (block.kind === 'example') return <View style={s.example}><Text style={s.exampleText}>{words}</Text></View>;
  if (block.kind === 'key') return <Text style={[s.key, block.center && s.center]}>{words}</Text>;
  return <Text style={s.text}>{words}</Text>;
}

const s = StyleSheet.create({
  blocks: { gap: 8 },
  text: { fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.ink },
  bold: { fontFamily: font.textBold },
  key: { fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink },
  center: { textAlign: 'center' },
  // A line of a list: set in from the paragraphs, behind a dot at the height of its first line.
  item: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 8, backgroundColor: color.muted },
  itemText: { flex: 1, minWidth: 0 },
  // A worked example: V1's box with the gold line down its left.
  example: { borderLeftWidth: 3, borderLeftColor: color.accent, backgroundColor: color.cell, paddingVertical: 8, paddingHorizontal: 10 },
  exampleText: { fontFamily: font.text, fontSize: 13, lineHeight: 19, color: color.ink },
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  fold: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  foldTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  unfolded: { paddingBottom: 14 },
  shelf: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16 },
  shelfHead: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  shelfTitle: { flex: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  shelfBody: { gap: 12, paddingTop: 2, paddingBottom: 14 },
  partTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
});
