import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BAND_FROM, BAR_HEIGHT, CUP, EDGE_HEIGHT, FPS, HALF_HEIGHT, HALF_WIDTH, LAP, PLUS_RISE, RISE, UNDER_BAR,
  atRest, ballY, cupDepth, flight, halfCupPath, partWay, placeCentres, smooth, tracks,
} from '../src/ui/tab-bar-model.ts';

// The numbers a move is held to here are the design's own: the prototype's
// bar («UB Golf Prototype»), its lines run on a clock of sixty frames to the
// second, and what it had for the cup at the frames named.

const near = (got: number, want: number, what: string, within = 5e-4) =>
  assert.ok(Math.abs(got - want) <= within, `${what}: ${got}, not ${want}`);

const HOME = 0, PLAY = 1, PLUS = 2, CLUB = 3, ACCOUNT = 4;
const PHONE = placeCentres(390), NARROW = placeCentres(320);
const from = (x: number) => ({ x, v: 0, turn: 0 });

test('the cup is the design\'s: a ball of 20 in a scoop of 25, met by fillets of 12', () => {
  assert.deepEqual(
    { ball: CUP.ball, gap: CUP.gap, fillet: CUP.fillet, lift: CUP.lift, scoop: CUP.scoop, depth: CUP.depth },
    { ball: 20, gap: 5, fillet: 12, lift: 2, scoop: 25, depth: 23 });
  near(CUP.half, 34.2491, 'half the cup\'s width');
  near(CUP.join, 23.1413, 'where the scoop meets a fillet');
  near(CUP.joinDepth, 7.4595, 'how deep the cup is there');

  // Flat beyond the cup, deepest at its centre, the same either side, and deeper all the way in.
  assert.equal(cupDepth(CUP.half), 0);
  assert.equal(cupDepth(-60), 0);
  assert.equal(cupDepth(0), 23);
  for (let dx = 0.5; dx < CUP.half; dx += 0.5) {
    assert.equal(cupDepth(-dx), cupDepth(dx));
    assert.ok(cupDepth(dx) < cupDepth(dx - 0.5), `deeper at ${dx - 0.5} than at ${dx}`);
  }
  // The scoop and the fillet meet at one point: no step in the edge.
  near(cupDepth(CUP.join - 1e-7), cupDepth(CUP.join + 1e-7), 'either side of the join', 1e-5);

  // The ball's centre is 2 points above the bar's edge, with the gap of 5 under the ball.
  assert.equal(ballY(1), -2);
  assert.equal(cupDepth(0) - (ballY(1) + CUP.ball), CUP.gap);
});

test('the bar is 64 points high and a screen reaches 24 under its edge, deeper than the cup at rest', () => {
  assert.equal(BAR_HEIGHT, 64);
  assert.equal(UNDER_BAR, 24);
  assert.ok(UNDER_BAR > CUP.depth, 'the page is behind the whole of the cup');
});

test('the cup is drawn in two halves that overlap on its centre line', () => {
  assert.equal(halfCupPath('left'), 'M0 0A12 12 0 0 1 11.11 7.46A25 25 0 0 0 34.25 23A25 25 0 0 0 36 22.94V40H0Z');
  assert.equal(halfCupPath('right'), 'M36 0A12 12 0 0 0 24.89 7.46A25 25 0 0 1 1.75 23A25 25 0 0 1 0 22.94V40H36Z');
  assert.equal(HALF_WIDTH, 36);
  near(LAP, HALF_WIDTH - CUP.half, 'the overlap', 1e-12);
  assert.ok(LAP > 1, 'more than a point each');
});

test('the pieces of the bar cover it whatever the cup does', () => {
  // The flat edge at either side of the cup reaches into the plain band, and so does a half of the cup.
  assert.ok(EDGE_HEIGHT > BAND_FROM && HALF_HEIGHT > BAND_FROM && BAND_FROM < BAR_HEIGHT);
  // The «+» stands within the room the bar keeps over its edge.
  assert.ok(RISE >= PLUS_RISE);

  const moves = [];
  for (const width of [320, 390, 768]) {
    const c = placeCentres(width);
    for (const a of [HOME, PLAY, CLUB, ACCOUNT]) for (const b of [HOME, PLAY, CLUB, ACCOUNT]) if (a !== b) moves.push(flight(from(c[a]), c[b]));
  }
  // …and a move turned round on its way, early and late.
  const there = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  for (const frame of [3, 13, 31, 45]) moves.push(flight(partWay(there, frame / 66), PHONE[PLAY]));
  assert.equal(moves.length, 40);

  for (const f of moves) {
    for (const q of f.frames) {
      // The cup never reaches the band, and a half of it, however shallow, always does.
      assert.ok(CUP.depth * q.depth < BAND_FROM - 4, `a cup ${CUP.depth * q.depth} deep`);
      assert.ok(HALF_HEIGHT * q.depth > BAND_FROM + 4, `a half ${HALF_HEIGHT * q.depth} deep`);
      // The ball stays within the room over the edge.
      assert.ok(ballY(q.depth) - CUP.ball >= -RISE + 4, `the ball's top at ${ballY(q.depth) - CUP.ball}`);
    }
  }
});

test('five places of one width, 4 points in from either side', () => {
  PHONE.forEach((x, i) => near(x, [42.2, 118.6, 195, 271.4, 347.8][i], `place ${i}`, 1e-9));
  NARROW.forEach((x, i) => near(x, [35.2, 97.6, 160, 222.4, 284.8][i], `place ${i}`, 1e-9));
  assert.equal(placeCentres(390, 4).length, 4);
});

test('a smooth step', () => {
  assert.equal(smooth(26, 62, 10), 0);
  assert.equal(smooth(26, 62, 26), 0);
  assert.equal(smooth(26, 62, 44), 0.5);
  assert.equal(smooth(26, 62, 62), 1);
  assert.equal(smooth(26, 62, 300), 1);
});

test('Нүүр to Account on a phone is the prototype\'s move, frame for frame', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  assert.equal(f.frames.length, 67);
  near(f.seconds, 1.1, 'seconds', 1e-12);
  assert.equal(f.to, PHONE[ACCOUNT]);

  // The first frame is the start itself.
  assert.deepEqual(f.frames[0], { x: 42.2, v: 0, left: 1, right: 1, depth: 1, turn: 0, mix: 0 });
  // frame: x, v, left, right, depth, turn, mix
  const PROTOTYPE: [number, number, number, number, number, number, number, number][] = [
    [1, 45.0637, 278.252, 1.2389, 1.0562, 1, 6.747, 0],
    [6, 104.4672, 954.263, 1.8194, 1.1928, 1, 146.703, 0],
    [12, 202.0889, 911.372, 1.7826, 1.1841, 1, 376.702, 0.6432],
    [18, 277.6605, 599.728, 1.5150, 1.1212, 1, 554.750, 1],
    [24, 322.1446, 314.258, 1.2699, 1.0635, 1, 659.555, 1],
    [30, 343.1931, 130.018, 1.1116, 1.0263, 1.0472, 709.146, 1],
    [36, 350.6774, 35.033, 1.0301, 1.0071, 1.0357, 726.779, 1],
    [42, 351.8549, -3.421, 1.0007, 1.0029, 0.9775, 729.553, 1],
    [50, 350.4105, -13.372, 1.0027, 1.0115, 1.0060, 726.150, 1],
    [60, 348.6224, -7.372, 1.0015, 1.0063, 0.9985, 721.938, 1],
    [65, 348.1494, -4.251, 1.0009, 1.0037, 1.0000, 720.823, 1],
  ];
  for (const [n, x, v, left, right, depth, turn, mix] of PROTOTYPE) {
    const q = f.frames[n];
    near(q.x, x, `frame ${n}, x`, 1e-4);
    near(q.v, v, `frame ${n}, speed`, 1e-3);
    near(q.left, left, `frame ${n}, left`, 1e-4);
    near(q.right, right, `frame ${n}, right`, 1e-4);
    near(q.depth, depth, `frame ${n}, depth`, 1e-4);
    near(q.turn, turn, `frame ${n}, turn`, 1e-3);
    near(q.mix, mix, `frame ${n}, mix`, 1e-4);
  }
  // At rest, exactly there, the ball the right way up after two whole turns.
  assert.deepEqual(f.frames[66], { x: PHONE[ACCOUNT], v: 0, left: 1, right: 1, depth: 1, turn: 720, mix: 1 });
});

test('the cup drags behind and runs a little past', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  // Going right, the left side is the trailing one: drawn out to 1.85 at the most, the leading side to 1.2.
  for (const q of f.frames) {
    if (q.v > 0) assert.ok(q.left >= q.right);
    if (q.v < 0) assert.ok(q.right >= q.left);
    assert.ok(q.left >= 1 && q.left <= 1.85 + 1e-12 && q.right >= 1 && q.right <= 1.85 + 1e-12);
  }
  const hop = flight(from(PHONE[HOME]), PHONE[PLAY]);
  near(hop.frames[6].left, 1.85, 'the trailing side at full speed', 1e-12);
  near(hop.frames[6].right, 1.2, 'the leading side at full speed', 1e-12);

  // It goes 4 points past Account, a little over a hundredth of the way, and comes back.
  const furthest = Math.max(...f.frames.map(q => q.x));
  near(furthest - PHONE[ACCOUNT], 4.0877, 'past the place', 1e-3);
  assert.ok((furthest - PHONE[ACCOUNT]) / (PHONE[ACCOUNT] - PHONE[HOME]) < 0.015);
});

test('the cup sloshes once the ball is there, and the move is over half a second later', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  const way = PHONE[ACCOUNT] - PHONE[HOME];
  const landed = f.frames.findIndex(q => (q.x - PHONE[HOME]) / way >= 0.97);
  assert.equal(landed, 29);
  // Until then the cup is as deep as at rest.
  for (const q of f.frames.slice(0, landed + 1)) assert.equal(q.depth, 1);
  // Then deeper by 9% at the most, shallower by 2%, and still again.
  const depths = f.frames.map(q => q.depth);
  near(Math.max(...depths), 1.0885, 'the deepest', 1e-4);
  near(Math.min(...depths), 0.9769, 'the shallowest', 1e-4);
  assert.equal(depths.indexOf(Math.max(...depths)), 32);
  // Half a second of slosh after the frame it landed on, five frames more
  // until the cup is all but there, and then the frame at rest.
  assert.equal(f.frames.length - 1 - landed, 37);
  near(Math.abs(f.frames[65].x - PHONE[ACCOUNT]), 0.35, 'a third of a point off before the last frame', 0.01);
});

test('the same move the other way is its mirror image', () => {
  const there = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  const back = flight(from(PHONE[ACCOUNT]), PHONE[HOME]);
  assert.equal(back.frames.length, there.frames.length);
  there.frames.forEach((q, n) => {
    const m = back.frames[n];
    near(m.x, PHONE[HOME] + PHONE[ACCOUNT] - q.x, `frame ${n}, x`, 1e-9);
    near(m.v, -q.v, `frame ${n}, speed`, 1e-9);
    near(m.left, q.right, `frame ${n}, left`, 1e-12);
    near(m.right, q.left, `frame ${n}, right`, 1e-12);
    near(m.depth, q.depth, `frame ${n}, depth`, 1e-12);
    near(m.turn, -q.turn, `frame ${n}, turn`, 1e-9);
    near(m.mix, q.mix, `frame ${n}, mix`, 1e-12);
  });
  assert.equal(back.frames[66].turn, -720);
});

test('a hop to the next place: the prototype\'s too, and the ball goes once round', () => {
  const hop = flight(from(PHONE[HOME]), PHONE[PLAY]);
  assert.equal(hop.frames.length, 52);
  near(hop.frames[12].x, 99.5280, 'frame 12, x', 1e-4);
  near(hop.frames[12].turn, 270.132, 'frame 12, turn', 1e-3);
  near(hop.frames[24].depth, 1.0865, 'frame 24, depth', 1e-4);
  near(hop.frames[50].x, 118.6093, 'frame 50, x', 1e-4);
  assert.equal(hop.frames[51].turn, 360);

  // On a narrow phone a ball rolling to the next place turns less than half
  // way round (179°): it is given one whole turn all the same, so that it
  // does not slide there upright.
  const short = flight(from(NARROW[HOME]), NARROW[PLAY]);
  assert.ok(360 * (NARROW[PLAY] - NARROW[HOME]) / (2 * Math.PI * CUP.ball) < 180);
  assert.equal(short.frames.length, 52);
  near(short.frames[6].x, 57.9958, 'frame 6, x', 1e-4);
  near(short.frames[6].turn, 131.514, 'frame 6, turn', 1e-3);
  near(short.frames[18].turn, 343.657, 'frame 18, turn', 1e-3);
  assert.equal(short.frames[51].turn, 360);
  assert.equal(flight(from(NARROW[PLAY]), NARROW[HOME]).frames[51].turn, -360);
});

test('a move takes about a second: longer for a longer way, never more than a second and a quarter', () => {
  for (const width of [320, 360, 390, 430, 768, 1024]) {
    const c = placeCentres(width);
    for (const a of [HOME, PLAY, CLUB, ACCOUNT]) for (const b of [HOME, PLAY, CLUB, ACCOUNT]) {
      if (a === b) continue;
      const f = flight(from(c[a]), c[b]);
      assert.ok(f.seconds >= 0.85 - 1e-9 && f.seconds <= 1.25 + 1e-9, `${width}: ${a} to ${b} takes ${f.seconds}`);
      near(f.seconds, (f.frames.length - 1) / FPS, 'a frame every sixtieth of a second', 1e-12);
      const end = f.frames[f.frames.length - 1];
      assert.equal(end.x, c[b]);
      assert.ok(end.turn % 360 === 0, 'the ball the right way up');
      assert.deepEqual([end.v, end.left, end.right, end.depth, end.mix], [0, 1, 1, 1, 1]);
    }
  }
});

test('the ball shows the place it left, then the place it goes to', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  const way = PHONE[ACCOUNT] - PHONE[HOME];
  let before = 0;
  for (const q of f.frames) {
    const p = (q.x - PHONE[HOME]) / way;
    if (p <= 0.38) assert.equal(q.mix, 0);
    if (p >= 0.62) assert.equal(q.mix, 1);
    assert.ok(q.mix >= before, 'never back to the old drawing on the way there');
    before = q.mix;
  }
});

test('another place chosen on the way: the next move starts where the cup is, at its speed', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  // Thirteen frames in, as the prototype had it when «Тоглох» was pressed then.
  const at = partWay(f, 13 / 66);
  near(at.x, 216.8331, 'x', 1e-4);
  near(at.v, 866.107, 'speed', 1e-3);
  near(at.turn, 411.439, 'turn', 1e-3);
  near(at.mix, 0.8938, 'mix', 1e-4);

  const next = flight(at, PHONE[PLAY]);
  assert.equal(next.frames.length, 56);
  // It starts where it was, still going right…
  near(next.frames[0].x, at.x, 'the first frame, x', 1e-12);
  near(next.frames[0].v, at.v, 'the first frame, speed', 1e-12);
  near(next.frames[0].turn, at.turn, 'the first frame, turn', 1e-12);
  near(next.frames[1].x, 227.1898, 'frame 1, x', 1e-4);
  // …is on its way back six frames later, its right side the trailing one now…
  near(next.frames[6].x, 216.8230, 'frame 6, x', 1e-4);
  near(next.frames[6].v, -446.852, 'frame 6, speed', 1e-3);
  assert.deepEqual([next.frames[6].left, next.frames[6].right].map(n => Math.round(n * 1e9) / 1e9), [1.2, 1.85]);
  near(next.frames[13].turn, 174.582, 'frame 13, turn', 1e-3);
  near(next.frames[13].mix, 0.9103, 'frame 13, mix', 1e-4);
  near(next.frames[30].depth, 1.0562, 'frame 30, depth', 1e-4);
  // …and comes to rest under «Тоглох», the ball upright.
  assert.deepEqual(next.frames[55], { x: PHONE[PLAY], v: 0, left: 1, right: 1, depth: 1, turn: 0, mix: 1 });
});

test('part of the way through a move', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  // At its start, and on a frame: that frame.
  assert.deepEqual(partWay(f, 0), { x: 42.2, v: 0, turn: 0, mix: 0 });
  const twelve = partWay(f, 12 / 66);
  near(twelve.x, f.frames[12].x, 'x', 1e-9);
  near(twelve.v, f.frames[12].v, 'speed', 1e-9);
  // Between two frames: between them.
  const between = partWay(f, 12.5 / 66);
  near(between.x, (f.frames[12].x + f.frames[13].x) / 2, 'x', 1e-9);
  near(between.v, (f.frames[12].v + f.frames[13].v) / 2, 'speed', 1e-9);
  near(between.turn, (f.frames[12].turn + f.frames[13].turn) / 2, 'turn', 1e-9);
  near(between.mix, (f.frames[12].mix + f.frames[13].mix) / 2, 'mix', 1e-9);
  // Over, or what is no part of it: at rest there, the ball upright however many turns it made.
  for (const done of [1, 1.2]) assert.deepEqual(partWay(f, done), { x: PHONE[ACCOUNT], v: 0, turn: 0, mix: 1 });
  assert.deepEqual(partWay(f, -0.5), partWay(f, 0));
});

test('a cup at rest is a move of one frame', () => {
  const still = atRest(PHONE[CLUB]);
  assert.deepEqual(still, { frames: [{ x: PHONE[CLUB], v: 0, left: 1, right: 1, depth: 1, turn: 0, mix: 1 }], seconds: 0, to: PHONE[CLUB] });
  // Wherever it is asked, it is there.
  for (const p of [0, 0.4, 1]) assert.deepEqual(partWay(still, p), { x: PHONE[CLUB], v: 0, turn: 0, mix: 1 });

  const t = tracks(still, PHONE, PLUS, ACCOUNT);
  assert.deepEqual(t.at, [0]);
  assert.deepEqual(t.seen.map(s => s[0]), [1, 1, 1, 0, 1]);
  assert.deepEqual([t.faceOld[0], t.faceNew[0]], [0, 1]);
});

test('what the screen plays: a value a frame for everything that moves', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  const t = tracks(f, PHONE, PLUS, ACCOUNT);
  const n = f.frames.length;

  // From 0 to 1 at an even pace.
  assert.equal(t.at.length, n);
  assert.equal(t.at[0], 0);
  assert.equal(t.at[n - 1], 1);
  for (let i = 1; i < n; i++) near(t.at[i] - t.at[i - 1], 1 / (n - 1), `the step to frame ${i}`, 1e-12);

  for (const list of [t.x, t.left, t.right, t.depth, t.leftEdge, t.rightEdge, t.leftBoxX, t.rightBoxX, t.boxY, t.ballX, t.ballY, t.turn, t.faceOld, t.faceNew, t.dip, t.badgeX, t.badgeY]) {
    assert.equal(list.length, n);
    assert.ok(list.every(Number.isFinite));
  }
  assert.equal(t.seen.length, 5);
  assert.equal(t.duck.length, 5);
  for (const list of [...t.seen, ...t.duck]) assert.equal(list.length, n);

  f.frames.forEach((q, i) => {
    // The cup meets the flat edge half its stretched width out, either side.
    near(t.leftEdge[i], q.x - CUP.half * q.left, `frame ${i}, the edge on the left`, 1e-9);
    near(t.rightEdge[i], q.x + CUP.half * q.right, `frame ${i}, the edge on the right`, 1e-9);

    // A half's box is stretched about its own middle. Its outer side is then
    // where the flat edge ends, and the cup's centre line, drawn LAP from its
    // inner side, is where the cup is — both halves on the one line.
    const mid = HALF_WIDTH / 2;
    near(t.leftBoxX[i] + mid - mid * q.left, t.leftEdge[i], `frame ${i}, the left half's outer side`, 1e-9);
    near(t.leftBoxX[i] + mid + (mid - LAP) * q.left, q.x, `frame ${i}, the left half's centre line`, 1e-9);
    near(t.rightBoxX[i] + mid + mid * q.right, t.rightEdge[i], `frame ${i}, the right half's outer side`, 1e-9);
    near(t.rightBoxX[i] + mid - (mid - LAP) * q.right, q.x, `frame ${i}, the right half's centre line`, 1e-9);
    // Made deeper about its middle, its top is still on the bar's edge.
    near(t.boxY[i] + HALF_HEIGHT / 2 - HALF_HEIGHT / 2 * q.depth, 0, `frame ${i}, a half's top`, 1e-9);

    // The ball's box: the ball's centre over the cup's, 2 points above the edge in a cup at rest.
    near(t.ballX[i] + CUP.ball, q.x, `frame ${i}, the ball over the cup`, 1e-9);
    near(t.ballY[i] + CUP.ball, ballY(q.depth), `frame ${i}, the ball's height`, 1e-9);
    assert.equal(t.turn[i], q.turn);
    near(t.faceOld[i] + t.faceNew[i], 1, `frame ${i}, the two drawings`, 1e-12);
  });
  // The ball's top is 22 points above the edge; in a slosh it sinks 2 points with the cup and comes half a point up.
  assert.equal(t.ballY[0], -22);
  assert.equal(t.ballY[n - 1], -22);
  near(Math.max(...t.ballY), -22 + 2.04, 'the ball at its lowest', 0.01);
  near(Math.min(...t.ballY), -22 - 0.53, 'the ball at its highest', 0.01);
});

test('the drawings duck, the «+» dips and the unread count rides up onto the ball', () => {
  const f = flight(from(PHONE[HOME]), PHONE[ACCOUNT]);
  const t = tracks(f, PHONE, PLUS, ACCOUNT);
  const end = f.frames.length - 1;

  // At the start the cup is under «Нүүр»: its drawing is on the ball, not in the bar; the others are whole.
  assert.deepEqual(t.seen.map(s => s[0]), [0, 1, 1, 1, 1]);
  assert.deepEqual(t.duck.map(d => d[0]), [8, 0, 0, 0, 0]);
  assert.deepEqual([t.badgeX[0], t.badgeY[0], t.dip[0]].map(Math.abs), [0, 0, 0]);

  // Under the «+» twelve frames in: the «+» is nearly 4 points down, the ball half way between its two drawings.
  near(f.frames[12].x, PHONE[PLUS], 'the cup under the «+»', 8);
  near(t.dip[12], 3.8551, 'the dip', 1e-4);
  assert.ok(t.faceNew[12] > 0.5 && t.faceNew[12] < 1);
  assert.ok(Math.max(...t.dip) <= 4);

  // A drawing is whole 62 points from the cup, gone within 26, and 8 points down when gone.
  f.frames.forEach((q, i) => {
    for (const place of [HOME, PLAY, CLUB, ACCOUNT]) {
      const away = Math.abs(q.x - PHONE[place]);
      if (away >= 62) assert.equal(t.seen[place][i], 1);
      if (away <= 26) assert.equal(t.seen[place][i], 0);
      near(t.duck[place][i], 8 * (1 - t.seen[place][i]), `frame ${i}, place ${place}`, 1e-12);
    }
    // The count goes with Account's drawing: 8 points right and 28 up when the ball is under it.
    near(t.badgeX[i], 8 * (1 - t.seen[ACCOUNT][i]), `frame ${i}, the count`, 1e-12);
    near(t.badgeY[i], -28 * (1 - t.seen[ACCOUNT][i]), `frame ${i}, the count`, 1e-12);
  });

  // At rest under Account.
  assert.deepEqual(t.seen.map(s => s[end]), [1, 1, 1, 1, 0]);
  assert.deepEqual(t.duck.map(d => d[end]), [0, 0, 0, 0, 8]);
  assert.deepEqual([t.badgeX[end], t.badgeY[end], t.dip[end]], [8, -28, 0]);
});

test('at rest every other place is whole, and the «+» is up, on any phone from 320 points wide', () => {
  for (const width of [320, 360, 390, 430, 768]) {
    const c = placeCentres(width);
    for (const place of [HOME, PLAY, CLUB, ACCOUNT]) {
      const t = tracks(atRest(c[place]), c, PLUS, ACCOUNT);
      assert.deepEqual(t.seen.map(s => s[0]), [0, 1, 2, 3, 4].map(i => (i === place ? 0 : 1)), `${width} wide, at place ${place}`);
      assert.equal(t.dip[0], 0, `${width} wide, at place ${place}`);
    }
  }
  // Narrower than any phone, the neighbours of the cup would stay a little ducked.
  const tight = placeCentres(300);
  assert.ok(tracks(atRest(tight[PLAY]), tight, PLUS, ACCOUNT).seen[HOME][0] < 1);
});
