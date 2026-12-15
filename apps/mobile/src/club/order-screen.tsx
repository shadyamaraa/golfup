// One order's own page, under the Club tab with the bottom bar: the order's
// card in full — its four steps, when it was made, where and when the food
// is wanted, its lines and what it comes to — and, under it, who it is for,
// how it is paid for and what was asked, each where the order says it.
//
// It is V1's page (src/app.js, renderOrderDetail) by the rules both follow
// (@ubgolf/core/member-orders), drawn as the design draws an order's card
// (15). The page is the member's own order's: any other key finds nothing.
// Nothing is written here; the order is read live while the page is looked
// at, so a step the kitchen takes shows as it is taken.
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { onTables } from '../data/food';
import { onOrder } from '../data/orders';
import { useSession } from '../data/use-session';
import { tablesOf, type Table } from '../food/food-model';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { FactLine, OrderCardView } from './order-parts';
import { orderId, orderPage } from './orders-model';

/** What orders/{id} answered, and to which asking: an answer to an earlier one is not shown. */
type Read = { of: number; raw: unknown; failed: boolean };

export default function OrderScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  // The key the address names, where it can be one.
  const id = orderId(params.id);
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const now = useMinute();
  const lang = getLang();

  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<Read | null>(null);
  const [tables, setTables] = useState<Table[] | null>(null);

  useFocusEffect(useCallback(() => {
    if (!id || !memberId) return undefined;
    return onOrder(
      id,
      raw => setRead({ of: attempt, raw, failed: false }),
      () => setRead({ of: attempt, raw: null, failed: true }),
    );
  }, [id, memberId, attempt]));

  const answer = read && read.of === attempt ? read : null;
  const slow = useSlow(!!id && answer === null, attempt);
  const page = useMemo(
    () => (id && answer && !answer.failed ? orderPage({ id, raw: answer.raw, memberId, now, lang, tables, t }) : null),
    [id, answer, memberId, now, lang, tables],
  );

  // The table's name, where the food goes to one.
  const wantsTable = page?.wantsTable ?? false;
  useFocusEffect(useCallback(() => {
    if (!wantsTable) return undefined;
    return onTables(raw => setTables(tablesOf(raw)), () => setTables(null));
  }, [wantsTable]));

  // Back is to the member's orders, wherever the page was opened from: opened by its address alone it has the hub
  // under it, and not the list it belongs to.
  const back = () => router.dismissTo('/club/orders');

  if (!member) return null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('orderSummary')} onBack={back} />
      {page ? (
        <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
          <OrderCardView card={page.card} title={page.title} />
          {page.who.length > 0 ? (
            <Tile style={{ gap: 4 }}>
              {page.who.map(fact => (fact.key === 'notes' ? (
                // What was asked can be long: it has the width under its label, and is not cut.
                <View key={fact.key} style={s.notes} accessible accessibilityLabel={`${fact.label}: ${fact.value}`}>
                  <Text style={s.notesLabel}>{fact.label}</Text>
                  <Text style={s.notesText}>{fact.value}</Text>
                </View>
              ) : <FactLine key={fact.key} fact={fact} />))}
            </Tile>
          ) : null}
        </ScrollView>
      ) : (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {!id || (answer && !answer.failed) ? (
              // Nothing under this key, or an order that is not the member's own.
              <T kind="muted">{t('orderNotFound')}</T>
            ) : answer?.failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('ordersFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
              </>
            ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  notes: { paddingTop: 4, gap: 2 },
  notesLabel: { fontFamily: font.text, fontSize: 13, lineHeight: 20, color: color.muted },
  notesText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 20, color: color.ink },
});
