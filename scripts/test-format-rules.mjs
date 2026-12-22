// packages/core/src/format-rules.js — the format rulebooks read out of their
// HTML for a screen that draws none (the V2 app). V1 shows the HTML of
// packages/core/src/mcup-rules.js as it is written; the app shows what this
// reading makes of it. So this file holds the reading to the rulebook:
//
// - every word V1 shows is read, in V1's order, and no other;
// - each rulebook has the shape the app was built to draw (which part is a
//   paragraph, a list line, a worked example, a key line, and what is bold).
//   The words are free to change; a change of shape fails here, and whoever
//   made it looks at the rulebook in the app before writing the new shape
//   down in SHAPES;
// - markup the reading has no part for is refused, not guessed at;
// - a tournament and a game get the rulebook V1 gives them. V1 is not wired
//   to the shared choice, so its own lines are kept below as they stood on
//   2026-12-17, and the first test fails when src/app.js no longer has them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as book from '../packages/core/src/mcup-rules.js';
import { FORMATS, TEAM_FORMATS } from '../packages/core/src/game-formats.js';
import { gameRules, rulesFromHTML, tournamentRules } from '../packages/core/src/format-rules.js';

// Every string the rulebook file hands out.
const HTML = {
  ryder: book.ryderRulesHTML(),
  match: book.matchRulesHTML(),
  'game scramble': book.casualTeamRulesHTML('scramble'),
  'game fourball': book.casualTeamRulesHTML('fourball'),
  'game foursome': book.casualTeamRulesHTML('foursome'),
  scramble: book.scrambleRulesHTML(),
  fourball: book.fourballRulesHTML(),
  foursomes: book.foursomesRulesHTML(),
  singles: book.singlesRulesHTML(),
  playoff: book.playoffRulesHTML(),
  concepts: book.matchConceptsHTML(),
};
const DOCS = Object.fromEntries(Object.entries(HTML).map(([name, html]) => [name, rulesFromHTML(html)]));

const blocksOf = (doc) => [...doc.lead, ...doc.sections.flatMap(s => s.blocks)];
const said = (block) => block.runs.map(r => r.text).join('');
const count = (html, piece) => html.split(piece).length - 1;

// ---- V1's own lines, as src/app.js had them on 2026-12-17 ----

const V1_TOURNAMENT = `  const kind = tnKind(tn);
  const rules = kind === 'ryder' ? ryderRulesHTML()
    : kind === 'match' ? matchRulesHTML()
      : tnTeamRulesHTML(tn);`;
const V1_TEAM = `function tnTeamRulesHTML(tn) {
  const block = { scramble: scrambleRulesHTML, fourball: fourballRulesHTML, foursome: foursomesRulesHTML }[tn?.format];
  return block ? \`<div style="font-size:0.84rem;line-height:1.6;">\${block()}</div>\` : '';
}`;
const V1_GAME = `        \${isTeamFormat(game) ? \`
          <details style="margin-top:10px;">
            <summary style="font-size:0.78rem;font-weight:700;cursor:pointer;color:var(--text-secondary);">📖 \${t('mpRulesTitle')}</summary>
            \${casualTeamRulesHTML(gameFormat(game))}
          </details>\` : ''}`;

/** tnKind, as V1's page reads a tournament's kind (packages/core/src/matchplay.js). */
const v1Kind = (tn) => (!tn ? 'stroke'
  : tn.format === 'ryder' ? 'ryder'
    : tn.format === 'match' ? (tn.mp && (tn.mp.teams || tn.mp.sessions) ? 'ryder' : 'match')
      : 'stroke');

/** tnInfoHTML's rulebook, for the formats V1 has a tournament in. */
function v1TournamentRules(tn) {
  const kind = v1Kind(tn);
  if (kind === 'ryder') return book.ryderRulesHTML();
  if (kind === 'match') return book.matchRulesHTML();
  const block = { scramble: book.scrambleRulesHTML, fourball: book.fourballRulesHTML, foursome: book.foursomesRulesHTML }[tn?.format];
  return block ? `<div style="font-size:0.84rem;line-height:1.6;">${block()}</div>` : '';
}

test('V1 still chooses a rulebook by the lines kept here', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  for (const lines of [V1_TOURNAMENT, V1_TEAM, V1_GAME]) {
    assert.ok(app.includes(lines), `src/app.js no longer has:\n${lines}\nCarry the change into packages/core/src/format-rules.js and into the lines kept here.`);
  }
});

// ---- Every word, and no other ----

// The words a browser shows, found another way than the reading finds them:
// bold is only a look, so its tags go; every other tag ends a word.
const SIGNS = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': '\u00a0' };
const wordsShown = (html) => html
  .replace(/<\/?b>/g, '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&(amp|lt|gt|quot|nbsp);/g, (sign) => SIGNS[sign])
  .split(/[ \t\n\r\f]+/).filter(Boolean);
const wordsRead = (doc) => [
  ...doc.lead.map(said),
  ...doc.sections.flatMap(s => [s.title, ...s.blocks.map(said)]),
].join(' ').split(/[ \t\n\r\f]+/).filter(Boolean);

test('every word of every rulebook is read, in its place', () => {
  for (const [name, html] of Object.entries(HTML)) {
    const shown = wordsShown(html);
    assert.ok(shown.length > 20, name);
    assert.deepEqual(wordsRead(DOCS[name]), shown, name);
  }
});

test('a part\'s title is its summary', () => {
  for (const [name, html] of Object.entries(HTML)) {
    const titles = [...html.matchAll(/<summary[^>]*>([^<]*)<\/summary>/g)].map(m => m[1]);
    assert.equal(titles.length, count(html, '<details'), name);
    assert.deepEqual(DOCS[name].sections.map(s => s.title), titles, name);
  }
});

test('what is bold in the rulebook is bold when read, and a line ends where it ends there', () => {
  for (const [name, html] of Object.entries(HTML)) {
    const runs = blocksOf(DOCS[name]).flatMap(b => b.runs);
    const bare = (text) => text.replace(/[ \t\n\r\f]+/g, ' ').replace(/^ | $/g, '');
    const bold = [...html.matchAll(/<b>([^<]*)<\/b>/g)].map(m => bare(m[1]));
    assert.equal(bold.length, count(html, '<b>'), name);
    assert.deepEqual(runs.filter(r => r.bold).map(r => bare(r.text)), bold, name);
    assert.equal(runs.filter(r => r.text === '\n').length, count(html, '<br/>'), name);
    // A list line is a line of a list, and a paragraph a paragraph, whatever each looks like.
    assert.equal(blocksOf(DOCS[name]).filter(b => b.kind === 'item').length, count(html, '<li'), name);
    assert.equal(blocksOf(DOCS[name]).filter(b => b.kind === 'text' || b.kind === 'key').length, count(html, '<p '), name);
  }
});

// ---- The shape the app draws ----

// A rulebook as its parts: what stands before the first folded part, then each
// folded part's blocks. 'key center' is the key line set in the middle.
const FOURBALL = ['text', 'example', 'key', 'text'];
const FOURSOMES = ['text', 'text', 'key', 'text'];
const SINGLES = ['text', 'example', 'key'];
const PLAYOFF = ['text', 'item', 'item', 'item', 'example', 'key'];
const CONCEPTS = ['text', 'text', 'text', 'text'];
const SCRAMBLE = ['text', 'text', 'example', 'key', 'text', 'text', 'text'];
const SHAPES = {
  ryder: { lead: ['text', 'item', 'item', 'item', 'item', 'item'], sections: [FOURBALL, FOURSOMES, SINGLES, PLAYOFF, CONCEPTS, ['text', 'key center', 'text']] },
  match: { lead: ['text', 'item', 'item', 'item', 'item', 'item', 'item'], sections: [] },
  'game scramble': { lead: ['text'], sections: [SCRAMBLE] },
  'game fourball': { lead: ['text'], sections: [FOURBALL] },
  'game foursome': { lead: ['text'], sections: [FOURSOMES] },
  scramble: { lead: [], sections: [SCRAMBLE] },
  fourball: { lead: [], sections: [FOURBALL] },
  foursomes: { lead: [], sections: [FOURSOMES] },
  singles: { lead: [], sections: [SINGLES] },
  playoff: { lead: [], sections: [PLAYOFF] },
  concepts: { lead: [], sections: [CONCEPTS] },
};
const kinds = (blocks) => blocks.map(b => (b.center ? `${b.kind} center` : b.kind));

test('each rulebook has the shape the app draws', () => {
  assert.deepEqual(Object.keys(SHAPES), Object.keys(HTML));
  for (const [name, doc] of Object.entries(DOCS)) {
    assert.deepEqual({ lead: kinds(doc.lead), sections: doc.sections.map(s => kinds(s.blocks)) }, SHAPES[name],
      `${name}: the rulebook's shape changed. Look at it in the app (a tournament's «Мэдээлэл», a team game's page), then write the new shape down here.`);
  }
});

test('the M Cup document numbers its four formats, and a block on its own has no number', () => {
  const titles = DOCS.ryder.sections.map(s => s.title);
  assert.deepEqual(titles.map(x => /^[0-9]+\. /.exec(x)?.[0] || ''), ['1. ', '2. ', '3. ', '4. ', '', '']);
  for (const [name, at] of [['fourball', 0], ['foursomes', 1], ['singles', 2], ['playoff', 3]]) {
    assert.equal(`${at + 1}. ${DOCS[name].sections[0].title}`, titles[at]);
    assert.deepEqual(DOCS[name].sections[0].blocks, DOCS.ryder.sections[at].blocks);
  }
  assert.deepEqual(DOCS.concepts.sections[0], DOCS.ryder.sections[4]);
});

test('a block is tidy: no empty run, no doubled space, no line that begins or ends with one', () => {
  for (const [name, doc] of Object.entries(DOCS)) {
    for (const block of blocksOf(doc)) {
      const where = `${name}: ${said(block).slice(0, 30)}`;
      assert.ok(block.runs.length > 0, where);
      block.runs.forEach((run, i) => {
        assert.deepEqual(Object.keys(run), ['text', 'bold'], where);
        assert.equal(typeof run.bold, 'boolean', where);
        assert.ok(run.text.length > 0, where);
        if (run.text === '\n') assert.equal(run.bold, false, where);
        else assert.doesNotMatch(run.text, /[\t\n\r\f]| {2}/, where);
        const next = block.runs[i + 1];
        if (next && run.text !== '\n' && next.text !== '\n') assert.notEqual(run.bold, next.bold, where);
      });
      for (const line of said(block).split('\n')) {
        assert.ok(line.length > 0, where);
        assert.doesNotMatch(line, /^ | $/, where);
      }
    }
    for (const section of doc.sections) {
      assert.doesNotMatch(section.title, /^ | $|[\t\n\r\f]| {2}/, name);
      assert.ok(section.blocks.length > 0, name);
    }
  }
});

// ---- The reading itself, on markup written for the test ----

const run = (text, bold = false) => ({ text, bold });
const BR = run('\n');
const block = (kind, runs, center = false) => ({ kind, center, runs });
const lead = (html) => rulesFromHTML(html).lead;

test('a paragraph, a list line, an example and a key line are told apart', () => {
  assert.deepEqual(rulesFromHTML(`
    <div style="font-size:0.84rem;">
      <p style="margin:8px 0 0;">One.</p>
      <ul style="list-style:none;"><li style="margin:4px;">Two</li><li>Three</li></ul>
      <div style="padding:8px;border-left:3px solid gold;">Four</div>
      <p style="margin:10px 0 0;font-weight:700;">Five</p>
      <p style="font-weight: 700" align="center">Six</p>
      <p>Seven</p>
    </div>`), {
    lead: [
      block('text', [run('One.')]), block('item', [run('Two')]), block('item', [run('Three')]), block('example', [run('Four')]),
      block('key', [run('Five')]), block('key', [run('Six')], true), block('text', [run('Seven')]),
    ],
    sections: [],
  });
});

test('a key line is the paragraph of weight 700, and no other', () => {
  const kindOf = (style) => lead(`<p style="${style}">a</p>`)[0].kind;
  for (const style of ['font-weight:700;', 'font-weight:700', 'margin:10px 0 0;font-weight: 700 ;color:red;', 'font-weight:\n700']) assert.equal(kindOf(style), 'key', style);
  for (const style of ['font-weight:800;', 'font-weight:600;', 'font-weight:7000;', 'font-weight:700px;', 'font-weight:bold;', 'margin:700;', '']) {
    assert.equal(kindOf(style), 'text', style);
  }
  assert.equal(lead('<p>a</p>')[0].kind, 'text');
  // Only a <div> is an example, by the line down its left.
  assert.equal(lead('<p style="border-left:3px solid gold;">a</p>')[0].kind, 'text');
  assert.equal(lead('<div style="font-weight:700;border-left:3px solid gold;">a</div>')[0].kind, 'example');
  assert.throws(() => lead('<div style="font-weight:700;">a</div>'), /words in no block/);
  assert.throws(() => lead('<div style="border-right:3px solid gold;">a</div>'), /words in no block/);
});

test('a folded part is a section, its summary the title', () => {
  assert.deepEqual(rulesFromHTML(`<p>Before</p>
    <details style="margin-top:8px;"><summary style="font-weight:800;"> 1.  FOUR
      BALL </summary><p>In it</p><ul><li>a</li></ul></details>
    <details><summary>Two</summary></details>`), {
    lead: [block('text', [run('Before')])],
    sections: [{ title: '1. FOUR BALL', blocks: [block('text', [run('In it')]), block('item', [run('a')])] }, { title: 'Two', blocks: [] }],
  });
});

test('spaces and line ends fold as a browser folds them', () => {
  assert.deepEqual(lead('<p>  a \n\t b  </p>'), [block('text', [run('a b')])]);
  assert.deepEqual(lead('<p>a <b> b </b> c</p>'), [block('text', [run('a '), run('b ', true), run('c')])]);
  assert.deepEqual(lead('<p>a<b>b</b>c</p>'), [block('text', [run('a'), run('b', true), run('c')])]);
  assert.deepEqual(lead('<p><b>a</b> <b>b</b></p>'), [block('text', [run('a', true), run(' '), run('b', true)])]);
  assert.deepEqual(lead('<p><b>a</b>\n<b>b</b> </p>'), [block('text', [run('a', true), run(' '), run('b', true)])]);
  assert.deepEqual(lead('<p>a<b></b>b <b> </b> c</p>'), [block('text', [run('ab c')])]);
  // A no-break space is a letter like any other.
  assert.deepEqual(lead('<p>\u00a0a\u00a0\u00a0b\u00a0</p>'), [block('text', [run('\u00a0a\u00a0\u00a0b\u00a0')])]);
  // Nothing but space is no block at all.
  assert.deepEqual(lead('<p> \n </p><p></p><p><b> </b></p>'), []);
});

test('a line break is a run of its own, and the lines around it are trimmed', () => {
  assert.deepEqual(lead('<p>a <br/>\n   b<br> c</p>'), [block('text', [run('a'), BR, run('b'), BR, run('c')])]);
  assert.deepEqual(lead('<p>a <b>b </b> <br/> <b> c</b></p>'), [block('text', [run('a '), run('b', true), BR, run('c', true)])]);
  // A line end between two tags is a space or nothing: never a break.
  assert.deepEqual(lead('<p>a<br/>\n<b>b</b>\n<b>c</b></p>'), [block('text', [run('a'), BR, run('b', true), run(' '), run('c', true)])]);
  // An empty line stays; the break that ends a block draws nothing.
  assert.deepEqual(lead('<p><br/>a<br/><br/>b<br/></p>'), [block('text', [BR, run('a'), BR, BR, run('b')])]);
  assert.deepEqual(lead('<p>a<br/><br/></p>'), [block('text', [run('a'), BR])]);
  assert.deepEqual(lead('<p><br/></p>'), []);
});

test('a sign is read as a browser reads it, and an & that begins none stays', () => {
  assert.equal(said(lead('<p>4&3 &amp; R&D &lt;b&gt; &quot;q&quot; &apos;s&apos; &#189; &#x41;&#X42; a&nbsp;b &amp;amp;</p>')[0]),
    '4&3 & R&D <b> "q" \'s\' ½ AB a\u00a0b &amp;');
  // A space written as a sign folds like one typed.
  assert.equal(said(lead('<p>a &#32;&#10; b</p>')[0]), 'a b');
  assert.equal(rulesFromHTML('<details><summary>A &amp; B</summary></details>').sections[0].title, 'A & B');
});

test('a tag may be written in capitals', () => {
  assert.deepEqual(rulesFromHTML('<DETAILS><SUMMARY>T</SUMMARY><P>a<B>b</B><BR/>c</P></DETAILS>'),
    { lead: [], sections: [{ title: 'T', blocks: [block('text', [run('a'), run('b', true), BR, run('c')])] }] });
});

test('markup the reading has no part for is refused', () => {
  const refused = [
    // another tag
    ['<p>a <i>b</i></p>', /<i>, which this does not read/],
    ['<p>a <span style="color:red;">b</span></p>', /<span>, which this does not read/],
    ['<p>a <a href="https://example.com">b</a></p>', /<a> says href=/],
    ['<p><img src="x.png"/></p>', /<img> says src=/],
    ['<h4>Title</h4>', /<h4>, which this does not read/],
    ['<ol><li>a</li></ol>', /<ol>, which this does not read/],
    ['<script>x</script>', /<script>, which this does not read/],
    ['<table></table>', /<table>, which this does not read/],
    // another attribute, or one where it means nothing
    ['<p class="x">a</p>', /<p> says class="x"/],
    ['<p onclick="x()">a</p>', /<p> says onclick=/],
    ['<p><b style="color:red;">a</b></p>', /<b> says style=/],
    ['<p>a<br style="display:none;"/>b</p>', /<br> says style=/],
    ['<div align="center"><p>a</p></div>', /<div> says align="center"/],
    ['<p align="right">a</p>', /<p> says align="right"/],
    ['<p style=\'margin:0;\'>a</p>', /a < that opens no tag/],
    ['<p hidden>a</p>', /a < that opens no tag/],
    ['<!-- a note --><p>a</p>', /a < that opens no tag/],
    ['<p>a < b</p>', /a < that opens no tag/],
    // a block inside a block
    ['<p>a<p>b</p></p>', /a text inside a text/],
    ['<ul><li>a<p>b</p></li></ul>', /a text inside a item/],
    ['<p>a<div style="border-left:1px;">b</div></p>', /a example inside a text/],
    ['<div style="border-left:1px;">a<div style="border-left:1px;">b</div></div>', /a example inside a example/],
    ['<p>a<div>b</div></p>', /a wrapper inside a block/],
    ['<p>a<ul><li>b</li></ul></p>', /a list inside a block/],
    ['<p>a<details><summary>T</summary></details></p>', /a folded part inside a block/],
    ['<details><summary>T<p>a</p></summary></details>', /a text inside a title/],
    ['<details><summary>T<div>a</div></summary></details>', /a wrapper inside a block/],
    ['<details><summary>T<ul></ul></summary></details>', /a list inside a block/],
    // words, bold or a break where no block is
    ['<div>a</div>', /words in no block: «a»/],
    ['<ul>a<li>b</li></ul>', /words in no block/],
    ['<details><summary>T</summary>a</details>', /words in no block/],
    ['a<p>b</p>', /words in no block/],
    ['<div><b>a</b></div>', /bold words in no block/],
    ['<details><summary><b>T</b></summary></details>', /bold words in no block/],
    ['<div><br/></div>', /a line break in no block/],
    ['<details><summary>T<br/>U</summary></details>', /a line break in no block/],
    ['<li>a</li>', /a line of a list in no list/],
    ['<ul><div><li>a</li></div></ul>', /a line of a list in no list/],
    ['<p><b>a<b>b</b></b></p>', /bold inside bold/],
    // a folded part that is not one
    ['<details><p>a</p></details>', /a folded part with no title/],
    ['<details><summary> </summary><p>a</p></details>', /a folded part with no title/],
    ['<details><summary> </summary><summary>T</summary></details>', /a folded part with no title/],
    ['<details><p>a</p><summary>T</summary></details>', /a title that does not begin a folded part/],
    ['<details><summary>T</summary><summary>U</summary></details>', /a title that does not begin a folded part/],
    ['<details><div><summary>T</summary></div></details>', /a title that does not begin a folded part/],
    ['<summary>T</summary>', /a title that does not begin a folded part/],
    ['<details><summary>T</summary><details><summary>U</summary></details></details>', /a folded part inside a folded part/],
    // what stands after a folded part, outside one: it would be drawn before it
    ['<details><summary>T</summary></details><p>after</p>', /a text after a folded part, outside one/],
    ['<details><summary>T</summary></details><ul><li>after</li></ul>', /a item after a folded part, outside one/],
    // tags that do not pair
    ['<p>a', /<p> is never closed/],
    ['<div><p>a</p>', /<div> is never closed/],
    ['<p>a</p></p>', /<\/p> closes nothing/],
    ['<p><b>a</p></b>', /<\/p> closes <b>/],
    ['<p>a</div>', /<\/div> closes <p>/],
    ['<p>a<br></br></p>', /<\/br> closes <p>/],
    ['<p/>', /<p\/> closes itself/],
    ['<p>a<b/>b</p>', /<b\/> closes itself/],
    ['<p>a</p style="margin:0;">', /<\/p> with more to it/],
    ['<p>a</p/>', /<\/p> with more to it/],
    // a sign that is none
    ['<p>&copy; 2026</p>', /a sign this does not know: &copy;/],
    ['<p>&#0;</p>', /a sign that is none: &#0;/],
    ['<p>&#x110000;</p>', /a sign that is none: &#x110000;/],
    ['<p>&#xD800;</p>', /a sign that is none: &#xD800;/],
    ['<details><summary>&bogus;</summary></details>', /a sign this does not know: &bogus;/],
  ];
  for (const [html, why] of refused) {
    assert.throws(() => rulesFromHTML(html), (e) => e instanceof Error && e.message.startsWith('format-rules: ') && why.test(e.message),
      `${html} was read, or refused for another reason`);
  }
});

test('what is not a string is read as its words', () => {
  assert.deepEqual(rulesFromHTML(''), { lead: [], sections: [] });
  assert.deepEqual(rulesFromHTML(' \n '), { lead: [], sections: [] });
  for (const odd of [null, undefined, 12, {}]) assert.throws(() => rulesFromHTML(odd), /words in no block/);
});

// ---- Whose rulebook ----

const CUP = { format: 'ryder' };
const TOURNAMENTS = [
  ['a cup', CUP, 'ryder'],
  ['a draw between two teams', { format: 'match', mp: { teams: { a: { name: 'A' }, b: { name: 'B' } } } }, 'ryder'],
  ['a draw played in sessions', { format: 'match', mp: { sessions: { s1: { format: 'fourball' } } } }, 'ryder'],
  ['a plain draw', { format: 'match', mp: { matches: {} } }, 'match'],
  ['a draw with nothing in it yet', { format: 'match' }, 'match'],
  ['a scramble', { format: 'scramble', teamSize: 2 }, 'scramble'],
  ['a fourball', { format: 'fourball' }, 'fourball'],
  ['a foursome', { format: 'foursome' }, 'foursomes'],
];

test('a tournament has the rulebook V1 gives it', () => {
  for (const [what, tn, name] of TOURNAMENTS) {
    const html = v1TournamentRules(tn);
    assert.ok(html, what);
    assert.deepEqual(tournamentRules(tn), rulesFromHTML(html), what);
    // V1 wraps a team event's block, and the wrapper is nothing that is drawn.
    assert.deepEqual(tournamentRules(tn), DOCS[name], what);
  }
  // A team event's is its block alone: no line before it, one folded part.
  for (const format of TEAM_FORMATS) {
    const doc = tournamentRules({ format });
    assert.deepEqual([doc.lead.length, doc.sections.length], [0, 1], format);
  }
});

test('a tournament each plays on their own ball has no rulebook, nor has one of no known format', () => {
  for (const tn of [{ format: 'stroke' }, { format: 'stroke', scoring: 'stableford' }, {}, { format: '' }, { format: 'skins' }, { format: 'Scramble' },
    { format: 'scramble ' }, null, undefined]) {
    assert.equal(v1TournamentRules(tn), '', JSON.stringify(tn));
    assert.equal(tournamentRules(tn), null, JSON.stringify(tn));
  }
  for (const format of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf', 7, 0, true, ['scramble'], { format: 'scramble' }]) {
    assert.equal(tournamentRules({ format }), null, String(format));
  }
});

test('a game of a two-a-side format has its format\'s rulebook under a line of its own, and no other game has one', () => {
  assert.deepEqual(TEAM_FORMATS, ['scramble', 'fourball', 'foursome']);
  for (const format of FORMATS) {
    const html = book.casualTeamRulesHTML(format);
    const doc = gameRules({ id: 'g1', format });
    if (!TEAM_FORMATS.includes(format)) {
      assert.equal(html, '', format);
      assert.equal(doc, null, format);
      continue;
    }
    assert.deepEqual(doc, rulesFromHTML(html), format);
    assert.deepEqual(doc, DOCS[`game ${format}`], format);
    // The line, then the format's block as a tournament has it.
    assert.deepEqual([doc.lead.length, doc.sections.length], [1, 1], format);
    assert.deepEqual(doc.sections, tournamentRules({ format }).sections, format);
  }
  for (const game of [null, undefined, {}, { format: 'ryder' }, { format: 'constructor' }, { format: 'Scramble' }, { format: ['scramble'] }]) {
    assert.equal(gameRules(game), null, JSON.stringify(game));
  }
});

test('a rulebook is read once, and nobody can change it', () => {
  assert.equal(tournamentRules(CUP), tournamentRules({ format: 'match', mp: { teams: {} } }));
  assert.equal(tournamentRules({ format: 'scramble' }), tournamentRules({ format: 'scramble', id: 'other' }));
  assert.equal(gameRules({ format: 'fourball' }), gameRules({ format: 'fourball', id: 'other' }));
  assert.notEqual(gameRules({ format: 'fourball' }), tournamentRules({ format: 'fourball' }));
  for (const doc of [tournamentRules(CUP), tournamentRules({ format: 'match' }), ...TEAM_FORMATS.flatMap(format => [tournamentRules({ format }), gameRules({ format })])]) {
    const parts = [doc, doc.lead, doc.sections, ...doc.sections, ...doc.sections.map(s => s.blocks), ...blocksOf(doc), ...blocksOf(doc).map(b => b.runs),
      ...blocksOf(doc).flatMap(b => b.runs)];
    for (const part of parts) assert.ok(Object.isFrozen(part));
    for (const section of doc.sections) assert.throws(() => { section.title = 'x'; }, TypeError);
    assert.throws(() => { doc.lead = []; }, TypeError);
    assert.throws(() => { blocksOf(doc)[0].runs[0].text = 'x'; }, TypeError);
    assert.throws(() => { blocksOf(doc)[0].runs.push({ text: 'x', bold: false }); }, TypeError);
  }
  // A reading made by hand is the caller's own.
  const own = rulesFromHTML('<p>a</p>');
  own.lead[0].runs[0].text = 'b';
  assert.equal(said(rulesFromHTML('<p>a</p>').lead[0]), 'a');
});
