// «Нүхний зураг · 2D · 3D» under a hole's name in the navy head of score
// entry: the hole on the course's map, flat or as terrain («2D» alone for a
// course whose ground has not been measured). A press hands the
// map's address to the screen, which opens it in a frame inside the app
// (src/score/hole-map-frame) in its one overlay. A game's score entry (09),
// a tournament's (10) and a match's (11) all have it, where the course has a
// map (@ubgolf/core/course-map). What the map shows during a round is held to
// the Rules by the admin's own switches on the map (docs/course-map.md).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { MapIcon } from '../ui/icons';
import type { HoleMap } from './tournament-score-model';

export function HoleMapRow({ map, onOpen }: { map: HoleMap; onOpen: (url: string) => void }) {
  return (
    <View style={s.mapRow}>
      <MapIcon color={color.onNavyMuted} />
      <Text style={s.mapLabel}>{t('cmTitle').toUpperCase()}</Text>
      <MapButton view="2D" onPress={() => onOpen(map.flat)} />
      {map.terrain ? <MapButton view="3D" onPress={() => onOpen(map.terrain as string)} /> : null}
    </View>
  );
}

/** «2D» or «3D»: the hole on the course's map, flat or as terrain. */
function MapButton({ view, onPress }: { view: '2D' | '3D'; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${t('cmTitle')} ${view}`} onPress={onPress}
      style={({ pressed }) => [s.mapBtn, pressed && { opacity: 0.7 }]}
    >
      <Text style={s.mapBtnText}>{view}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  mapRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingLeft: 12 },
  mapLabel: { fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted, marginRight: 4 },
  mapBtn: { height: touch, minWidth: 56, borderRadius: radius.button, borderWidth: 1, borderColor: color.onNavyLine, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  mapBtnText: { fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white },
});
