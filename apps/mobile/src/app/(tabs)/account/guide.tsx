// «Заавар» — how the app is used (the owner's ask of 2026-12-20). Behind a
// row of the Account screen (22). A tile a topic (src/guide/guide-content.ts):
// its name and what it is for; pressed, its steps in order and, where the
// app does it in one place, «Нээх», which goes there.
//
// One topic is open at a time. `?topic=<id>` opens the page on that topic
// (for the first-run setup to point at). Nothing is read or written.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GUIDE, guideTopic, type GuideTopic, type GuideTopicId } from '../../../guide/guide-content';
import { contentLang, t } from '../../../i18n';
import { cardBox, color, font, touch } from '../../../theme/tokens';
import { BackIcon, ChevronDownIcon, ChevronUpIcon } from '../../../ui/icons';
import { Button, IconButton } from '../../../ui/kit';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

export default function GuideScreen() {
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const asked = useLocalSearchParams<{ topic?: string | string[] }>().topic;
  const [openId, setOpenId] = useState<GuideTopicId | null>(() => guideTopic(Array.isArray(asked) ? asked[0] : asked)?.id ?? null);
  // The guide is written in Mongolian and English (guide-content.ts): English for Korean.
  const lang = contentLang();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  // Home and the games list are tabs: the app goes to them. The rest open over their own tab or the app.
  const go = (to: string) => {
    if (to === '/' || to === '/play') router.navigate(to as Href);
    else router.push(to as Href, { withAnchor: true });
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <Text style={s.title} accessibilityRole="header" numberOfLines={1}>{t('guide')}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        <Text style={s.lead}>{t('guideLead')}</Text>
        {GUIDE.map(topic => (
          <Topic
            key={topic.id} topic={topic} lang={lang} open={openId === topic.id}
            onToggle={() => setOpenId(id => (id === topic.id ? null : topic.id))}
            onGo={topic.go ? () => go(topic.go as string) : null}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function Topic({ topic, lang, open, onToggle, onGo }: {
  topic: GuideTopic; lang: 'mn' | 'en'; open: boolean; onToggle: () => void; onGo: (() => void) | null;
}) {
  return (
    <View style={s.tile}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }}
        onPress={onToggle} style={({ pressed }) => [s.head, pressed && { opacity: 0.6 }]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.topic} accessibilityRole="header">{topic.title[lang]}</Text>
          <Text style={s.sub}>{topic.lead[lang]}</Text>
        </View>
        {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      </Pressable>
      {open ? (
        <View style={s.body}>
          {topic.steps.map((step, i) => (
            <View key={i} style={s.step}>
              <View style={s.num} aria-hidden><Text style={s.numText}>{i + 1}</Text></View>
              <Text style={s.stepText}>{step[lang]}</Text>
            </View>
          ))}
          {onGo ? <Button kind="outline" label={t('guideOpen')} onPress={onGo} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  lead: { paddingHorizontal: 16, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  tile: { ...cardBox },
  head: { minHeight: touch, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  topic: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, marginTop: 2 },
  body: { paddingHorizontal: 16, paddingBottom: 14, gap: 10 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: { width: 22, height: 22, borderRadius: 11, backgroundColor: color.navy, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontFamily: font.textBold, fontSize: 12, lineHeight: 14, color: color.white },
  stepText: { flex: 1, minWidth: 0, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.ink },
});
