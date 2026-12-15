// A card on paper: the page the Scorecard (12) prints, or saves as a PDF and
// hands to the phone's share sheet (src/play/card-print-run). It is the card
// the screen shows, every flight of it, worked out by the same model
// (src/play/scorecard-model), laid out for an A4 page: the game, the QR code
// of its page on the web, a flight's two nines with the mark of every hole,
// what the marks mean, and the game's contests — or, in any other format,
// each flight's matches, skins or points.
//
// A tournament's flight is printed the same way (flightSheet), from the
// flight's own page (src/play/flights-model): its line of totals, its two
// nines, and a line for the marker's and the player's signatures under each
// card, as V1's sheet (#/spsheet) has them.
//
// A tournament's results are printed from their own page (resultsSheet, from
// src/play/results-model, built with every line and room for every round):
// who won or leads, a cup's two teams, each board's table, the field's
// numbers, a cup's sessions with their matches, a draw's standings, and the
// sponsors by name — what V1's page of the results (#/tnresult) prints.
//
// Worked out from the data alone, so it can be tested without a phone. Every
// word that comes from a record is escaped: the page is HTML.
import { qrCode, qrPath } from '@ubgolf/core/qr';
import type { Game } from '../data/games.ts';
import type { Lang } from '../i18n/dates.ts';
import type { MatchPanel, SkinsPanel, StablefordPanel, FormatPanel } from '../score/format-model.ts';
import type { Named } from './names.ts';
import type { FlightPage } from './flights-model.ts';
import type { T, Viewer } from './list-model.ts';
import type { MatchRow, RowSide } from './match-model.ts';
import type { ResultsPage } from './results-model.ts';
import type { Cell } from './tournament-model.ts';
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
  // The screen's line names the flight it shows; the page holds them all.
  const line = first.line.split(' · ').filter(part => !(several && part === t('flightN', { n: first.flight ?? 0 }))).join(' · ');
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${esc(`${first.course} ${game.date ?? ''} · ${t('scorecard')}`)}</title>
<style>${STYLE}</style></head>
<body>
  ${headerHTML(first.course, [line], first.tee, link)}
  ${first.anyScore ? '' : `<p class="empty">${esc(t('scNoScores'))}</p>`}
  ${cards}
  ${first.marks && first.anyScore ? LEGEND : ''}
  ${first.reports.length ? reportsHTML(first.reports, t) : ''}
  <footer>${esc(game.location ?? '')} · ${esc(game.date ?? '')}</footer>
</body></html>`;
}

/** The page's head: what is printed, its lines, and the QR code of its page on the web with the link written under it. */
function headerHTML(title: string, lines: string[], quiet: string | null, link: string): string {
  const code = qrCode(link);
  const units = code ? code.size + 8 : 0;
  return `
  <header>
    <div class="what">
      <h1>${esc(title)}</h1>
      ${lines.filter(Boolean).map(l => `<p class="line">${esc(l)}</p>`).join('')}
      ${quiet ? `<p class="tee">${esc(quiet)}</p>` : ''}
    </div>
    ${code ? `<div class="qr">
      <svg viewBox="0 0 ${units} ${units}" width="84" height="84"><path d="${qrPath(code)}" fill="#000"/></svg>
      <span>${esc(link)}</span>
    </div>` : ''}
  </header>`;
}

/**
 * A tournament's flight on paper: the tournament, the flight and its round,
 * the QR code of V1's sheet of it (`link`), a line of totals for each card,
 * the two nines, what the marks mean, and the marker's and the player's
 * signatures under each card that is somebody's (a pair's better ball is
 * worked out, nobody signs it).
 */
export function flightSheet(page: FlightPage, { t, lang = 'mn', link }: { t: T; lang?: Lang; link: string }): string {
  const { columns } = page;
  const signed = page.totals.filter(row => !row.quiet);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${esc(`${page.name} · ${page.title}`)}</title>
<style>${STYLE}</style></head>
<body>
  ${headerHTML(page.name, [page.title, page.line], null, link)}
  ${page.totals.length ? `
  <table class="report totals">
    <thead><tr>
      <th class="who">${esc(columns.who)}</th><th>${esc(columns.total)}</th><th>${esc(columns.thru)}</th>${columns.gross ? `<th>${esc(columns.gross)}</th>` : ''}
    </tr></thead>
    <tbody>
      ${page.totals.map(row => `
      <tr class="${row.quiet ? 'quiet' : ''}">
        <td class="who">${esc(row.name)}</td><td class="net">${esc(row.total.text)}</td><td>${esc(row.thru)}</td>${columns.gross ? `<td>${esc(row.gross ?? '')}</td>` : ''}
      </tr>`).join('')}
    </tbody>
  </table>
  ${page.tables.map(table => tableHTML({ ...table, current: null })).join('')}
  ${page.legend ? LEGEND : ''}
  <section class="signs">
    ${signed.map(row => `
    <div class="sign">
      <b>${esc(row.name)}</b>
      <span>${esc(t('spSignMarker'))} <i></i></span>
      <span>${esc(t('spSignPlayer'))} <i></i></span>
    </div>`).join('')}
  </section>` : `<p class="empty">${esc(t('scNoScores'))}</p>`}
  <footer>${esc(page.name)} · ${esc(page.title)}</footer>
</body></html>`;
}

/**
 * A tournament's results on paper, from their page as the app works it out
 * (resultsPage with no line held back): the tournament and how far its results
 * have got, the QR code of V1's page of them (`link`), and then what the page
 * holds, in its order. The member's own line is not marked: the paper is for
 * anybody.
 */
export function resultsSheet(page: ResultsPage, { t, lang = 'mn', link }: { t: T; lang?: Lang; link: string }): string {
  const { columns } = page;
  const tone = (c: Cell) => (c.tone === 'under' ? 'under' : c.tone === 'none' ? 'none' : '');
  const champions = page.champions.length ? `
  <section class="lead">
    ${page.champions.map(c => `
    <div class="champ">
      <div class="champ-words">
        <p class="caption">${esc(c.caption)}</p>
        ${c.tied ? `<p class="champ-name">${esc(c.tied)}</p>` : ''}
        ${c.names.map(n => `<p class="champ-name">${esc(n.text)}</p>${n.members ? `<p class="sub">${esc(n.members)}</p>` : ''}`).join('')}
        ${c.rounds ? `<p class="sub">${esc(c.rounds)}</p>` : ''}
      </div>
      <div class="champ-end"><b class="${tone(c.total)}">${esc(c.total.text)}</b>${c.under ? `<span>${esc(c.under)}</span>` : ''}</div>
    </div>`).join('')}
  </section>` : '';
  const teams = page.teams ? `
  <section class="lead">
    ${[page.teams.a, page.teams.b].map(side => `
    <div class="champ${side.behind ? ' behind' : ''}">
      <div class="champ-words">
        ${side.caption ? `<p class="caption">${esc(side.caption)}</p>` : ''}
        <p class="champ-name"><i class="swatch" style="background:${esc(side.color)}"></i>${esc(side.short)}</p>
        ${side.name ? `<p class="sub">${esc(side.name)}</p>` : ''}
      </div>
      <div class="champ-end"><b>${esc(side.points)}</b></div>
    </div>`).join('')}
    ${page.teams.note ? `<p class="sub">${esc(page.teams.note)}</p>` : ''}
  </section>` : '';
  const tables = columns ? page.tables.map(table => `
  <section class="board">
    <h2>${esc(table.heading)} <span class="count">${esc(table.count)}</span></h2>
    <table class="report results">
      <thead><tr>
        <th class="place">${esc(columns.pos)}</th><th class="who">${esc(columns.who)}</th>
        ${columns.rounds.map(r => `<th>${esc(r)}</th>`).join('')}
        <th>${esc(columns.total)}</th>${columns.strokes !== null ? `<th>${esc(columns.strokes)}</th>` : ''}
      </tr></thead>
      <tbody>
        ${table.rows.map((row) => {
          const span = 3 + columns.rounds.length + (columns.strokes !== null ? 1 : 0);
          if (row.kind === 'cut') return `<tr class="cut"><td colspan="${span}">${esc(row.left)}${row.right ? ` · ${esc(row.right)}` : ''}</td></tr>`;
          return `
        <tr class="${[row.first ? 'lead' : '', row.out ? 'quiet' : ''].filter(Boolean).join(' ')}">
          <td class="place">${esc(row.pos)}</td>
          <td class="who">${esc(row.name)}${row.sub ? `<span class="thru">${esc(row.sub)}</span>` : ''}</td>
          ${row.rounds.map(c => `<td class="${tone(c)}">${esc(c.text)}</td>`).join('')}
          <td class="net ${tone(row.total)}">${esc(row.total.text)}</td>${columns.strokes !== null ? `<td>${esc(row.strokes)}</td>` : ''}
        </tr>`;
        }).join('')}
      </tbody>
    </table>
  </section>`).join('') : '';
  const stats = page.stats ? `
  <section class="board">
    <h2>${esc(t('statsTab'))}</h2>
    <div class="tiles">${page.stats.tiles.map(tile => `<div><span>${esc(tile.label)}</span><b>${esc(tile.value)}</b></div>`).join('')}</div>
    ${page.stats.rounds.length ? `
    <table class="report">
      <thead><tr><th class="place"></th><th class="who">${esc(t('tnLowRound'))}</th><th>${esc(t('spFieldAvg'))}</th></tr></thead>
      <tbody>${page.stats.rounds.map(r => `
        <tr><td class="place">${esc(r.round)}</td><td class="who"><b>${esc(r.gross)}</b> ${esc(r.toPar)} · ${esc(r.who)}</td><td>${esc(r.avg)}</td></tr>`).join('')}
      </tbody>
    </table>` : ''}
    ${page.stats.note ? `<p class="note">${esc(page.stats.note)}</p>` : ''}
  </section>` : '';
  const sessions = page.sessions.map(session => `
  <section class="board">
    <h2>${esc(session.title)}${session.score ? ` <span class="count">${esc(session.score)}</span>` : ''}</h2>
    <table class="report matches"><tbody>${session.matches.map(matchRowHTML).join('')}</tbody></table>
  </section>`).join('');
  const standings = page.standings.length ? `
  <section class="board">
    <h2>${esc(t('mpStandings'))}</h2>
    <table class="report">
      <thead><tr>
        <th class="place">${esc(t('tnPosShort'))}</th><th class="who">${esc(t('tnPlayer'))}</th>
        <th>${esc(t('mpPlayedHead'))}</th><th>W-L-H</th><th>${esc(t('spPoints'))}</th>
      </tr></thead>
      <tbody>${page.standings.map(row => `
        <tr class="${row.first ? 'lead' : ''}">
          <td class="place">${esc(row.pos)}</td><td class="who">${esc(row.name)}</td>
          <td>${esc(row.played)}</td><td>${esc(row.wlh)}</td><td class="net">${esc(row.points)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </section>` : '';
  const sponsors = page.sponsors.filter(sp => sp.name);
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><title>${esc(`${page.name} · ${t('tnResults')}`)}</title>
<style>${STYLE}</style></head>
<body>
  ${headerHTML(page.name, [page.where, page.facts], page.bar, link)}
  ${page.empty ? `<p class="empty">${esc(page.empty)}</p>` : ''}
  ${champions}${teams}${tables}${stats}${sessions}${standings}
  ${sponsors.length ? `<p class="note sponsors">${esc(t('tnSponsors'))}: ${sponsors.map(sp => esc(sp.name)).join(' · ')}</p>` : ''}
  <footer>${esc(page.name)} · ${esc(page.bar)}</footer>
</body></html>`;
}

/** A match of a cup's session: each side's players, the one that took it in bold, and how it stands between them. */
function matchRowHTML(row: MatchRow): string {
  const side = (s: RowSide) => `${s.names.length ? s.names.map(n => esc(n.text)).join('<br>') : '—'}${s.strokes ? `<span class="thru">${esc(s.strokes)}</span>` : ''}`;
  const ink = (s: RowSide) => (s.won ? 'won' : s.lost ? 'lost' : '');
  return `
      <tr>
        <td class="who side ${ink(row.a)}">${side(row.a)}</td>
        <td class="mid">${row.top ? `<span class="thru">${esc(row.top)}</span>` : ''}<b>${row.team ? `${esc(row.team)} ` : ''}${esc(row.main)}</b>${row.note ? `<span class="thru">${esc(row.note)}</span>` : ''}</td>
        <td class="side end ${ink(row.b)}">${side(row.b)}</td>
      </tr>`;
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
  .totals { width: auto; min-width: 50%; }
  .totals .quiet .who { color: #51606f; }
  .signs { margin-top: 14px; }
  .sign { display: flex; align-items: flex-end; gap: 18px; padding: 10px 0 2px; border-bottom: 1px dashed #dce2ea; }
  .sign b { width: 160px; font-weight: 600; }
  .sign span { flex: 1; color: #51606f; display: flex; align-items: flex-end; gap: 6px; }
  .sign i { flex: 1; border-bottom: 1px solid #888; height: 14px; }
  .lead { margin-top: 12px; border: 1px solid #dce2ea; border-radius: 6px; padding: 2px 12px; }
  .champ { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; }
  .champ + .champ { border-top: 1px solid #dce2ea; }
  .champ.behind { color: #51606f; }
  .champ p { margin: 0; }
  .caption { font-size: 9px; color: #51606f; text-transform: uppercase; letter-spacing: 0.05em; }
  .champ-name { font-size: 14px; font-weight: 700; margin-top: 2px !important; }
  .champ-end { text-align: right; }
  .champ-end b { display: block; font-size: 20px; }
  .champ-end span { color: #51606f; font-size: 9px; }
  .swatch { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }
  .board h2 { display: flex; justify-content: space-between; align-items: baseline; }
  .count { color: #51606f; font-size: 10px; font-weight: 400; text-transform: none; letter-spacing: 0; }
  .results { table-layout: fixed; }
  .results th { width: 58px; }
  .results th.place { width: 30px; }
  .results th.who { width: auto; }
  .results .who .thru, .matches .thru { display: block; font-size: 9px; }
  .under { color: #c0392b; }
  .none { color: #888; }
  .report .quiet td { color: #888; }
  .report .cut td { text-align: center; color: #51606f; font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; background: #f3f5f8; }
  .tiles { display: flex; border: 1px solid #dce2ea; border-radius: 6px; margin-top: 6px; }
  .tiles div { flex: 1; padding: 6px 10px; }
  .tiles div + div { border-left: 1px solid #dce2ea; }
  .tiles span { display: block; font-size: 8.5px; color: #51606f; text-transform: uppercase; }
  .tiles b { font-size: 16px; }
  .matches td { vertical-align: middle; }
  .matches .side { width: 38%; }
  .matches .end { text-align: right; }
  .matches .mid { text-align: center; }
  .matches .won { font-weight: 700; }
  .matches .lost { color: #888; }
  .sponsors { margin-top: 14px; }
  footer { margin-top: 14px; text-align: right; color: #888; font-size: 9px; }
`;
