// 14 · Хоолны цэс — the restaurant's menu, over the whole phone with no
// bottom bar. Blocks, top to bottom (design canvas, 14): whose game the food
// is for, where the member has a game to name; the search field; the
// categories; the dishes of the one that is open, each with its «+»; and,
// held at the bottom edge once something is in the cart, what the cart comes
// to and «Захиалах», which leads to the checkout (14b).
//
// It is V1's page (src/app.js, renderFoodOrder) by the rules both follow
// (@ubgolf/core/food-order). Nothing is written here: the menu and the games
// are only read, and the cart is kept in the app's memory (cart-store). A
// visit to the menu starts with nothing in it, as V1's does.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isKey } from '@ubgolf/core/matchplay';
import { Named, PickField } from '../create/parts';
import { onMenu } from '../data/food';
import { onGames, type Game } from '../data/games';
import { useSession } from '../data/use-session';
import { V1_URL } from '../data/web';
import { getLang, t } from '../i18n';
import { money } from '../i18n/money';
import { color } from '../theme/tokens';
import { ChevronDownIcon } from '../ui/icons';
import { Button, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { addToCart, startCart, takeFromCart } from './cart-store';
import { cartTitle, dishesOf, gameField, menuPage, type DishRow } from './food-model';
import { CartBar, CategoryTabs, DishLine, SearchField, TopBar } from './food-parts';
import { ListSheet } from './food-sheets';
import { useCart } from './use-cart';

// Under this width a dish's picture is drawn smaller, so that its name keeps
// room beside «−  1  +» (the design is 390 wide).
const NARROW_UNDER = 350;

/** What menu/ answered, and to which asking: an answer to an earlier one is not shown. */
type MenuRead = { of: number; raw: unknown; failed: boolean };

const Rule = () => <View style={s.ruleBox}><View style={s.rule} /></View>;

export default function MenuScreen() {
  const params = useLocalSearchParams<{ game?: string }>();
  // The game whose page the menu was opened from, when the address names one.
  const handed = typeof params.game === 'string' && isKey(params.game) ? params.game : null;
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  const now = useMinute();
  const cart = useCart(memberId);
  const lang = getLang();

  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<MenuRead | null>(null);
  const [games, setGames] = useState<Game[] | null>(null);
  // The tab that was pressed: a category, null for «Бүгд», undefined before any was.
  const [category, setCategory] = useState<string | null | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [focused, setFocused] = useState(false);
  const [gameId, setGameId] = useState<string | null>(handed);
  const [picking, setPicking] = useState(false);
  const list = useRef<FlatList<DishRow>>(null);
  const left = useRef(false);
  const going = useRef(false);

  // A visit to the menu starts with nothing in the cart.
  useEffect(() => { startCart(memberId); }, [memberId]);
  useEffect(() => onMenu(
    raw => setRead({ of: attempt, raw, failed: false }),
    () => setRead({ of: attempt, raw: null, failed: true }),
  ), [attempt]);
  useEffect(() => onGames(setGames), []);
  // Back from the checkout, «Захиалах» can be pressed again.
  useFocusEffect(useCallback(() => { going.current = false; }, []));

  const answer = read && read.of === attempt ? read : null;
  const slow = useSlow(answer === null, attempt);
  const dishes = useMemo(() => (answer && !answer.failed ? dishesOf(answer.raw) : null), [answer]);
  const page = useMemo(
    () => (dishes ? menuPage({ dishes, category, search, cart, now, lang, site: V1_URL, t }) : null),
    [dishes, category, search, cart, now, lang],
  );
  const field = useMemo(
    () => gameField({ games: games || [], memberId, handedId: handed, gameId, now, lang, t }),
    [games, memberId, handed, gameId, now, lang],
  );
  // Until the games are read, the game the address names is taken at its word.
  const forGame = games === null ? gameId : field.chosen;

  const add = useCallback((id: string) => {
    const dish = dishes?.find(d => d.id === id);
    if (dish) addToCart(memberId, dish);
  }, [dishes, memberId]);
  const take = useCallback((id: string) => takeFromCart(memberId, id), [memberId]);

  const toTop = () => list.current?.scrollToOffset({ offset: 0, animated: false });
  const chooseTab = (key: string | null) => {
    // A tab shows its own dishes: what was being searched for is let go of.
    setCategory(key);
    setSearch('');
    toTop();
  };
  const onSearch = (text: string) => {
    setSearch(text);
    toTop();
  };

  const back = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace('/club');
  };
  const toCheckout = () => {
    if (going.current) return;
    going.current = true;
    Keyboard.dismiss();
    router.push({ pathname: '/checkout', params: forGame ? { game: forGame } : {} });
  };

  if (!member) return null;

  // While a dish is looked for, the room over the list is the list's: the game's field steps aside.
  const searching = focused || search.trim() !== '';

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('foodMenu')} onBack={back} />
      {!page ? (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {answer?.failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('foodMenuFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
              </>
            ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : page.state === 'none' ? (
        <View style={{ paddingTop: 8 }}><Tile><T kind="muted">{t('foodNoMenu')}</T></Tile></View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {field.shown && !searching ? (
            <View style={s.game}>
              <Named label={t('chooseGameForOrder')}>
                <PickField
                  label={t('chooseGameForOrder')} value={field.value} icon={<ChevronDownIcon size={20} color={color.muted} />}
                  onPress={() => setPicking(true)}
                />
              </Named>
            </View>
          ) : null}
          <View style={s.search}>
            <SearchField value={search} onChange={onSearch} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
          </View>
          <CategoryTabs tabs={page.tabs} onChoose={chooseTab} />
          <FlatList
            ref={list} style={{ flex: 1 }} data={page.rows} keyExtractor={row => row.id}
            renderItem={({ item }) => <DishLine row={item} narrow={narrow} onAdd={add} onTake={take} />}
            ItemSeparatorComponent={Rule}
            ListHeaderComponent={page.rows.length ? <View style={s.edgeTop} /> : undefined}
            ListFooterComponent={page.rows.length ? <View style={s.edgeBottom} /> : undefined}
            ListEmptyComponent={<Tile><T kind="muted">{t('foodNoResults')}</T></Tile>}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 + (page.cart.count > 0 ? 0 : insets.bottom) }}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={8}
          />
          {page.cart.count > 0 ? (
            <CartBar
              title={cartTitle(page.cart.count, t)} total={money(page.cart.total)} label={t('placeOrder')} bottom={insets.bottom}
              onPress={toCheckout}
            />
          ) : null}
        </KeyboardAvoidingView>
      )}

      <Overlay onClose={() => setPicking(false)}>
        {picking ? (
          <ListSheet
            title={t('chooseGameForOrder')} rows={field.choices}
            onPick={(i) => { setGameId(field.choices[i]?.id ?? null); setPicking(false); }}
            onClose={() => setPicking(false)}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  game: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16, paddingVertical: 10 },
  search: { backgroundColor: color.tile, paddingHorizontal: 16, paddingTop: 10 },
  // The dishes stand in one white block: its two edges, and a line between one dish and the next.
  edgeTop: { height: 5, backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line },
  edgeBottom: { height: 5, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  ruleBox: { backgroundColor: color.tile, paddingHorizontal: 16 },
  rule: { height: 1, backgroundColor: color.line },
});
