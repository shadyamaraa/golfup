// 14b · Сагс ба төлбөр — the step between the menu and the kitchen, over the
// whole phone with no bottom bar. Blocks, top to bottom (design canvas, 14b):
// the cart read back with what it comes to, and «Засах» back to the menu; who
// the order is for; where the food is brought; when it is wanted; how it is
// paid; a note for the kitchen; and, held at the bottom edge, «Болих» and
// «Захиалах».
//
// It is V1's page (src/app.js, renderCheckout) by the rules both follow
// (@ubgolf/core/food-order). An order is paid at the clubhouse: paying it by
// QPay is switched off in V1 too, so «QPay» is drawn and cannot be chosen.
//
// Pressing «Захиалах» is real. The order is saved where V1 saves one, as
// paid at the clubhouse, so the kitchen has it at once: its own app sounds
// for it and the cooks start on it. Nothing is written before that press —
// the menu and the tables are only read — and the press writes once: a
// phone with no connection is told so and sends nothing.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ORDER_TEXT, customerOf, newOrder, newOrderId } from '@ubgolf/core/food-order';
import { isKey } from '@ubgolf/core/matchplay';
import { Choice, Choices, MainButton, Named, PickField, SideButton, Trouble } from '../create/parts';
import { connectedWithin } from '../data/connection';
import { onMenu, onTables, saveOrder, type OrderRecord } from '../data/food';
import { useSession } from '../data/use-session';
import { getLang, t } from '../i18n';
import { money } from '../i18n/money';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronDownIcon, ClockIcon } from '../ui/icons';
import { Button, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Overlay } from '../ui/sheet';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { startCart } from './cart-store';
import {
  PLACE_KEY, cartTitle, checkoutPage, dishesOf, newForm, pickupLabel, problemText, tablesOf, type OrderForm, type Place, type SummaryLine,
} from './food-model';
import { Summary, TopBar } from './food-parts';
import { ListSheet, PickupSheet } from './food-sheets';
import { useCart } from './use-cart';

// Under this width «Захиалах · 67,800₮» does not fit beside «Болих»: the two
// buttons stand one over the other (the design is 390 wide).
const NARROW_UNDER = 350;

/** What a place of the database answered, and to which asking. */
type Read = { of: number; raw: unknown; failed: boolean };
/** An order that was taken, as the screen reads it back. */
type Sent = { id: string; title: string; lines: SummaryLine[]; total: string; where: string; when: string };

export default function CheckoutScreen() {
  const params = useLocalSearchParams<{ game?: string }>();
  // The game the order is for, as the menu handed it over.
  const gameId = typeof params.game === 'string' && isKey(params.game) ? params.game : null;
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  const now = useMinute();
  const cart = useCart(memberId);
  const lang = getLang();

  const [attempt, setAttempt] = useState(0);
  const [menu, setMenu] = useState<Read | null>(null);
  const [tables, setTables] = useState<Read | null>(null);
  const [form, setForm] = useState<OrderForm>(() => newForm(customerOf(member)));
  const [over, setOver] = useState<'table' | 'time' | null>(null);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  // Each press of «Захиалах» is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy && !sent, run);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  // The key the order goes under: made at the first press and kept, so that a press after a refusal is the same order.
  const orderId = useRef<string | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    const offMenu = onMenu(raw => setMenu({ of: attempt, raw, failed: false }), () => setMenu({ of: attempt, raw: null, failed: true }));
    const offTables = onTables(raw => setTables({ of: attempt, raw, failed: false }), () => setTables({ of: attempt, raw: null, failed: true }));
    return () => { offMenu(); offTables(); };
  }, [attempt]);

  // The order is with the kitchen: the cart has done its work.
  useEffect(() => { if (sent) startCart(memberId); }, [sent, memberId]);
  // Left while its order was on its way: the cart is emptied once the step
  // is off the screen, so that it does not go blank on its way out.
  const gone = useRef(false);
  useEffect(() => () => { if (gone.current) startCart(memberId); }, [memberId]);

  const menuNow = menu && menu.of === attempt ? menu : null;
  const tablesNow = tables && tables.of === attempt ? tables : null;
  const failed = !!menuNow?.failed || !!tablesNow?.failed;
  const slowRead = useSlow(!failed && (!menuNow || !tablesNow), attempt);
  const dishes = useMemo(() => (menuNow && !menuNow.failed ? dishesOf(menuNow.raw) : null), [menuNow]);
  const tableList = useMemo(() => (tablesNow && !tablesNow.failed ? tablesOf(tablesNow.raw) : null), [tablesNow]);
  const page = useMemo(
    () => (dishes && tableList ? checkoutPage({ dishes, tables: tableList, cart, form, now, lang }) : null),
    [dishes, tableList, cart, form, now, lang],
  );

  const menuPath = { pathname: '/menu', params: gameId ? { game: gameId } : {} } as const;
  /** Back to the menu, the cart as it is. */
  const toMenu = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace(menuPath);
  };
  /** Out of ordering altogether, the menu under this step with it: to wherever the menu was opened from. */
  const leave = () => {
    if (left.current) return;
    left.current = true;
    if (router.canDismiss()) router.dismiss(2); else router.replace('/club');
  };
  /** Out of ordering, and on to the member's orders (15), where the order just made is on its way. */
  const toOrders = () => {
    if (left.current) return;
    left.current = true;
    if (router.canDismiss()) {
      router.dismiss(2);
      router.push('/club/orders', { withAnchor: true });
    } else {
      router.replace('/club/orders');
    }
  };

  // With nothing in the cart there is nothing to check out: the menu is where a cart is filled (V1: the same).
  const nothing = cart.length === 0 && !sent;
  useEffect(() => {
    if (!nothing || sending.current || left.current) return;
    left.current = true;
    router.replace({ pathname: '/menu', params: gameId ? { game: gameId } : {} });
  }, [nothing, gameId, router]);

  const back = () => {
    if (sent) { leave(); return; }
    if (!busy) { toMenu(); return; }
    // An order on its way is made whatever the member does next. Once it is
    // slow they may leave the step — which the button then calls closing it,
    // not «Болих»: nothing is taken back, and the cart has done its work.
    if (slow) { gone.current = true; leave(); }
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const change = (part: Partial<OrderForm>) => {
    setForm(f => ({ ...f, ...part }));
    setTrouble(null);
  };

  const submit = async () => {
    if (sending.current || !member || !dishes || !tableList) return;
    // What the press sends is what the screen would show at that moment: the clock is asked again.
    const at = Date.now();
    const pressed = checkoutPage({ dishes, tables: tableList, cart, form, now: at, lang });
    if (pressed.problem) { setTrouble(problemText(pressed.problem, t)); return; }
    Keyboard.dismiss();
    sending.current = true;
    let done = false;
    setTrouble(null);
    setRun(r => r + 1);
    setBusy(true);
    try {
      // A write made with no connection waits for one, and is made whenever it
      // is back: an order nobody is waiting for by then. So none is made.
      if (!(await connectedWithin())) {
        if (alive.current) setTrouble(t('offlineError'));
        return;
      }
      const id = orderId.current ?? (orderId.current = newOrderId(at));
      await saveOrder(newOrder({ id, now: at, memberId: member.id, gameId, lines: pressed.sent, form: pressed.form }) as OrderRecord);
      done = true;
      if (!alive.current) return;
      const table = pressed.tables.find(choice => choice.on);
      setSent({
        id,
        title: cartTitle(pressed.count, t),
        lines: pressed.lines.filter(line => !line.out),
        total: money(pressed.total),
        where: pressed.place === 'table' && table ? `${t(PLACE_KEY.table)} · ${table.label}` : t(PLACE_KEY[pressed.place]),
        when: pressed.form.pickup === 'scheduled' ? pickupLabel(pressed.form.pickupTime, at, lang, t) : t('pickupAsap'),
      });
    } catch {
      // The database refused the order: nothing was saved.
      if (alive.current) setTrouble(t('orderNotSent'));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = <TopBar title={t('orderSummary')} onBack={back} backOff={busy && !slow && !sent} />;

  if (sent) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {/* The way out is «Хаах»: a swipe would lead back to a menu with an empty cart. */}
        <Stack.Screen options={{ gestureEnabled: false }} />
        {header}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
          <View accessibilityLiveRegion="polite">
            {/* Yellow: the order waits on the member — to be met where it is brought, and paid for. */}
            <Tile tone="ask" title={t('orderPlaced')} style={{ gap: 4 }}>
              <T>{`${sent.where} · ${sent.when}`}</T>
              <T kind="muted">{t('orderPayAtClubhouse')}</T>
            </Tile>
          </View>
          <Summary title={sent.title} lines={sent.lines} total={sent.total} />
          <Tile style={s.rows}>
            <NavRow first title={t('myOrders')} onPress={toOrders} />
          </Tile>
        </ScrollView>
        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          <MainButton label={t('close')} onPress={leave} />
        </View>
      </View>
    );
  }

  if (nothing || !page) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {header}
        {nothing ? null : (
          <View style={{ paddingTop: 8 }}>
            <Tile>
              {failed ? (
                <>
                  <T kind="muted" accessibilityRole="alert">{t('checkoutReadFailed')}</T>
                  <Button kind="outline" label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
                </>
              ) : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
            </Tile>
          </View>
        )}
      </View>
    );
  }

  const place = (key: Place) => (
    <Choice
      key={key} words label={t(PLACE_KEY[key])} on={page.place === key}
      onPress={() => {
        change({ delivery: key });
        // A table is asked for at once: the place alone does not say which.
        if (key === 'table' && !form.tableId) setOver('table');
      }}
    />
  );
  // «Талбай дээр (Маршал)» has a row to itself, as drawn: its words need the width.
  const besides = page.places.filter(key => key !== 'course');
  const table = page.tables.find(choice => choice.on);
  // Nothing in the cart can be sent as the menu stands: the way on is back to the menu.
  const stuck = page.problem === 'empty';
  const main = stuck
    ? <MainButton label={t('toMenu')} onPress={toMenu} />
    : <MainButton sum label={busy ? t('orderSending') : `${t('placeOrder')} · ${money(page.total)}`} onPress={submit} busy={busy} />;
  // «Болих» is 96 px here, as drawn: the price beside it needs the room.
  const side = <SideButton quiet wide={narrow} width={96} label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Summary title={cartTitle(page.count, t)} lines={page.lines} total={money(page.total)} onEdit={busy ? undefined : toMenu} />

          {/* While an order is on its way, what it was made from is not changed. */}
          <View style={[{ gap: 8 }, busy && { opacity: 0.6, pointerEvents: 'none' }]}>
            <View style={s.who}>
              <Named label={t('customerName')} style={s.half}>
                <TextInput
                  style={s.input} value={form.name} onChangeText={name => change({ name })} maxLength={ORDER_TEXT.name}
                  accessibilityLabel={t('customerName')} autoCorrect={false} autoCapitalize="words" returnKeyType="done"
                />
              </Named>
              <Named label={t('customerPhone')} style={s.half}>
                <TextInput
                  style={s.input} value={form.phone} onChangeText={phone => change({ phone })} maxLength={ORDER_TEXT.phone}
                  accessibilityLabel={t('customerPhone')} keyboardType="phone-pad" returnKeyType="done"
                />
              </Named>
            </View>

            <Tile title={t('deliveryLocation')} style={{ gap: 10 }}>
              <View accessibilityRole="radiogroup" accessibilityLabel={t('deliveryLocation')} style={{ gap: 6 }}>
                <View style={s.choices}>{besides.map(place)}</View>
                <View style={s.choices}>{place('course')}</View>
              </View>
              {page.place === 'table' ? (
                <PickField
                  label={t('selectTable')} value={table ? table.label : t('selectTable')} icon={<ChevronDownIcon size={20} color={color.muted} />}
                  onPress={() => setOver('table')}
                />
              ) : null}
            </Tile>

            <Tile title={t('pickupTime')} style={{ gap: 10 }}>
              <Choices label={t('pickupTime')}>
                <Choice words label={t('pickupAsap')} on={form.pickup === 'asap'} onPress={() => change({ pickup: 'asap' })} />
                <Choice
                  words label={t('pickupScheduled')} on={form.pickup === 'scheduled'}
                  onPress={() => {
                    change({ pickup: 'scheduled' });
                    // The time is asked for at once: the choice alone does not say when.
                    if (!form.pickupTime) setOver('time');
                  }}
                />
              </Choices>
              {form.pickup === 'scheduled' ? (
                <PickField
                  label={t('pickupChoose')} value={form.pickupTime ? pickupLabel(form.pickupTime, now, lang, t) : t('pickupChoose')}
                  icon={<ClockIcon size={20} color={color.muted} />} onPress={() => setOver('time')}
                />
              ) : null}
            </Tile>

            {/* An order is paid at the clubhouse until paying it by QPay is switched on. */}
            <Tile title={t('payment')} style={{ gap: 10 }}>
              <Choices label={t('payment')}>
                <Choice words label={t('payClubhouse')} on />
                <Choice words label={t('payQpay')} note={t('payComingSoon')} on={false} disabled />
              </Choices>
            </Tile>

            <Tile title={t('orderNotes')} style={{ gap: 10 }}>
              <TextInput
                style={[s.input, s.notes]} value={form.notes} onChangeText={notes => change({ notes })} multiline textAlignVertical="top"
                placeholder={t('orderNotesPlaceholder')} placeholderTextColor={color.muted} accessibilityLabel={t('orderNotes')}
                maxLength={ORDER_TEXT.notes}
              />
            </Tile>
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {stuck ? <Trouble text={problemText('empty', t)} /> : trouble ? <Trouble text={trouble} /> : null}
          {/* An order that was sent is made, however long it takes: leaving the step then is not taking it back. */}
          {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('orderStillSent')}`}</Text> : null}
          {narrow ? (
            <View style={{ gap: 8 }}>{main}{side}</View>
          ) : (
            <View style={s.buttons}>{side}<View style={{ flex: 1, minWidth: 0 }}>{main}</View></View>
          )}
        </View>
      </KeyboardAvoidingView>

      <Overlay onClose={() => setOver(null)}>
        {over === 'table' ? (
          <ListSheet
            title={t('selectTable')} rows={page.tables}
            onPick={(i) => {
              const chosen = page.tables[i];
              if (chosen) change({ tableId: chosen.id });
              setOver(null);
            }}
            onClose={() => setOver(null)}
          />
        ) : over === 'time' ? (
          <PickupSheet
            now={now} stamp={form.pickupTime}
            onPick={(stamp) => { change({ pickup: 'scheduled', pickupTime: stamp }); setOver(null); }}
            onClose={() => setOver(null)}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  who: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', gap: 10 },
  half: { flex: 1, minWidth: 0 },
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  notes: { height: 72, paddingVertical: 10, lineHeight: 20 },
  choices: { flexDirection: 'row', gap: 6 },
  rows: { paddingVertical: 4, gap: 0 },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
