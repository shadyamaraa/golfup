// «Меню» (#/menu, an admin's): V1's admin menu tab in the console
// (src/model/food-menu.ts says what the two places hold and what a change
// writes). The restaurant's tables stand first, a short list with a field to
// add one; under them the dishes as the members' menu has them: under their
// categories, in the menu's order, the switched-off ones among them.
// «+ Зүйл нэмэх» or «Засах» opens a dish's form on the right. Both places
// are read once when the page opens and again at «Шинэчлэх».
//
// This page WRITES: the member site and the app read both places whenever a
// member opens the menu. A change is stored only where the record is still
// as the page read it; where somebody changed it meanwhile nothing is
// stored, and the page shows what stands there now.
//
// With no connection the database neither answers nor refuses: a read and a
// write wait for it (src/data/change.ts), and the page says so once it has
// waited a while.
import { useEffect, useId, useRef, useState } from 'react';
import { changeDish, changeTable, readMenu, type Changed } from '../data/food-menu';
import { t, type Key } from '../i18n';
import {
  MOST_LABEL, MOST_LISTED, MOST_NAME, MOST_TABLES, MOST_TEXT,
  categoriesNamed, dishDraft, dishForm, dishKey, dishRecord, dishSrc, menuFull, menuOf, priceWords, soundAddress, tableDraft, tableKey, tableRecord, tablesFull, tablesOf,
  typedPrice,
  type Dish, type DishDraft, type DishError, type DishForm, type Table, type TableError,
} from '../model/food-menu';
import { found } from '../model/list';
import { MOST_ADDRESS, ifSeen, withItem } from '../model/news';
import { shown } from '../model/schedule';
import { clockUB } from '../model/stats';
import { Dialog } from '../ui/dialog';
import { SETTLE_MS, SLOW_MS, Thumb, held, keyboardAt, useFocusOn, useSettled } from '../ui/write';

/** The two places as the database had them, and when. */
type Read = { menu: unknown; tables: unknown; at: number };
type Place = 'dishes' | 'tables';
/** A write: which of the two places, what it does, and the record's key. */
type Doing = { on: Place; what: 'save' | 'delete'; key: string };
/** What the last write came to: stored, refused, or left alone because the record had been changed meanwhile. */
type Said = { doing: Doing; came: 'stored' | 'refused' | 'changed' };
/** The dish in the form: an old one by its key, or a new one. `from` is the button that opened it. */
type Editing = { key: string | null; from: string };
/** The record it asks about before deleting it. */
type Asking = { on: Place; key: string };

const ERR: Record<DishError, Key> = { name: 'errName', nameEn: 'errTooLong', price: 'errPrice', category: 'errTooLong', picture: 'errPicture', description: 'errTooLong' };
/** The field a kind of refusal is about. */
const FIELD: Record<DishError, keyof DishForm> = { name: 'name', nameEn: 'nameEn', price: 'price', category: 'category', picture: 'image', description: 'description' };

export function FoodMenuPage() {
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(true);
  // Could not be read the last time it was asked for: nothing can be changed until it is asked for again.
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<Doing | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  // How many tables this page has added: the field to add one starts again after each.
  const [added, setAdded] = useState(0);
  // The answer that counts is the last one asked for, while the page is open.
  const asked = useRef(0);
  const id = useId();
  const addId = `${id}-add`;
  const tableId = `${id}-table`;
  const editIdOf = (key: string) => `${id}-edit-${encodeURIComponent(key)}`;
  const deleteIdOf = (key: string) => `${id}-delete-${encodeURIComponent(key)}`;
  const focusOn = useFocusOn();

  const load = () => {
    const mine = ++asked.current;
    setReading(true);
    setFailed(false);
    setSaid(null);
    setEditing(null);
    setAsking(null);
    readMenu().then(
      (now) => {
        if (mine !== asked.current) return;
        setRead({ ...now, at: Date.now() });
        setReading(false);
      },
      () => {
        if (mine !== asked.current) return;
        setFailed(true);
        setReading(false);
      },
    );
  };
  useEffect(() => { load(); return () => { asked.current += 1; }; }, []);

  // One thing at a time: no write while the places are being read or another write is on its way.
  const taken = reading || writing !== null;
  const locked = taken || failed;
  // No answer for a while: there is most likely no connection.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!taken) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [taken]);

  /**
   * One write: `ask` asks the database, what stands there afterwards goes
   * into the page's copy, and `then` does what the answer calls for. It is
   * told whether the change went in, and whether the keyboard is still where
   * it stood when the change was asked for (`still`): it is moved only then,
   * not away from where somebody has gone on to type. A refusal changes
   * nothing: a form stays as it was filled in, and a question stays open.
   */
  const write = (doing: Doing, ask: () => Promise<Changed>, then: (stored: boolean, still: boolean) => void) => {
    if (locked || !read) return;
    const mine = ++asked.current;
    const still = keyboardAt();
    setWriting(doing);
    setSaid(null);
    ask().then(
      (answer) => {
        if (mine !== asked.current) return;
        // Stored or not, what the server holds now is what the page shows.
        setRead(r => (r ? (doing.on === 'dishes' ? { ...r, menu: withItem(r.menu, doing.key, answer.value) } : { ...r, tables: withItem(r.tables, doing.key, answer.value) }) : r));
        setWriting(null);
        setSaid({ doing, came: answer.stored ? 'stored' : 'changed' });
        then(answer.stored, still());
      },
      () => {
        if (mine !== asked.current) return;
        setWriting(null);
        setSaid({ doing, came: 'refused' });
      },
    );
  };

  const saveDish = (key: string, seen: unknown, draft: DishDraft, now: number) => {
    const next = dishRecord(key, draft, seen, now);
    const from = editing?.from ?? addId;
    write({ on: 'dishes', what: 'save', key }, () => changeDish(key, ifSeen(seen, next)), (stored, still) => {
      // The form closes over the answer either way: what stands there now is in the list.
      setEditing(null);
      if (still) focusOn(stored ? from : addId);
    });
  };
  const deleteDish = (d: Dish) => write({ on: 'dishes', what: 'delete', key: d.key }, () => changeDish(d.key, ifSeen(d.raw, null)), (_stored, still) => {
    setAsking(null);
    // A form that was open on this dish is a form on what is not there any more, or is another record now.
    setEditing(e => (e?.key === d.key ? null : e));
    if (still) focusOn(addId);
  });
  // A table that was refused stored nothing (src/data/transact.ts sees to a connection that dropped), so each try is a record of its own.
  const addTable = (key: string, label: string, now: number) => write({ on: 'tables', what: 'save', key }, () => changeTable(key, ifSeen(null, tableRecord(key, label, now))), (_stored, still) => {
    setAdded(n => n + 1);
    if (still) focusOn(tableId);
  });
  const deleteTable = (tb: Table) => write({ on: 'tables', what: 'delete', key: tb.key }, () => changeTable(tb.key, ifSeen(tb.raw, null)), (_stored, still) => {
    setAsking(null);
    if (still) focusOn(tableId);
  });

  const menu = read ? menuOf(read.menu) : null;
  const tables = read ? tablesOf(read.tables) : null;
  const rows = menu ? menu.groups.flatMap(g => g.dishes) : [];
  // What is typed to find a dish: the categories with the dishes it is found in, in the menu's own order.
  const [query, setQuery] = useState('');
  const groups = menu ? menu.groups.map(g => ({ ...g, dishes: g.dishes.filter(d => found(query, d.name, d.nameEn, g.category)) })).filter(g => g.dishes.length > 0) : [];
  const one = editing?.key != null ? rows.find(d => d.key === editing.key) ?? null : null;
  // The form that is open: a new dish's, or that of a dish the list still has.
  const form = editing && read && !failed && (editing.key === null || one) ? editing : null;
  const on = (place: Place) => (said?.doing.on === place ? said : null);
  const open = (key: string | null, from: string) => { setEditing({ key, from }); setAsking(null); setSaid(null); };
  const close = () => { if (editing) focusOn(editing.from); setEditing(null); };
  const ask = (to: Asking | null) => { setAsking(to); if (to) setSaid(null); };
  const dishes = on('dishes');
  const saving = writing?.on === 'dishes' && writing.what === 'save';
  // Nothing is added to a menu that holds as many dishes as are read.
  const full = menu !== null && menuFull(menu.total);
  // A save from the form that was refused is said in the form, while it is open.
  const inForm = dishes?.came === 'refused' && dishes.doing.what === 'save' && form !== null;

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head tools">
          <h1 className="title">{t('navMenu')}</h1>
          {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
          <span className="spacer" />
          {/* Reading again starts every form again: not while a dish's form is open. */}
          <button type="button" className="secondary" {...held(taken || form !== null, reading)} onClick={() => { if (!taken) load(); }}>{t('refresh')}</button>
        </div>
        <div className="lead">
          <p className="muted">{t('foodLead')}</p>
          <p className="quiet" role="status">{read && slow ? t(writing ? 'slowSave' : 'slowRead') : ''}</p>
        </div>
        {failed ? <p className="error" role="alert">{t('foodReadFailed')}</p> : null}
        {!read || !menu || !tables ? (failed ? null : <p className="muted" role="status">{t(slow ? 'slowRead' : 'loading')}</p>) : (
          <>
            <TablesCard
              tables={tables.tables} total={tables.total} locked={locked} writing={writing?.on === 'tables' ? writing : null} said={on('tables')}
              asking={asking?.on === 'tables' ? asking.key : null} added={added} inputId={tableId}
              onAdd={addTable} onAsk={key => ask(key === null ? null : { on: 'tables', key })} onDelete={deleteTable}
            />
            <section className="card" aria-labelledby={`${id}-dishes`}>
              <div className="head">
                <h2 id={`${id}-dishes`}>{t('foodDishes')}</h2>
                <span className="count">{t('foodCount', { n: menu.total })}</span>
                <span className="spacer" />
                <span role="status" className="said">{dishes?.came === 'stored' ? t(dishes.doing.what === 'save' ? 'saved' : 'deleted') : ''}</span>
                {/* A full menu takes no more: the button stays where the keyboard can stand on it, and does nothing. */}
                <button id={addId} type="button" disabled={locked} aria-disabled={full || undefined} aria-describedby={full ? `${id}-full` : undefined} onClick={() => { if (!full) open(null, addId); }}>
                  {t('foodAdd')}
                </button>
              </div>
              {dishes?.came === 'changed' ? <p className="error" role="alert">{t('recordChanged')}</p> : null}
              {dishes?.came === 'refused' && !inForm ? <p className="error" role="alert">{t(dishes.doing.what === 'save' ? 'saveFailed' : 'deleteFailed')}</p> : null}
              {menu.total > menu.listed ? <p className="quiet">{t('foodMore', { n: MOST_LISTED, total: menu.total })}</p> : null}
              {full ? <p id={`${id}-full`} className="quiet">{t('foodFull', { n: MOST_LISTED })}</p> : null}
              {rows.some(d => !d.whole) ? <p className="quiet">{t('foodNotWhole')}</p> : null}
              {rows.some(d => !d.keyed) ? <p className="quiet">{t('cannotEdit')}</p> : null}
              {rows.length === 0 ? <p className="muted pad">{t('foodEmpty')}</p> : (
                <>
                <div className="filters">
                  <input type="search" aria-label={t('findInList')} placeholder={t('findInList')} value={query} onChange={e => setQuery(e.target.value)} maxLength={80} />
                </div>
                <div className="scroll sized">
                  <table className="dishes">
                    <thead><tr>
                      <th scope="col"><span className="sr">{t('colPicture')}</span></th><th scope="col">{t('fName')}</th>
                      <th scope="col" className="r">{t('colPrice')}</th><th scope="col"><span className="sr">{t('edit')}</span></th>
                    </tr></thead>
                    {groups.map(g => (
                      <tbody key={g.category}>
                        <tr className="band"><th colSpan={4} scope="rowgroup">{shown(g.category, MOST_NAME)}<span className="count">{g.total}</span></th></tr>
                        {g.dishes.map((d) => {
                          const src = dishSrc(d.image);
                          const name = d.name ? shown(d.name, MOST_NAME) : t('foodNoName');
                          const deleting = writing?.on === 'dishes' && writing.what === 'delete' && writing.key === d.key;
                          return (
                            <tr key={d.key} className={[form?.key === d.key ? 'on' : '', d.available ? '' : 'off'].filter(Boolean).join(' ') || undefined}>
                              <td className="thumb">{src ? <Thumb key={src} src={src} /> : <span className="no-picture" />}</td>
                              <td>
                                <span className={d.name ? 'words line strong' : 'words line quiet'}>
                                  {name}
                                  {d.popular ? <span className="badge ok">{t('badgePopular')}</span> : null}
                                  {d.available ? null : <span className="badge hold">{t('badgeOffMenu')}</span>}
                                  {d.weekdayOnly ? <span className="badge">{t('badgeWeekdays')}</span> : null}
                                  {d.whole ? null : <span className="badge warn">{t('badgeNotWhole')}</span>}
                                </span>
                                {d.nameEn && d.nameEn !== d.name ? <span className="words quiet">{shown(d.nameEn, MOST_NAME)}</span> : null}
                              </td>
                              <td className="num r">{d.price !== null ? priceWords(d.price) : '—'}</td>
                              <td className="act">
                                {asking?.on === 'dishes' && asking.key === d.key ? (
                                  <span className="ask">
                                    <button type="button" className="danger" {...held(locked, deleting)} aria-label={`${name}: ${t('deleteConfirm')}`} onClick={() => deleteDish(d)}>
                                      {deleting ? t('deleting') : t('deleteConfirm')}
                                    </button>
                                    <button type="button" className="secondary" autoFocus disabled={deleting} onClick={() => { ask(null); focusOn(deleteIdOf(d.key)); }}>{t('cancel')}</button>
                                  </span>
                                ) : (
                                  <span className="ask">
                                    {/* A dish is changed only at a key such as the console itself makes. */}
                                    {d.keyed ? <button id={editIdOf(d.key)} type="button" className="secondary" disabled={locked} aria-label={`${name}: ${t('edit')}`} onClick={() => open(d.key, editIdOf(d.key))}>{t('edit')}</button> : null}
                                    <button id={deleteIdOf(d.key)} type="button" className="danger-outline" disabled={locked} aria-label={`${name}: ${t('delete')}`} onClick={() => ask({ on: 'dishes', key: d.key })}>{t('delete')}</button>
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    ))}
                  </table>
                  {groups.length === 0 ? <p className="muted pad">{t('nothingFound')}</p> : null}
                </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
      {form && menu ? (
        <Dialog label={one ? t('foodEditTitle') : t('foodAddTitle')} onClose={saving ? null : close}>
          <DishPanel
            key={form.key ?? ''} dish={one} categories={categoriesNamed(menu)} locked={locked} saving={saving} slow={slow} failed={inForm}
            onClose={close} onSave={saveDish}
          />
        </Dialog>
      ) : null}
    </div>
  );
}

function TablesCard({ tables, total, locked, writing, said, asking, added, inputId, onAdd, onAsk, onDelete }: {
  tables: Table[]; total: number; locked: boolean; writing: Doing | null; said: Said | null; asking: string | null; added: number; inputId: string;
  onAdd: (key: string, label: string, now: number) => void; onAsk: (key: string | null) => void; onDelete: (tb: Table) => void;
}) {
  const id = useId();
  const focusOn = useFocusOn();
  // Nothing is added to as many tables as are read.
  const full = tablesFull(total);
  return (
    <section className="card" aria-labelledby={`${id}-title`}>
      <div className="head">
        <h2 id={`${id}-title`}>{t('tableManage')}</h2>
        <span className="count">{t('tableCount', { n: total })}</span>
        <span className="spacer" />
        <span role="status" className="said">{said?.came === 'stored' ? t(said.doing.what === 'save' ? 'saved' : 'deleted') : ''}</span>
      </div>
      <p className="muted">{t('tableLead')}</p>
      {said?.came === 'changed' ? <p className="error" role="alert">{t('recordChanged')}</p> : null}
      {said?.came === 'refused' ? <p className="error" role="alert">{t(said.doing.what === 'save' ? 'saveFailed' : 'deleteFailed')}</p> : null}
      {total > tables.length ? <p className="quiet">{t('tableMore', { n: MOST_TABLES, total })}</p> : null}
      {full ? <p id={`${inputId}-full`} className="quiet">{t('tableFull', { n: MOST_TABLES })}</p> : null}
      {tables.some(tb => !tb.whole) ? <p className="quiet">{t('tableNotWhole')}</p> : null}
      {tables.length === 0 ? <p className="muted pad">{t('tableEmpty')}</p> : (
        <ul className="tables">
          {tables.map((tb, i) => {
            const label = tb.label ? shown(tb.label, MOST_LABEL) : t('foodNoName');
            const deleteId = `${id}-delete-${i}`;
            const deleting = writing?.what === 'delete' && writing.key === tb.key;
            return (
              <li key={tb.key} className="picked">
                <span className={tb.label ? 'strong' : 'quiet'}>{label}</span>
                {tb.whole ? null : <span className="badge warn">{t('badgeNotWhole')}</span>}
                {asking === tb.key ? (
                  <span className="ask">
                    <button type="button" className="danger" {...held(locked, deleting)} aria-label={`${label}: ${t('deleteConfirm')}`} onClick={() => onDelete(tb)}>
                      {deleting ? t('deleting') : t('deleteConfirm')}
                    </button>
                    <button type="button" className="secondary" autoFocus disabled={deleting} onClick={() => { onAsk(null); focusOn(deleteId); }}>{t('cancel')}</button>
                  </span>
                ) : <button id={deleteId} type="button" className="danger-outline" disabled={locked} aria-label={`${label}: ${t('delete')}`} onClick={() => onAsk(tb.key)}>{t('delete')}</button>}
              </li>
            );
          })}
        </ul>
      )}
      <TableAdd key={added} inputId={inputId} tables={tables} locked={locked} full={full} saving={writing?.what === 'save'} onAdd={onAdd} />
    </section>
  );
}

/**
 * The field a table is added with. It starts again, empty, after each table
 * that was added. While the tables are as many as are read (`full`) it takes
 * nothing: the field and the button stay where the keyboard can stand on
 * them, and do nothing.
 */
function TableAdd({ inputId, tables, locked, full, saving, onAdd }: {
  inputId: string; tables: Table[]; locked: boolean; full: boolean; saving: boolean; onAdd: (key: string, label: string, now: number) => void;
}) {
  const [label, setLabel] = useState('');
  const [refused, setRefused] = useState<TableError | null>(null);
  const focusOn = useFocusOn();
  const submit = () => {
    if (locked || full) return;
    const d = tableDraft(label, tables);
    if (!d.ok) { setRefused(d.errors[0]); focusOn(inputId); return; }
    setRefused(null);
    const now = Date.now();
    onAdd(tableKey(now, Math.random()), d.value, now);
  };
  return (
    <form className="table-add" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label>
        {t('tableName')}
        <input
          id={inputId} value={label} onChange={(e) => { setLabel(e.target.value); setRefused(null); }} maxLength={MOST_LABEL} autoComplete="off" readOnly={full}
          aria-invalid={refused !== null || undefined} aria-describedby={refused !== null ? `${inputId}-wrong` : full ? `${inputId}-full` : undefined}
        />
      </label>
      <button type="submit" {...held(locked, saving)} aria-disabled={saving || full || undefined}>{saving ? t('saving') : t('tableAdd')}</button>
      {refused !== null ? <span id={`${inputId}-wrong`} className="error">{t(refused === 'taken' ? 'errTableTaken' : 'errTableLabel')}</span> : null}
    </form>
  );
}

/** A dish's picture under its address, as small as V1's form shows it. */
function Preview({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="error" role="status">{t('pictureNotShown')}</span>;
  return <img className="dish-preview" src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
}

function DishPanel({ dish, categories, locked, saving, slow, failed, onClose, onSave }: {
  dish: Dish | null; categories: string[]; locked: boolean; saving: boolean; slow: boolean; failed: boolean;
  onClose: () => void; onSave: (key: string, seen: unknown, draft: DishDraft, now: number) => void;
}) {
  const [form, setForm] = useState<DishForm>(() => dishForm(dish));
  const [refused, setRefused] = useState<DishError[]>([]);
  // A new dish's key and moment are made at its first save and kept: saving again asks for the same record, not a second one.
  const made = useRef<{ key: string; now: number } | null>(null);
  const id = useId();
  const focusOn = useFocusOn();
  // A field that is being put right does not go on saying what the last save found.
  const set = (patch: Partial<DishForm>) => { setForm(f => ({ ...f, ...patch })); setRefused(r => r.filter(k => !(FIELD[k] in patch))); };
  const address = useSettled(form.image.trim(), SETTLE_MS);
  const src = dishSrc(address);
  const price = typedPrice(form.price);
  const submit = () => {
    if (locked) return;
    const d = dishDraft(form);
    if (!d.ok) { setRefused(d.errors); focusOn(`${id}-${d.errors[0]}`); return; }
    setRefused([]);
    const now = Date.now();
    if (dish) { onSave(dish.key, dish.raw, d.value, now); return; }
    made.current ??= { key: dishKey(now, Math.random()), now };
    onSave(made.current.key, null, d.value, made.current.now);
  };
  /** What a field says is wrong with it: what the last save was refused for, and, before any save, an address that has stood still and is no address. */
  const wrong = (kind: DishError, live = false) => (refused.includes(kind) || live ? <span className="error">{t(ERR[kind])}</span> : null);
  const heading = dish ? t('foodEditTitle') : t('foodAddTitle');
  const pictureWrong = wrong('picture', address !== '' && !soundAddress(address));
  const priceWrong = refused.includes('price');

  return (
    <aside className="aside" aria-label={heading}>
      <div className="aside-head">
        <h2>{heading}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label>
          {t('itemName')}
          <input id={`${id}-name`} value={form.name} onChange={e => set({ name: e.target.value })} maxLength={MOST_NAME} autoComplete="off" autoFocus aria-invalid={refused.includes('name') || undefined} />
          {wrong('name')}
        </label>
        <label>
          {t('itemNameEn')}
          <input id={`${id}-nameEn`} value={form.nameEn} onChange={e => set({ nameEn: e.target.value })} maxLength={MOST_NAME} autoComplete="off" aria-invalid={refused.includes('nameEn') || undefined} />
          {wrong('nameEn')}
        </label>
        <div className="row">
          <div className="field price">
            <label>
              {t('itemPrice')}
              <input
                id={`${id}-price`} value={form.price} onChange={e => set({ price: e.target.value })} maxLength={8} inputMode="numeric" autoComplete="off"
                aria-invalid={priceWrong || undefined} aria-describedby={priceWrong ? `${id}-price-reads ${id}-price-wrong` : `${id}-price-reads`}
              />
            </label>
            <span id={`${id}-price-reads`} className="quiet hint">{price !== null ? priceWords(price) : ''}</span>
          </div>
          <div className="field">
            <label>
              {t('itemCategory')}
              <input
                id={`${id}-category`} value={form.category} onChange={e => set({ category: e.target.value })} maxLength={MOST_NAME} autoComplete="off" list={`${id}-categories`}
                aria-invalid={refused.includes('category') || undefined} aria-describedby={`${id}-category-hint`}
              />
              {wrong('category')}
            </label>
            <span id={`${id}-category-hint`} className="quiet hint">{t('itemCategoryHint')}</span>
          </div>
          <datalist id={`${id}-categories`}>{categories.map(c => <option key={c} value={c} />)}</datalist>
        </div>
        {priceWrong ? <span id={`${id}-price-wrong`} className="error">{t(ERR.price)}</span> : null}
        <div className="field">
          <label>
            {t('imageUrl')}
            <input
              id={`${id}-picture`} value={form.image} onChange={e => set({ image: e.target.value })} maxLength={MOST_ADDRESS} inputMode="url" autoComplete="off" spellCheck={false}
              placeholder="https://" aria-invalid={pictureWrong !== null || undefined}
            />
            {pictureWrong}
          </label>
          {src ? <Preview key={src} src={src} /> : null}
        </div>
        <label>
          {t('itemDescription')}
          <textarea id={`${id}-description`} rows={3} value={form.description} onChange={e => set({ description: e.target.value })} maxLength={MOST_TEXT} placeholder={t('itemDescPlaceholder')} aria-invalid={refused.includes('description') || undefined} />
          {wrong('description')}
        </label>
        <label className="check"><input className="switch" type="checkbox" checked={form.popular} onChange={e => set({ popular: e.target.checked })} />{t('itemPopular')}</label>
        <div className="field">
          <label className="check">
            <input className="switch" type="checkbox" checked={form.available} onChange={e => set({ available: e.target.checked })} aria-describedby={`${id}-available`} />{t('itemAvailable')}
          </label>
          <span id={`${id}-available`} className="quiet">{t('itemAvailableHint')}</span>
        </div>
        {dish?.weekdayOnly ? <p className="quiet">{t('itemWeekdays')}</p> : null}
        <div className="aside-foot">
          {failed ? <p className="error" role="alert">{t('saveFailed')}</p> : null}
          {saving && slow ? <p className="quiet">{t('slowSave')}</p> : null}
          <button type="submit" {...held(locked, saving)}>{saving ? t('saving') : t('save')}</button>
          <button type="button" className="secondary" disabled={saving} onClick={onClose}>{t('cancel')}</button>
        </div>
      </form>
    </aside>
  );
}
