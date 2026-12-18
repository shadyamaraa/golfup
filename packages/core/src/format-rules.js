// The format rulebooks for a screen that draws no HTML.
//
// mcup-rules.js holds the rulebooks as HTML — the club's M Cup document, a
// match play primer, and a block for each two-a-side format — and V1 shows
// them letter for letter. That file is not touched. This one reads the same
// strings into a document a screen can draw from plain parts, so the V2 app
// shows the very words V1 shows, and an edit of the rulebook reaches both.
//
// A document is what stands before the first folded part (`lead`) and the
// folded parts in their order (`sections`: each is one of V1's <details>, its
// <summary> the title). A block is a paragraph ('text'), a line of a list
// ('item'), a worked example in its box ('example') or the line a part is
// summed up in ('key'); `center` is the one key line V1 sets in the middle. A
// block is made of runs, each bold or not, and a line break inside a block is
// a run of its own that is '\n'.
//
// The rulebook's markup is a small, closed set: div, p, ul, li, details,
// summary, b, br, with a style and, on one line, align. Anything else —
// another tag or attribute, a block inside a block, words that stand in no
// block, a part that follows a folded one unfolded — throws, so an edit of
// the rulebook that this reading would show wrongly fails
// scripts/test-format-rules.mjs instead of reaching a phone. Which <div> is an
// example and which <p> a key line is told from mcup-rules.js's own styles
// (its `S.ex` has the line down its left, its `S.key` is the bold one); the
// test holds how many of each every rulebook has.
//
// Which rulebook a tournament has is V1's choice (src/app.js: tnInfoHTML,
// tnTeamRulesHTML), and so is a game's (casualTeamRulesHTML, on a game of a
// two-a-side format). V1 is not rewired to this file.

import {
  casualTeamRulesHTML, fourballRulesHTML, foursomesRulesHTML, matchRulesHTML, ryderRulesHTML, scrambleRulesHTML,
} from './mcup-rules.js';
import { gameFormat, isTeamFormat } from './game-formats.js';
import { tnKind } from './matchplay.js';

// A tag with its attributes, or the words between two tags, or a `<` that opens no tag.
const PIECE = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z-]+="[^"]*")*)\s*(\/?)>|([^<]+)|(<)/g;
const ATTRIBUTE = /\s+([a-zA-Z-]+)="([^"]*)"/g;
// What HTML folds into one space. A no-break space is not among them.
const GAPS = /[ \t\n\r\f]+/g;
const ENTITY = /&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const LINE_BREAK = '\n';
// A <br/> among a block's words as they are read. Not the run it becomes: words can be a lone line end too.
const BREAK = Object.freeze({ text: LINE_BREAK, bold: false });

const fail = (why) => { throw new Error(`format-rules: ${why}`); };

// The words as a browser shows them: an entity is its sign, and an `&` that
// begins none («4&3») stays an `&`.
function words(raw) {
  return raw.replace(ENTITY, (whole, name) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      const letter = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
      return letter ? String.fromCodePoint(code) : fail(`a sign that is none: ${whole}`);
    }
    return Object.prototype.hasOwnProperty.call(NAMED, name) ? NAMED[name] : fail(`a sign this does not know: ${whole}`);
  });
}

// What a tag says of itself: a style on anything but bold words and a line
// break, and `align="center"` on a paragraph. Nothing else is read, so nothing
// else is let through.
function attributes(text, tag) {
  const found = {};
  for (const [, name, value] of text.matchAll(ATTRIBUTE)) {
    const read = name === 'style' ? tag !== 'b' && tag !== 'br' : name === 'align' && tag === 'p' && value === 'center';
    if (!read) fail(`<${tag}> says ${name}="${value}", which this does not read`);
    found[name] = value;
  }
  return found;
}

/**
 * A block's runs as a browser would draw them: a stretch of spaces and line
 * ends is one space, a line neither begins nor ends with one, no run is empty,
 * two runs side by side differ in weight, and a break that ends the block is
 * gone (a browser draws no line after it).
 */
function tidy(runs) {
  const out = [];
  // Whether the next words begin a line, or follow a space: a space before them is then dropped.
  let fresh = true;
  const endLine = () => {
    // The line's last words lose the space after them; a run that was only that space goes.
    while (out.length && out[out.length - 1].text !== LINE_BREAK) {
      const last = out[out.length - 1];
      last.text = last.text.replace(/ $/, '');
      if (last.text) break;
      out.pop();
    }
  };
  for (const run of runs) {
    if (run === BREAK) {
      endLine();
      // Kept where it begins the block or follows another break too: a browser draws an empty line there.
      out.push({ text: LINE_BREAK, bold: false });
      fresh = true;
      continue;
    }
    let text = run.text.replace(GAPS, ' ');
    if (fresh) text = text.replace(/^ /, '');
    if (!text) continue;
    fresh = text.endsWith(' ');
    const last = out[out.length - 1];
    if (last && last.text !== LINE_BREAK && last.bold === run.bold) last.text += text;
    else out.push({ text, bold: run.bold });
  }
  endLine();
  if (out.length && out[out.length - 1].text === LINE_BREAK) out.pop();
  return out;
}

/**
 * The rulebook's HTML as a document: `{ lead, sections }` (see the head of
 * this file). Throws on anything it could only show wrongly.
 */
export function rulesFromHTML(html) {
  const lead = [];
  const sections = [];
  // The tags that are open, the outermost first: `{ tag, block }`, block for one that a block was opened with.
  const open = [];
  let section = null;   // the folded part being read
  let title = null;     // its summary's words, while the summary is open
  let block = null;     // the block being read
  let bold = false;

  const inside = () => (open.length ? open[open.length - 1].tag : '');
  const begin = (kind, center = false) => {
    if (block) fail(`a ${kind} inside a ${block.kind}`);
    if (title !== null) fail(`a ${kind} inside a title`);
    if (!section && sections.length) fail(`a ${kind} after a folded part, outside one: its place would be lost`);
    block = { kind, center, runs: [] };
  };
  const end = () => {
    const runs = tidy(block.runs);
    if (runs.length) (section ? section.blocks : lead).push({ kind: block.kind, center: block.center, runs });
    block = null;
  };

  for (const piece of String(html).matchAll(PIECE)) {
    const [, closing, name, attrs, selfClosed, text, stray] = piece;
    if (stray) fail('a < that opens no tag');
    if (text !== undefined) {
      const said = words(text);
      if (title !== null) title += said;
      else if (block) block.runs.push({ text: said, bold });
      else if (said.replace(GAPS, '')) fail(`words in no block: «${said.trim().slice(0, 40)}»`);
      continue;
    }
    const tag = name.toLowerCase();
    if (closing) {
      if (attrs || selfClosed) fail(`</${tag}> with more to it`);
      const was = open.pop();
      if (!was || was.tag !== tag) fail(`</${tag}> closes ${was ? `<${was.tag}>` : 'nothing'}`);
      if (was.block) end();
      else if (tag === 'b') bold = false;
      else if (tag === 'summary') {
        section.title = title.replace(GAPS, ' ').replace(/^ | $/g, '');
        if (!section.title) fail('a folded part with no title');
        title = null;
      } else if (tag === 'details') {
        if (!section.title) fail('a folded part with no title');
        sections.push(section);
        section = null;
      }
      continue;
    }
    const said = attributes(attrs, tag);
    if (tag === 'br') {
      if (!block) fail('a line break in no block');
      block.runs.push(BREAK);
      continue;
    }
    if (selfClosed) fail(`<${tag}/> closes itself`);
    if (tag === 'b') {
      if (!block) fail('bold words in no block');
      if (bold) fail('bold inside bold');
      bold = true;
      open.push({ tag, block: false });
    } else if (tag === 'p') {
      begin(/font-weight:\s*700\s*(;|$)/.test(said.style || '') ? 'key' : 'text', said.align === 'center');
      open.push({ tag, block: true });
    } else if (tag === 'li') {
      if (inside() !== 'ul') fail('a line of a list in no list');
      begin('item');
      open.push({ tag, block: true });
    } else if (tag === 'div') {
      // The example's box is the <div> with the line down its left (mcup-rules.js: S.ex); any other only wraps.
      const example = /border-left:/.test(said.style || '');
      if (example) begin('example');
      else if (block || title !== null) fail('a wrapper inside a block');
      open.push({ tag, block: example });
    } else if (tag === 'ul') {
      if (block || title !== null) fail('a list inside a block');
      open.push({ tag, block: false });
    } else if (tag === 'details') {
      if (block || title !== null) fail('a folded part inside a block');
      if (section) fail('a folded part inside a folded part');
      section = { title: '', blocks: [] };
      open.push({ tag, block: false });
    } else if (tag === 'summary') {
      if (inside() !== 'details' || section.title || section.blocks.length || block) fail('a title that does not begin a folded part');
      title = '';
      open.push({ tag, block: false });
    } else {
      fail(`<${tag}>, which this does not read`);
    }
  }
  if (open.length) fail(`<${open[open.length - 1].tag}> is never closed`);
  return { lead, sections };
}

const frozen = (doc) => {
  const blocks = (list) => Object.freeze(list.map(b => Object.freeze({ ...b, runs: Object.freeze(b.runs.map(r => Object.freeze({ ...r }))) })));
  return Object.freeze({
    lead: blocks(doc.lead),
    sections: Object.freeze(doc.sections.map(s => Object.freeze({ title: s.title, blocks: blocks(s.blocks) }))),
  });
};

// Each rulebook is read once: its words do not change while the app runs.
const READ = new Map();
function rulebook(key, html) {
  if (!READ.has(key)) READ.set(key, frozen(rulesFromHTML(html())));
  return READ.get(key);
}

// A team event's block by its format. A Map, so that a format named after something every object has finds none.
const TEAM_BLOCK = new Map([['scramble', scrambleRulesHTML], ['fourball', fourballRulesHTML], ['foursome', foursomesRulesHTML]]);

/**
 * A tournament's rulebook, V1's choice (tnInfoHTML): a cup's is the club's M
 * Cup document, a plain draw's the match play primer, a team event's its
 * format's block. null for a tournament of players each on their own ball.
 * The same document every time, and not to be changed.
 */
export function tournamentRules(tn) {
  const kind = tnKind(tn);
  if (kind === 'ryder') return rulebook('ryder', ryderRulesHTML);
  if (kind === 'match') return rulebook('match', matchRulesHTML);
  const block = TEAM_BLOCK.get(tn?.format);
  return block ? rulebook(`team:${tn.format}`, block) : null;
}

/**
 * A game's rulebook, V1's choice (casualTeamRulesHTML): for a two-a-side
 * format, a line that frames it for one tee group and the format's block.
 * null for every other game.
 */
export function gameRules(game) {
  if (!isTeamFormat(game)) return null;
  const format = gameFormat(game);
  return rulebook(`game:${format}`, () => casualTeamRulesHTML(format));
}
