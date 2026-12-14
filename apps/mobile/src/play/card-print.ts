// A game's card on paper: the page the Scorecard (12) prints, or saves as a
// PDF and hands to the phone's share sheet (src/play/card-print-run). It is
// the card the screen shows, every flight of it, worked out by the same model
// (src/play/scorecard-model), laid out for an A4 page: the game, the QR code
// of its page on the web, a flight's two nines with the mark of every hole,
// what the marks mean, and the game's contests — or, in any other format,
// each flight's matches, skins or points.
//
// Worked out from the data alone, so it can be tested without a phone. Every
// word that comes from a record is escaped: the page is HTML.
import { qrCode, qrPath } from '@ubgolf/core/qr';
import type { Game } from '../data/games.ts';
import type { Lang } from '../i18n/dates.ts';
import type { MatchPanel, SkinsPanel, StablefordPanel, FormatPanel } from '../score/format-model.ts';
import type { Named } from './names.ts';
import type { T, Viewer } from './list-model.ts';
import { scorecard, type CardTable, type Report } from './scorecard-model.ts';

/** A4 at 72 points an inch, as expo-print measures a page. */
export const PAGE = { width: 595, height: 842 };

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

type Ctx = { viewer: Viewer; members?: Record<string, Named>; t: T; lang?: Lang; now?: number; link: string };

/** The whole page, as one HTML document. */
export function cardSheet(game: Game, { viewer, members = {}, t, lang = 'mn', now = Date.now(), link }: Ctx): string {
  const first = scorecard(game, { viewer, members, t, lang, now });
  // Every flight with players, by the game's own numbering; a game of one flight has no list of them.
  const flights = first.flights.length ? first.flights.map(f => f.n) : first.flight === null ? [] : [first.flight];
  const several = first.flights.length > 1;
  const cards = flights.map((n) => {
    const card = n === first.flight ? first : scorecard(game, { viewer, members, flight: n, t, lang, now });
    return `
      <section class="flight">
        ${several ? `<h2>${esc(t('flightN', { n }))}</h2>` : ''}
        ${card.tables.map(table => tableHTML(table)).join('')}
        ${card.panel ? panelHTML(card.panel) : ''}
      </section>`;
  }).join('');
  const code = qrCode(link);
  const units = code ? code.size + 8 : 0;
  // The screen's line names the flight it shows; the page holds them all.
  const line = first.line.split(' · ').filter(part => !(several && part === t('flightN', { n: first.flight ?? 0 }))).join(' · ');
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${esc(`${first.course} ${game.date ?? ''} · ${t('scorecard')}`)}</title>
<style>${STYLE}</style></head>
<body>
  <header>
    <div class="what">
      <h1>${esc(first.course)}</h1>
      <p class="line">${esc(line)}</p>
      ${first.tee ? `<p class="tee">${esc(first.tee)}</p>` : ''}
    </div>
    ${code ? `<div class="qr">
      <svg viewBox="0 0 ${units} ${units}" width="84" height="84"><path d="${qrPath(code)}" fill="#000"/></svg>
      <span>${esc(link)}</span>
    </div>` : ''}
  </header>
  ${first.anyScore ? '' : `<p class="empty">${esc(t('scNoScores'))}</p>`}
  ${cards}
  ${first.marks && first.anyScore ? LEGEND : ''}
  ${first.reports.length ? reportsHTML(first.reports, t) : ''}
  <footer>${esc(game.location ?? '')} · ${esc(game.date ?? '')}</footer>
</body></html>`;
}

/** One nine: the holes, their pars and stroke indexes, a row a card with every hole's mark, and the nine's sum. */
function tableHTML(table: CardTable): string {
  return `
    <table class="card">
      <thead>
        <tr class="holes"><th class="name">${esc(table.title)}</th>${table.holes.map(n => `<th>${n}</th>`).join('')}<th class="sum">${table.sum}</th></tr>
        ${table.pars ? `<tr class="fact"><th class="name">PAR</th>${table.pars.map(p => `<td>${p ?? ''}</td>`).join('')}<td class="sum">${table.parTotal ?? ''}</td></tr>` : ''}
        ${table.si ? `<tr class="fact si"><th class="name">SI</th>${table.si.map(x => `<td>${x ?? ''}</td>`).join('')}<td class="sum"></td></tr>` : ''}
      </thead>
      <tbody>
        ${table.rows.map(row => `
        <tr class="${row.quiet ? 'quiet' : ''}">
          <th class="name">${esc(row.name)}</th>
          ${row.cells.map(c => `<td>${c.strokes === null ? '' : `<span class="m ${c.mark ?? ''}">${c.strokes}</span>`}</td>`).join('')}
          <td class="sum total">${row.total ?? ''}</td>
        </tr>`).join('')}
      </tbody>
    </table>`;
}

const LEGEND = `
  <p class="legend">
    <span><span class="m eagle"> </span> Eagle</span>
    <span><span class="m birdie"> </span> Birdie</span>
    <span><span class="m par">4</span> Par</span>
    <span><span class="m bogey"> </span> Bogey</span>
    <span><span class="m other"> </span> Double+</span>
  </p>`;

/** The game's contests, one after another as V1 prints them: the 18, then each nine. */
function reportsHTML(reports: Report[], t: T): string {
  return `
    <section class="reports">
      <h2>${esc(t('scReportNet'))}</h2>
      ${reports.map((r) => {
        if (!r.rows.length) return '';
        const toPar = r.rows.some(row => row.toPar !== null);
        return `
      <table class="report">
        <thead><tr>
          <th class="place">#</th><th class="who">${esc(r.tab ? t(r.tab) : t('scPlayer'))}</th>
          <th>GROSS</th>${toPar ? '<th>±</th>' : ''}<th>HCP</th><th>NET</th>
        </tr></thead>
        <tbody>
          ${r.rows.map(row => `
          <tr class="${row.place === 1 ? 'lead' : ''}">
            <td class="place">${row.place ?? ''}</td>
            <td class="who">${esc(row.name)}${row.thru ? ` <span class="thru">${esc(row.thru)}</span>` : ''}</td>
            <td>${row.gross}</td>${toPar ? `<td>${esc(row.toPar ?? '')}</td>` : ''}
            <td>${row.hcp ?? '—'}</td><td class="net">${row.net ?? '—'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      ${r.byGross ? `<p class="note">${esc(t(r.byGross === 'all' ? 'scByGrossAll' : 'scByGrossSome'))}</p>` : ''}`;
      }).join('')}
    </section>`;
}

/** Any other format's reading of a flight: its matches, its skins or its points. */
function panelHTML(panel: FormatPanel): string {
  if (panel.kind === 'match') return matchHTML(panel);
  if (panel.kind === 'skins') return skinsHTML(panel);
  return stablefordHTML(panel);
}

function matchHTML(panel: MatchPanel): string {
  const cards = panel.cards.map(card => `
    <div class="match">
      <p class="vs"><b>${esc(card.a)}</b> · <b>${esc(card.b)}</b> <span class="status">${esc(card.status)}</span></p>
      <p class="sub">${esc([card.sub, card.allowance].filter(Boolean).join(' · '))}</p>
      ${card.lines ? `<p class="sub">${esc(card.a)}: ${esc(card.lines.a)} · ${esc(card.b)}: ${esc(card.lines.b)}</p>` : ''}
      <table class="holes-line"><tr>${card.cells.map(c => `<th>${c.label}</th>`).join('')}</tr>
        <tr>${card.cells.map(c => `<td class="${c.mark ?? ''}">${c.mark === 'a' ? 'A' : c.mark === 'b' ? 'B' : c.mark === 'h' ? '–' : ''}${c.hand ? '*' : ''}</td>`).join('')}</tr></table>
      <p class="sub">${esc(card.legend)}</p>
    </div>`).join('');
  return `
    <div class="panel">
      <h3>${esc(panel.title)}</h3>
      ${panel.none ? `<p class="sub">${esc(panel.none)}</p>` : ''}
      ${cards}
      ${panel.odd.map(line => `<p class="sub">${esc(line)}</p>`).join('')}
    </div>`;
}

function skinsHTML(panel: SkinsPanel): string {
  return `
    <div class="panel">
      <h3>${esc(panel.title)}</h3>
      <p class="sub">${esc([panel.note, panel.carry].filter(Boolean).join(' · '))}</p>
      ${standingHTML(panel.standing.map(s => ({ ...s, given: null })))}
      <table class="holes-line"><tr>${panel.cells.map(c => `<th>${c.label}</th>`).join('')}</tr>
        <tr>${panel.cells.map(c => `<td class="${c.won ? 'won' : ''}">${esc(c.mark)}</td>`).join('')}</tr></table>
    </div>`;
}

function stablefordHTML(panel: StablefordPanel): string {
  return `
    <div class="panel">
      <h3>${esc(panel.title)}</h3>
      ${panel.noCard ? `<p class="sub">${esc(panel.noCard)}</p>` : `
      <p class="sub">${esc([panel.note, panel.thru].filter(Boolean).join(' · '))}</p>
      ${standingHTML(panel.standing)}
      <p class="sub">${esc(panel.foot)}</p>`}
    </div>`;
}

function standingHTML(rows: { name: string; value: string; given: string | null }[]): string {
  if (!rows.length) return '';
  return `<table class="standing">${rows.map((r, i) => `
    <tr><td class="place">${i + 1}</td><td class="who">${esc(r.name)}${r.given ? ` <span class="thru">${esc(r.given)}</span>` : ''}</td><td class="net">${esc(r.value)}</td></tr>`).join('')}
  </table>`;
}

// Black on white, the marks in the card's own notation: a circle for a birdie, doubled for an eagle;
// a square for a bogey, doubled for worse. Every table is kept whole on a page.
const STYLE = `
  @page { size: A4; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #111; font-size: 10.5px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #0C3051; padding-bottom: 8px; }
  h1 { margin: 0; font-size: 20px; color: #0C3051; }
  h2 { margin: 14px 0 6px; font-size: 13px; color: #0C3051; text-transform: uppercase; letter-spacing: 0.04em; }
  h3 { margin: 10px 0 4px; font-size: 12px; }
  .line { margin: 3px 0 0; font-size: 12px; }
  .tee { margin: 2px 0 0; color: #555; }
  .qr { text-align: center; width: 140px; }
  .qr span { display: block; font-size: 7px; color: #555; word-break: break-all; }
  .empty { color: #555; }
  section, table, .panel, .match { page-break-inside: avoid; break-inside: avoid; }
  table { border-collapse: collapse; width: 100%; margin-top: 8px; }
  .card th, .card td { border: 1px solid #c3ccd8; text-align: center; height: 22px; padding: 0 2px; }
  .card .name { text-align: left; width: 118px; padding-left: 6px; font-weight: 600; white-space: nowrap; overflow: hidden; }
  .card .holes th { background: #0C3051; color: #fff; }
  .card .holes .name { font-weight: 700; }
  .card .fact td, .card .fact th { background: #f3f5f8; }
  .card .si td { color: #51606f; }
  .card .sum { width: 40px; background: #edf0f4; font-weight: 700; }
  .card .quiet .name { color: #51606f; font-weight: 400; }
  .m { display: inline-block; min-width: 17px; height: 17px; line-height: 15px; font-weight: 700; border: 1.5px solid transparent; }
  .m.birdie, .m.eagle { border-color: #c0392b; border-radius: 50%; color: #c0392b; }
  .m.bogey, .m.other { border-color: #111; }
  .m.eagle, .m.other { box-shadow: 0 0 0 1.5px #fff, 0 0 0 3px currentColor; }
  .m.other { color: #111; }
  .legend { margin: 10px 0 0; display: flex; gap: 16px; color: #51606f; }
  .legend .m { vertical-align: middle; margin-right: 3px; }
  .report th, .report td, .standing td { border-bottom: 1px solid #dce2ea; padding: 4px 6px; text-align: right; }
  .report th { color: #51606f; font-size: 9px; }
  .report .who, .standing .who { text-align: left; }
  .report .place, .standing .place { width: 24px; text-align: center; }
  .report .net, .standing .net { font-weight: 700; }
  .report .lead { background: #fff4e0; }
  .thru { color: #888; font-weight: 400; }
  .note, .sub { margin: 3px 0; color: #51606f; }
  .vs { margin: 6px 0 0; font-size: 11.5px; }
  .status { margin-left: 8px; color: #0C3051; font-weight: 700; }
  .holes-line th, .holes-line td { border: 1px solid #dce2ea; text-align: center; height: 18px; font-size: 9.5px; }
  .holes-line th { background: #f3f5f8; color: #51606f; }
  .holes-line .a { background: #e6efe9; } .holes-line .b { background: #f5e5e3; } .holes-line .won { font-weight: 700; }
  footer { margin-top: 14px; text-align: right; color: #888; font-size: 9px; }
`;
