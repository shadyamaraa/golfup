// «Мэдээ» (#/news, an admin's): V1's admin news tab in the console
// (src/model/news.ts says what the two places hold and what a change
// writes). The sponsor banner stands first, in a form of its own; under it
// the news, the newest first, and «Мэдээ нэмэх» or «Засах» opens an item's
// form on the right. Both places are read once when the page opens and
// again at «Шинэчлэх».
//
// This page WRITES: the member site watches both places, so what is saved
// here shows to members at once, the news on the home page and the banner on
// every page. A change is stored only where the record is still as the page
// read it; where somebody changed it meanwhile nothing is stored, and the
// page shows what stands there now.
//
// With no connection the database neither answers nor refuses: a read and a
// write wait for it (src/data/news.ts), and the page says so once it has
// waited a while.
import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react';
import { changeBrand, changeNewsItem, changeSponsor, readNews, type Changed } from '../data/news';
import { getLang, t, type Key } from '../i18n';
import { momentWords } from '../model/course-map';
import { found, sortedBy } from '../model/list';
import {
  MIDDLE, MOST_ADDRESS, MOST_LISTED, MOST_PICTURE, MOST_TITLE,
  bannerCuts, dragged, ifSeen, newsDraft, newsForm, newsKey, newsOf, newsRecord, overflowOf, pictureForm, pictureSrc,
  soundLink, soundPicture, sponsorCleared, sponsorDraft, sponsorOf, sponsorRecord, uploadKB, withItem,
  MOST_BRAND_NAME, brandDraft, brandOf, type Brand, type BrandDraft,
  type FormError, type NewsDraft, type NewsForm, type NewsItem, type PictureForm, type Sponsor, type SponsorDraft,
} from '../model/news';
import { shown } from '../model/schedule';
import { clockUB } from '../model/stats';
import { Dialog } from '../ui/dialog';
import { SortTh, useSort } from '../ui/list';
import { pictureFromFile } from '../ui/picture';
import { SETTLE_MS, SLOW_MS, Thumb, held, keyboardAt, useFocusOn, useSettled } from '../ui/write';

/** The two places as the database had them, and when; `banner` changes each time the banner's form is to start again from what stands there. */
type Read = { news: unknown; sponsor: unknown; at: number; banner: number };
/** A write: which of the two places, what it does, and the item where it is one. */
type Doing = { on: 'sponsor' | 'brand' | 'news'; what: 'save' | 'delete'; key?: string };
/** What the last write came to: stored, refused, or left alone because the record had been changed meanwhile. */
type Said = { doing: Doing; came: 'stored' | 'refused' | 'changed' };
/** The item in the form: an old one by its key, or a new one. `from` is the button that opened it. */
type Editing = { key: string | null; from: string };
const ERR: Record<FormError, Key> = { title: 'errNewsTitle', picture: 'errPicture', upload: 'errUpload', 'picture-needed': 'errPictureNeeded', link: 'errLink' };

export function NewsPage() {
  const [read, setRead] = useState<Read | null>(null);
  const [reading, setReading] = useState(true);
  // Could not be read the last time it was asked for: nothing can be changed until it is asked for again.
  const [failed, setFailed] = useState(false);
  const [writing, setWriting] = useState<Doing | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The item it asks about before deleting it, by its key.
  const [asking, setAsking] = useState<string | null>(null);
  // The answer that counts is the last one asked for, while the page is open.
  const asked = useRef(0);
  const id = useId();
  const addId = `${id}-add`;
  const bannerId = `${id}-banner`;
  const focusOn = useFocusOn();
  // What is typed to find an item, and the column the list is ordered by: neither changes what is stored.
  const [query, setQuery] = useState('');
  const { sort, onSort } = useSort<'title' | 'added'>();

  const load = () => {
    const mine = ++asked.current;
    setReading(true);
    setFailed(false);
    setSaid(null);
    setEditing(null);
    setAsking(null);
    readNews().then(
      (now) => {
        if (mine !== asked.current) return;
        setRead({ ...now, at: Date.now(), banner: mine });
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
   * One write: `ask` asks the database, `keep` takes what stands there
   * afterwards into the page's copy, and `then` does what the answer calls
   * for. It is told whether the change went in, and whether the keyboard is
   * still where it stood when the change was asked for (`still`): it is
   * moved only then, not away from where somebody has gone on to type. A
   * refusal changes nothing: a form stays as it was filled in, and a
   * question stays open.
   */
  const write = (
    doing: Doing, ask: () => Promise<Changed>,
    keep: (r: Read, value: unknown, stored: boolean, mine: number) => Read, then: (stored: boolean, still: boolean) => void,
  ) => {
    if (locked || !read) return;
    const mine = ++asked.current;
    const still = keyboardAt();
    setWriting(doing);
    setSaid(null);
    ask().then(
      (answer) => {
        if (mine !== asked.current) return;
        // Stored or not, what the server holds now is what the page shows.
        setRead(r => (r ? keep(r, answer.value, answer.stored, mine) : r));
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
  const keepItem = (key: string) => (r: Read, value: unknown): Read => ({ ...r, news: withItem(r.news, key, value) });
  // After a save that went in the banner's form goes on as it is: it holds what was stored. After anything else it starts again from what stands there.
  const keepBanner = (saved: boolean) => (r: Read, value: unknown, stored: boolean, mine: number): Read => (
    { ...r, sponsor: value, banner: saved && stored ? r.banner : mine }
  );

  const saveItem = (key: string, seen: unknown, draft: NewsDraft, now: number) => {
    const next = newsRecord(key, draft, seen, now);
    const from = editing?.from ?? addId;
    write({ on: 'news', what: 'save', key }, () => changeNewsItem(key, ifSeen(seen, next)), keepItem(key), (stored, still) => {
      // The form closes over the answer either way: what stands there now is in the list.
      setEditing(null);
      if (still) focusOn(stored ? from : addId);
    });
  };
  const deleteItem = (n: NewsItem) => write({ on: 'news', what: 'delete', key: n.key }, () => changeNewsItem(n.key, ifSeen(n.raw, null)), keepItem(n.key), (_stored, still) => {
    setAsking(null);
    // A form that was open on this item is a form on what is not there any more, or is another record now.
    setEditing(e => (e?.key === n.key ? null : e));
    if (still) focusOn(addId);
  });
  const saveBanner = (seen: unknown, draft: SponsorDraft) => write(
    { on: 'sponsor', what: 'save' }, () => changeSponsor(ifSeen(seen, sponsorRecord(draft, seen))), keepBanner(true),
    (stored, still) => { if (!stored && still) focusOn(bannerId); },
  );
  // The banner goes; the «presented by» logo the record holds stays.
  const clearBanner = (seen: unknown) => write(
    { on: 'sponsor', what: 'delete' }, () => changeSponsor(ifSeen(seen, sponsorCleared(seen))), keepBanner(false), (_stored, still) => { if (still) focusOn(bannerId); },
  );
  // The brand is a place of the sponsor record: what the server holds there now goes into the record the page shows.
  const keepBrand = (r: Read, value: unknown): Read => {
    const rest = r.sponsor !== null && typeof r.sponsor === 'object' ? { ...(r.sponsor as Record<string, unknown>) } : {};
    if (value === null || value === undefined) delete rest.brand; else rest.brand = value;
    return { ...r, sponsor: Object.keys(rest).length ? rest : null };
  };
  const saveBrand = (seen: unknown, draft: BrandDraft) => write(
    { on: 'brand', what: 'save' }, () => changeBrand(ifSeen(seen, { name: draft.name, logoUrl: draft.logoUrl, ...(draft.onWhite ? { onWhite: true } : {}) })), keepBrand, () => {},
  );
  const clearBrand = (seen: unknown) => write({ on: 'brand', what: 'delete' }, () => changeBrand(ifSeen(seen, null)), keepBrand, () => {});

  const list = read ? newsOf(read.news) : null;
  const sponsor = read ? sponsorOf(read.sponsor) : null;
  const one = editing?.key != null ? list?.items.find(n => n.key === editing.key) ?? null : null;
  // The form that is open: a new item's, or that of an item the list still has.
  const form = editing && read && !failed && (editing.key === null || one) ? editing : null;
  const on = (place: Doing['on']) => (said?.doing.on === place ? said : null);
  const doing = (place: Doing['on']) => (writing?.on === place ? writing : null);
  const open = (key: string | null, from: string) => { setEditing({ key, from }); setAsking(null); setSaid(null); };
  const close = () => { if (editing) focusOn(editing.from); setEditing(null); };
  const news = on('news');
  // The rows shown: those the typed words are found in, in the order asked for. A row keeps the number it has in the whole list, which names its buttons.
  const rows = list ? sortedBy(
    list.items.map((n, i) => ({ n, i })).filter(({ n }) => found(query, n.title, n.link)), sort,
    ({ n }, by) => (by === 'title' ? n.title : n.createdAt), getLang(),
  ) : [];
  // A save from the form that was refused is said in the form, while it is open.
  const inForm = news?.came === 'refused' && news.doing.what === 'save' && form !== null;

  return (
    <div className="with-aside">
      <div className="page-body">
        <div className="head tools">
          <h1 className="title">{t('navNews')}</h1>
          {read ? <span className="count">{t('readAt', { t: clockUB(read.at) })}</span> : null}
          <span className="spacer" />
          {/* Reading again starts every form again: not while an item's form is open. */}
          <button type="button" className="secondary" {...held(taken || form !== null, reading)} onClick={() => { if (!taken) load(); }}>{t('refresh')}</button>
        </div>
        <div className="lead">
          <p className="muted">{t('newsLead')}</p>
          <p className="quiet" role="status">{read && slow ? t(writing ? 'slowSave' : 'slowRead') : ''}</p>
        </div>
        {failed ? <p className="error" role="alert">{t('newsReadFailed')}</p> : null}
        {!read || !list || !sponsor ? (failed ? null : <p className="muted" role="status">{t(slow ? 'slowRead' : 'loading')}</p>) : (
          <>
            <SponsorCard
              key={read.banner} sponsor={sponsor} locked={locked} doing={doing('sponsor')?.what ?? null} said={on('sponsor')} saveId={bannerId}
              onSave={d => saveBanner(sponsor.raw, d)} onClear={() => clearBanner(sponsor.raw)}
            />
            <BrandCard
              key={`brand-${read.banner}`} brand={brandOf(read.sponsor)} locked={locked} doing={doing('brand')?.what ?? null} said={on('brand')}
              onSave={d => saveBrand(brandOf(read.sponsor).raw, d)} onClear={() => clearBrand(brandOf(read.sponsor).raw)}
            />
            <section className="card" aria-labelledby={`${id}-news`}>
              <div className="head">
                <h2 id={`${id}-news`}>{t('navNews')}</h2>
                <span className="count">{t('newsCount', { n: list.total })}</span>
                <span className="spacer" />
                <span role="status" className="said">{news?.came === 'stored' ? t(news.doing.what === 'save' ? 'saved' : 'deleted') : ''}</span>
                <button id={addId} type="button" disabled={locked} onClick={() => open(null, addId)}>{t('newsAdd')}</button>
              </div>
              {news?.came === 'changed' ? <p className="error" role="alert">{t('recordChanged')}</p> : null}
              {news?.came === 'refused' && !inForm ? <p className="error" role="alert">{t(news.doing.what === 'save' ? 'saveFailed' : 'deleteFailed')}</p> : null}
              {list.total > list.items.length ? <p className="quiet">{t('newsMore', { n: MOST_LISTED, total: list.total })}</p> : null}
              {list.items.some(n => !n.keyed) ? <p className="quiet">{t('cannotEdit')}</p> : null}
              {list.items.length === 0 ? <p className="muted pad">{t('newsEmpty')}</p> : (
                <>
                <div className="filters">
                  <input type="search" aria-label={t('findInList')} placeholder={t('findInList')} value={query} onChange={e => setQuery(e.target.value)} maxLength={80} />
                </div>
                <div className="scroll">
                  <table className="news">
                    <thead><tr>
                      <th scope="col"><span className="sr">{t('colPicture')}</span></th><SortTh by="title" sort={sort} onSort={onSort}>{t('newsTitle')}</SortTh>
                      <SortTh by="added" sort={sort} onSort={onSort}>{t('colAdded')}</SortTh><th scope="col"><span className="sr">{t('edit')}</span></th>
                    </tr></thead>
                    <tbody>
                      {rows.map(({ n, i }) => {
                        const src = pictureSrc(n.image);
                        const title = n.title ? shown(n.title, MOST_TITLE) : t('newsNoTitle');
                        const editId = `${id}-edit-${i}`;
                        const deleteId = `${id}-delete-${i}`;
                        const deleting = writing?.on === 'news' && writing.what === 'delete' && writing.key === n.key;
                        return (
                          <tr key={n.key} className={form?.key === n.key ? 'on' : undefined}>
                            <td className="thumb">
                              {src ? <Thumb key={src} src={src} x={n.posX} y={n.posY} /> : <span className="no-picture" />}
                            </td>
                            <td>
                              <span className={n.title ? 'words strong' : 'words quiet'}>{title}</span>
                              {n.link ? <span className="words quiet">{shown(n.link)}</span> : null}
                            </td>
                            <td className="num">{n.createdAt ? momentWords(n.createdAt, read.at, getLang()) : '—'}</td>
                            <td className="act">
                              {asking === n.key ? (
                                <span className="ask">
                                  <button type="button" className="danger" {...held(locked, deleting)} aria-label={`${title}: ${t('deleteConfirm')}`} onClick={() => deleteItem(n)}>
                                    {deleting ? t('deleting') : t('deleteConfirm')}
                                  </button>
                                  <button type="button" className="secondary" autoFocus disabled={deleting} onClick={() => { setAsking(null); focusOn(deleteId); }}>{t('cancel')}</button>
                                </span>
                              ) : (
                                <span className="ask">
                                  {/* An item is changed only at a key such as the console itself makes. */}
                                  {n.keyed ? <button id={editId} type="button" className="secondary" disabled={locked} aria-label={`${title}: ${t('edit')}`} onClick={() => open(n.key, editId)}>{t('edit')}</button> : null}
                                  <button id={deleteId} type="button" className="danger-outline" disabled={locked} aria-label={`${title}: ${t('delete')}`} onClick={() => { setAsking(n.key); setSaid(null); }}>{t('delete')}</button>
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {rows.length === 0 ? <p className="muted pad">{t('nothingFound')}</p> : null}
                </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
      {form ? (
        <Dialog label={one ? t('newsEditTitle') : t('newsAdd')} wide onClose={doing('news')?.what === 'save' ? null : close}>
          <NewsPanel
            key={form.key ?? ''} item={one} locked={locked} saving={doing('news')?.what === 'save'} slow={slow} failed={inForm}
            onClose={close} onSave={saveItem}
          />
        </Dialog>
      ) : null}
    </div>
  );
}

/** What a form's two addresses come to once they have stood still: the picture to show, and what is wrong with each, if anything. */
function useAddresses(form: PictureForm): { src: string | null; badPicture: FormError | null; badLink: FormError | null } {
  const typed = useSettled(form.address.trim(), SETTLE_MS);
  const link = useSettled(form.link.trim(), SETTLE_MS);
  const image = form.upload ?? typed;
  return {
    src: pictureSrc(image),
    badPicture: image === '' || soundPicture(image) ? null : form.upload !== null ? 'upload' : 'picture',
    badLink: link === '' || soundLink(link) ? null : 'link',
  };
}

/** A picture as a preview draws it: its own size once it has loaded, or that it did not load. */
function useLoaded() {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [broken, setBroken] = useState(false);
  return {
    size,
    broken,
    on: {
      onLoad: (e: SyntheticEvent<HTMLImageElement>) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }),
      onError: () => setBroken(true),
    },
  };
}

type Move = (dx: number, dy: number, over: { x: number; y: number }) => void;

/** Dragging a preview's picture: each move of the pointer is handed on with how far the picture reaches past its box just then. */
function useDrag(move: Move) {
  const img = useRef<HTMLImageElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const end = () => { last.current = null; };
  return {
    img,
    on: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0) return;
        last.current = { x: e.clientX, y: e.clientY };
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer that cannot be held is followed while it is over the picture */ }
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const from = last.current;
        const el = img.current;
        if (!from || !el) return;
        const box = el.getBoundingClientRect();
        last.current = { x: e.clientX, y: e.clientY };
        move(e.clientX - from.x, e.clientY - from.y, overflowOf(el.naturalWidth, el.naturalHeight, box.width, box.height));
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}

/** The fields a kind of refusal is about. */
const FIELD: Record<FormError, (keyof NewsForm)[]> = {
  title: ['title'], picture: ['address', 'upload'], upload: ['address', 'upload'], 'picture-needed': ['address', 'upload'], link: ['link'],
};
/** The refusals that still stand once these fields are changed: a field that is being put right does not go on saying what the last save found. */
const stillRefused = (refused: FormError[], patch: Partial<NewsForm>) => refused.filter(k => !FIELD[k].some(f => f in patch));

/**
 * What a field says is wrong with it: what the last save was refused for,
 * and, before any save, what is wrong with an address that has stood still
 * (`live`).
 */
function fieldErrors(keys: FormError[], refused: FormError[], live: FormError | null = null) {
  const wrong = keys.filter(k => refused.includes(k));
  if (wrong.length === 0 && live !== null) wrong.push(live);
  return wrong.map(k => <span key={k} className="error">{t(ERR[k])}</span>);
}

/** A position's slider: the keyboard's way to what dragging does. */
function Slider({ word, value, onChange }: { word: Key; value: number; onChange: (v: number) => void }) {
  return (
    <label className="slide">
      <span>{t(word)}</span>
      <input type="range" min={0} max={100} step={1} value={Math.round(value)} onChange={e => onChange(Number(e.target.value))} />
    </label>
  );
}

/**
 * The picture of a form: its address typed, or a file uploaded in its
 * place. `id` names where the keyboard goes for what is wrong with the
 * picture: the address, or the button that takes an upload out.
 */
function PictureField({ id, form, set, errors, logo = false }: { id: string; form: PictureForm; set: (patch: Partial<PictureForm>) => void; errors: ReactNode[]; logo?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState<'fail' | 'big' | null>(null);
  const focusOn = useFocusOn();
  const take = async (picked: File | undefined) => {
    if (!picked) return;
    setFailed(null);
    try {
      const data = await pictureFromFile(picked, logo ? 600 : undefined, logo);
      if (!soundPicture(data)) { setFailed(data.length > MOST_PICTURE ? 'big' : 'fail'); return; }
      // As on V1, a new picture starts from its middle.
      set({ upload: data, address: '', posX: MIDDLE, posY: MIDDLE });
    } catch {
      setFailed('fail');
    }
  };
  const wrong = errors.length > 0;
  return (
    <div className="field">
      {/* One line at a desk: the address or the uploaded file, and beside it the button that takes a file. */}
      <div className="picture-row">
      {form.upload !== null ? (
        <div className="picked">
          <span className="two strong">{t('pictureUploaded', { kb: uploadKB(form.upload) })}</span>
          <button
            id={id} type="button" className="secondary" aria-describedby={wrong ? `${id}-wrong` : undefined}
            onClick={() => { set({ upload: null, posX: MIDDLE, posY: MIDDLE }); focusOn(id); }}
          >{t('pictureRemove')}</button>
        </div>
      ) : (
        <label>
          {t('imageUrl')}
          <input
            id={id} value={form.address} onChange={e => set({ address: e.target.value })} maxLength={MOST_ADDRESS} inputMode="url" autoComplete="off" spellCheck={false}
            placeholder="https://" aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-wrong` : undefined}
          />
        </label>
      )}
        <button type="button" className="secondary" onClick={() => file.current?.click()}>{t('pictureUpload')}</button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const picked = e.target.files?.[0]; e.target.value = ''; void take(picked); }} />
      </div>
      {failed ? <span className="error" role="alert">{t(failed === 'big' ? 'pictureTooBig' : 'pictureUploadFail')}</span> : null}
      {wrong ? <span id={`${id}-wrong`} className="two">{errors}</span> : null}
    </div>
  );
}

/** The banner as the member site draws it: the picture whole where it is no taller than the banner at its widest, else cut from top and bottom about `posY`. */
function BannerPreview({ src, form, set, move }: { src: string; form: PictureForm; set: (patch: Partial<PictureForm>) => void; move: Move }) {
  const drag = useDrag(move);
  const loaded = useLoaded();
  const cuts = loaded.size !== null && bannerCuts(loaded.size.w, loaded.size.h);
  if (loaded.broken) return <span className="error" role="status">{t('pictureNotShown')}</span>;
  return (
    <>
      <div className={cuts ? 'banner-preview cut' : 'banner-preview'} {...(cuts ? drag.on : {})}>
        <img ref={drag.img} src={src} alt="" draggable={false} referrerPolicy="no-referrer" style={{ objectPosition: `${form.posX}% ${form.posY}%` }} {...loaded.on} />
        {cuts ? <span className="drag-hint" aria-hidden="true">{t('pictureDragHint')}</span> : null}
      </div>
      {cuts ? <Slider word="posY" value={form.posY} onChange={posY => set({ posY })} /> : null}
    </>
  );
}

function SponsorCard({ sponsor, locked, doing, said, saveId, onSave, onClear }: {
  sponsor: Sponsor; locked: boolean; doing: Doing['what'] | null; said: Said | null; saveId: string;
  onSave: (d: SponsorDraft) => void; onClear: () => void;
}) {
  const [form, setForm] = useState<PictureForm>(() => pictureForm(sponsor));
  const [refused, setRefused] = useState<FormError[]>([]);
  const [asking, setAsking] = useState(false);
  const id = useId();
  const focusOn = useFocusOn();
  const set = (patch: Partial<PictureForm>) => { setForm(f => ({ ...f, ...patch })); setRefused(r => stillRefused(r, patch)); };
  const move: Move = (dx, dy, over) => setForm(f => ({ ...f, posX: dragged(f.posX, dx, over.x), posY: dragged(f.posY, dy, over.y) }));
  const { src, badPicture, badLink } = useAddresses(form);
  const submit = () => {
    if (locked) return;
    const d = sponsorDraft(form);
    if (!d.ok) { setRefused(d.errors); focusOn(`${id}-${d.errors[0] === 'link' ? 'link' : 'picture'}`); return; }
    setRefused([]);
    setAsking(false);
    onSave(d.value);
  };
  const linkWrong = fieldErrors(['link'], refused, badLink);

  return (
    <section className="card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t('sponsorManage')}</h2>
      <form className="form banner" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {/* At a desk the banner as members see it stands beside its fields; where there is no room for both, above them. */}
        <div className="banner-cols">
          <div className="banner-show">
            {src ? <BannerPreview key={src} src={src} form={form} set={set} move={move} /> : (
              <div className="banner-none">{sponsor.image === '' && form.address.trim() === '' ? <p className="muted">{t('sponsorNone')}</p> : null}</div>
            )}
          </div>
          <div className="banner-fields">
            <PictureField id={`${id}-picture`} form={form} set={set} errors={fieldErrors(['picture', 'upload', 'picture-needed'], refused, badPicture)} />
            <label>
              {t('newsLink')}
              <input
                id={`${id}-link`} value={form.link} onChange={e => set({ link: e.target.value })} maxLength={MOST_ADDRESS} inputMode="url" autoComplete="off" spellCheck={false}
                placeholder="https://" aria-invalid={linkWrong.length > 0 || undefined}
              />
              {linkWrong}
            </label>
          </div>
        </div>
        <div className="head foot">
          <button id={saveId} type="submit" {...held(locked, doing === 'save')}>{doing === 'save' ? t('saving') : t('save')}</button>
          {sponsor.raw === null ? null : asking ? (
            <span className="ask">
              <button type="button" className="danger" {...held(locked, doing === 'delete')} onClick={onClear}>{doing === 'delete' ? t('deleting') : t('deleteConfirm')}</button>
              <button type="button" className="secondary" autoFocus disabled={doing === 'delete'} onClick={() => { setAsking(false); focusOn(`${id}-clear`); }}>{t('cancel')}</button>
            </span>
          ) : <button id={`${id}-clear`} type="button" className="danger-outline" disabled={locked} onClick={() => setAsking(true)}>{t('sponsorClear')}</button>}
          <span className="spacer" />
          <span role="status" className="said">{said?.came === 'stored' ? t(said.doing.what === 'save' ? 'saved' : 'deleted') : ''}</span>
        </div>
        {said?.came === 'refused' ? <p className="error" role="alert">{t(said.doing.what === 'save' ? 'saveFailed' : 'deleteFailed')}</p> : null}
        {said?.came === 'changed' ? <p className="error" role="alert">{t('recordChanged')}</p> : null}
      </form>
    </section>
  );
}

/**
 * «Presented by»: the sponsor's name and logo, which the app shows at the
 * top right of every page and on its loading page (sponsor/brand). The logo
 * is drawn whole on a white chip, so an uploaded picture — kept as a JPEG,
 * with no see-through parts — still looks as it should.
 */
function BrandCard({ brand, locked, doing, said, onSave, onClear }: {
  brand: Brand; locked: boolean; doing: Doing['what'] | null; said: Said | null;
  onSave: (d: BrandDraft) => void; onClear: () => void;
}) {
  const [name, setName] = useState(brand.name);
  const [onWhite, setOnWhite] = useState(brand.onWhite);
  const [form, setForm] = useState<PictureForm>(() => pictureForm({ image: brand.logo, link: '', posX: MIDDLE, posY: MIDDLE }));
  const [refused, setRefused] = useState<FormError[]>([]);
  const [asking, setAsking] = useState(false);
  const id = useId();
  const focusOn = useFocusOn();
  const set = (patch: Partial<PictureForm>) => { setForm(f => ({ ...f, ...patch })); setRefused(r => stillRefused(r, patch)); };
  const { src, badPicture } = useAddresses(form);
  const submit = () => {
    if (locked) return;
    const d = brandDraft({ name, upload: form.upload, address: form.address, onWhite });
    if (!d.ok) { setRefused(d.errors); focusOn(`${id}-${d.errors[0] === 'title' ? 'name' : 'logo'}`); return; }
    setRefused([]);
    setAsking(false);
    onSave(d.value);
  };
  const nameWrong = refused.includes('title') ? [<span key="name" className="error">{t('errBrandName')}</span>] : [];

  return (
    <section className="card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t('brandManage')}</h2>
      <p className="muted">{t('brandLead')}</p>
      <form className="form banner" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        {src ? (
          <div className="field">
            <span className="field-label">{t('newsPreview')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#0C3051', padding: '10px 14px', borderRadius: 8, justifyContent: 'flex-end' }}>
              <span style={{ color: '#fff', fontSize: 10, letterSpacing: 0.6, opacity: 0.8 }}>PRESENTED BY</span>
              <span style={{ background: onWhite ? '#fff' : 'transparent', borderRadius: 6, padding: onWhite ? '3px 8px' : 0, display: 'inline-flex' }}>
                <img src={src} alt={name} referrerPolicy="no-referrer" style={{ height: 24, maxWidth: 110, objectFit: 'contain' }} />
              </span>
            </div>
          </div>
        ) : (brand.logo === '' ? <p className="muted">{t('brandNone')}</p> : null)}
        <label>
          {t('brandName')}
          <input
            id={`${id}-name`} value={name} maxLength={MOST_BRAND_NAME} autoComplete="off"
            onChange={e => { setName(e.target.value); setRefused(r => r.filter(k => k !== 'title')); }}
            aria-invalid={nameWrong.length > 0 || undefined}
          />
          {nameWrong}
        </label>
        <PictureField logo id={`${id}-logo`} form={form} set={set} errors={fieldErrors(['picture', 'upload', 'picture-needed'], refused, badPicture)} />
        <p className="quiet">{t('brandLogoHint')}</p>
        <label className="check">
          <input type="checkbox" checked={onWhite} onChange={e => setOnWhite(e.target.checked)} />
          {t('brandOnWhite')}
        </label>
        <div className="head foot">
          <button type="submit" {...held(locked, doing === 'save')}>{doing === 'save' ? t('saving') : t('save')}</button>
          {brand.raw === null ? null : asking ? (
            <span className="ask">
              <button type="button" className="danger" {...held(locked, doing === 'delete')} onClick={onClear}>{doing === 'delete' ? t('deleting') : t('deleteConfirm')}</button>
              <button type="button" className="secondary" autoFocus disabled={doing === 'delete'} onClick={() => setAsking(false)}>{t('cancel')}</button>
            </span>
          ) : <button type="button" className="danger-outline" disabled={locked} onClick={() => setAsking(true)}>{t('brandClear')}</button>}
          <span className="spacer" />
          <span role="status" className="said">{said?.came === 'stored' ? t(said.doing.what === 'save' ? 'saved' : 'deleted') : ''}</span>
        </div>
        {said?.came === 'refused' ? <p className="error" role="alert">{t(said.doing.what === 'save' ? 'saveFailed' : 'deleteFailed')}</p> : null}
        {said?.came === 'changed' ? <p className="error" role="alert">{t('recordChanged')}</p> : null}
      </form>
    </section>
  );
}

/** The card as the member site's home draws an item: the title over the picture, which covers the card about `posX`, `posY`. */
function CardPreview({ src, title, form, set, move }: { src: string | null; title: string; form: PictureForm; set: (patch: Partial<PictureForm>) => void; move: Move }) {
  const drag = useDrag(move);
  const loaded = useLoaded();
  const pictured = src !== null && !loaded.broken;
  return (
    <div className="field preview">
      <span className="field-label">{t('newsPreview')}</span>
      <div className={pictured ? 'news-preview pictured' : 'news-preview'} {...(pictured ? drag.on : {})}>
        {pictured ? <img ref={drag.img} src={src} alt="" draggable={false} referrerPolicy="no-referrer" style={{ objectPosition: `${form.posX}% ${form.posY}%` }} {...loaded.on} /> : null}
        <span className="tag">{t('navNews')}</span>
        {pictured ? <span className="drag-hint" aria-hidden="true">{t('pictureDragHint')}</span> : null}
        <span className="headline">{title || t('newsTitle')}</span>
      </div>
      {src !== null && loaded.broken ? <span className="error" role="status">{t('pictureNotShown')}</span> : null}
      {pictured && loaded.size ? (
        <div className="row">
          <Slider word="posX" value={form.posX} onChange={posX => set({ posX })} />
          <Slider word="posY" value={form.posY} onChange={posY => set({ posY })} />
        </div>
      ) : null}
    </div>
  );
}

function NewsPanel({ item, locked, saving, slow, failed, onClose, onSave }: {
  item: NewsItem | null; locked: boolean; saving: boolean; slow: boolean; failed: boolean;
  onClose: () => void; onSave: (key: string, seen: unknown, draft: NewsDraft, now: number) => void;
}) {
  const [form, setForm] = useState<NewsForm>(() => newsForm(item));
  const [refused, setRefused] = useState<FormError[]>([]);
  // A new item's key and moment are made at its first save and kept: saving again asks for the same record, not a second one.
  const made = useRef<{ key: string; now: number } | null>(null);
  const id = useId();
  const focusOn = useFocusOn();
  const set = (patch: Partial<NewsForm>) => { setForm(f => ({ ...f, ...patch })); setRefused(r => stillRefused(r, patch)); };
  const move: Move = (dx, dy, over) => setForm(f => ({ ...f, posX: dragged(f.posX, dx, over.x), posY: dragged(f.posY, dy, over.y) }));
  const { src, badPicture, badLink } = useAddresses(form);
  const submit = () => {
    if (locked) return;
    const d = newsDraft(form);
    if (!d.ok) { setRefused(d.errors); focusOn(`${id}-${d.errors[0] === 'title' || d.errors[0] === 'link' ? d.errors[0] : 'picture'}`); return; }
    setRefused([]);
    const now = Date.now();
    if (item) { onSave(item.key, item.raw, d.value, now); return; }
    made.current ??= { key: newsKey(now, Math.random()), now };
    onSave(made.current.key, null, d.value, made.current.now);
  };
  const heading = item ? t('newsEditTitle') : t('newsAdd');
  const titleWrong = fieldErrors(['title'], refused);
  const linkWrong = fieldErrors(['link'], refused, badLink);

  return (
    <aside className="aside" aria-label={heading}>
      <div className="aside-head">
        <h2>{heading}</h2>
        <button type="button" className="icon" aria-label={t('close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <form className="form cols" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label>
          {t('newsTitle')}
          <input id={`${id}-title`} value={form.title} onChange={e => set({ title: e.target.value })} maxLength={MOST_TITLE} autoComplete="off" autoFocus aria-invalid={titleWrong.length > 0 || undefined} />
          {titleWrong}
        </label>
        <PictureField id={`${id}-picture`} form={form} set={set} errors={fieldErrors(['picture', 'upload'], refused, badPicture)} />
        <CardPreview key={src ?? ''} src={src} title={form.title.trim()} form={form} set={set} move={move} />
        <label>
          {t('newsLink')}
          <input
            id={`${id}-link`} value={form.link} onChange={e => set({ link: e.target.value })} maxLength={MOST_ADDRESS} inputMode="url" autoComplete="off" spellCheck={false}
            placeholder="https://" aria-invalid={linkWrong.length > 0 || undefined}
          />
          {linkWrong}
        </label>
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
