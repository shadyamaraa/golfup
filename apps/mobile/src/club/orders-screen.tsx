// 15 · Миний захиалга — the member's food orders, under the Club tab with
// the bottom bar. Blocks, top to bottom (design canvas, 15): on yellow, each
// order that is still on its way — its four steps, when it was made, where
// and when the food is wanted, its lines and what it comes to; then «Түүх»,
// the orders that are done with, a row each; and, where what was read does
// not reach back to the first order, how far it does reach and the way to
// earlier ones.
//
// It is V1's page (src/app.js, renderMyOrders) by the rules both follow
// (@ubgolf/core/member-orders), with the order's own page folded into the
// card, as the design has it. Nothing is written here: the orders, and the
// restaurant's tables where a card names one, are only read — and only
// while the screen is looked at.
import { useCallback, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ORDER_READS } from '@ubgolf/core/member-orders';
import { onTables } from '../data/food';
import { onOrdersLast } from '../data/orders';
import { useSession } from '../data/use-session';
import { tablesOf, type Table } from '../food/food-model';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { HistoryFoot, HistoryHead, HistoryLine, OrderCardView } from './order-parts';
import { ordersList, type HistoryRow } from './orders-model';

/** What is asked of orders/: the newest so many, and which asking this is. */
type Want = { asked: number; run: number };
/** What it answered, and to which asking. */
type Got = { run: number; asked: number; raw: unknown };

export default function OrdersScreen() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const now = useMinute();
  const lang = getLang();

  const [want, setWant] = useState<Want>({ asked: ORDER_READS[0], run: 0 });
  // The last answer there was: it stays on the screen while a wider read is on its way.
  const [got, setGot] = useState<Got | null>(null);
  const [failedRun, setFailedRun] = useState(-1);
  const [tables, setTables] = useState<Table[] | null>(null);

  // Read only while the screen is looked at: an order's state changes by the
  // minute while it is cooked. Coming back asks again, and shows what it had
  // until the answer is there.
  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    return onOrdersLast(
      want.asked,
      raw => setGot({ run: want.run, asked: want.asked, raw }),
      () => setFailedRun(want.run),
    );
  }, [memberId, want]));

  const failed = failedRun === want.run;
  const waiting = !failed && got?.run !== want.run;
  const slow = useSlow(waiting, want.run);
  const shown = useMemo(
    () => (got ? ordersList({ raw: got.raw, asked: got.asked, memberId, now, lang, tables, t }) : null),
    [got, memberId, now, lang, tables],
  );

  // A table's name, where an order on its way goes to one.
  const wantsTables = shown?.wantsTables ?? false;
  useFocusEffect(useCallback(() => {
    if (!wantsTables) return undefined;
    return onTables(raw => setTables(tablesOf(raw)), () => setTables(null));
  }, [wantsTables]));

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club'));
  const open = useCallback((id: string) => router.push({ pathname: '/club/orders/[id]', params: { id } }), [router]);
  const again = () => setWant(w => ({ ...w, run: w.run + 1 }));
  const earlier = () => { if (shown?.next) setWant(w => ({ asked: shown.next as number, run: w.run + 1 })); };

  const renderRow = useCallback(
    ({ item }: { item: HistoryRow }) => <HistoryLine row={item} onPress={item.opens ? () => open(item.id) : undefined} />,
    [open],
  );

  if (!member) return null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('myOrders')} onBack={back} />
      {!shown ? (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('ordersFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}
          data={shown.rows}
          keyExtractor={row => row.id}
          renderItem={renderRow}
          ListHeaderComponent={(
            <View style={{ gap: 8 }}>
              {shown.cards.map(card => (
                <OrderCardView key={card.id} card={card} title={t('activeOrder')} onDetails={card.opens ? () => open(card.id) : undefined} />
              ))}
              {shown.rows.length > 0 ? <HistoryHead /> : null}
            </View>
          )}
          ListFooterComponent={(
            // Under cards alone the block stands off them as the blocks stand off each other.
            <View style={{ gap: 8, marginTop: shown.rows.length === 0 && shown.cards.length > 0 ? 8 : 0 }}>
              {shown.rows.length > 0 ? <HistoryFoot /> : null}
              {shown.none === 'ever' ? (
                // Not one order, ever: V1's empty list, and its way to the menu.
                <Tile>
                  <T kind="muted">{t('noOrdersYet')}</T>
                  <Button label={t('orderFood')} onPress={() => router.push('/menu')} />
                </Tile>
              ) : shown.earlier !== 'whole' ? (
                // What was read does not reach back to the first order: how far it does, and the way on.
                <Tile style={{ gap: 8 }}>
                  {shown.none === 'here' ? <T kind="muted">{t('noOrdersHere')}</T> : null}
                  <T kind="small">{shown.period}</T>
                  {shown.earlier === 'more' ? (
                    <>
                      {failed ? <T kind="muted" accessibilityRole="alert">{t('earlierOrdersFailed')}</T> : null}
                      <Button
                        kind="outline" label={waiting ? t(slow ? 'slowNetwork' : 'loading') : t('earlierOrders')} busy={waiting}
                        onPress={failed ? again : earlier}
                      />
                    </>
                  ) : <T kind="small">{t('ordersNoFurther')}</T>}
                </Tile>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}
