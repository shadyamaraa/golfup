// The bottom bar's cup and the ball in it, as numbers, so that the motion
// can be tested without a phone.
//
// The bar's top edge has a round cup under the place the member is in, and a
// golf ball sits in the cup with that place's drawing on it. Choosing
// another place makes the cup flow there like liquid: its trailing side
// drags, the drawings in the bar duck as it passes under them, and the ball
// rolls along in it, behind the «+». On arrival the cup sloshes once and the
// ball settles.
//
// The shape and the motion are the design's: the prototype's bar («UB Golf
// Prototype», the script under its screens), kept here number for number.
// The prototype moves the cup a frame at a time; a phone's own animation
// runs smoother off a list of frames worked out beforehand, so a move is
// worked out here whole, sixty frames to the second (`flight`), and the
// screen plays it back (`tracks`).

/** The bar is this high, above the phone's own bottom edge. */
export const BAR_HEIGHT = 64;
/** How far a tab's screen reaches under the bar's top edge: what shows through the cup. */
export const UNDER_BAR = 24;

// How the screen lays the bar's pieces out around the cup (tab-bar.tsx);
// the test holds them to every move.
/** Room over the bar's edge for what stands above it: the ball (22 points, half a point more in a slosh), the unread count on it, and the «+». */
export const RISE = 28;
/** The «+» stands this far above the bar's edge. */
export const PLUS_RISE = 22;
/** Below this the bar is one plain band: the cup, 25 points deep in a slosh at the most, never reaches it. */
export const BAND_FROM = 30;
/** The edge at either side of the cup is drawn this deep, into the band. */
export const EDGE_HEIGHT = 32;

// A ball of radius RB sits in a round scoop with a GAP around it; the scoop
// meets the flat edge through two fillets of radius RF. Lengths are points
// in the bar's own box: (0, 0) is its top left, y grows downwards.
const RB = 20, GAP = 5, RF = 12, LIFT = 2;   // LIFT: how far the ball's centre sits above the edge
const RN = RB + GAP;                          // the scoop's radius
const CY = -LIFT;                             // the scoop's centre, and the ball's
const D = CY + RN;                            // how deep the cup is at rest
const XF = Math.sqrt((RN + RF) ** 2 - (RF - CY) ** 2);   // half the cup's width at the edge
const XT = XF * RN / (RN + RF);               // where the scoop and a fillet meet
const TY = CY + Math.sqrt(RN * RN - XT * XT);            // and how deep the cup is there

export const CUP = { ball: RB, gap: GAP, fillet: RF, lift: LIFT, scoop: RN, centreY: CY, depth: D, half: XF, join: XT, joinDepth: TY } as const;

/** How deep the resting cup is at a distance `dx` from its centre. */
export function cupDepth(dx: number): number {
  const a = Math.abs(dx);
  if (a >= XF) return 0;
  if (a <= XT) return CY + Math.sqrt(RN * RN - a * a);
  return RF - Math.sqrt(RF * RF - (a - XF) ** 2);
}

/** The ball's centre, y, in a cup `depth` times as deep as at rest (1: at rest). */
export const ballY = (depth: number) => D * depth - GAP - RB;

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The bar under one half of the cup, as an SVG path in a box HALF_WIDTH wide
 * and HALF_HEIGHT high: everything below the cup's edge. The left half has
 * the cup's centre line LAP from the box's right side, and the right half is
 * its mirror image; the two overlap by that much, so no seam shows between
 * them when they are stretched apart.
 */
export const HALF_WIDTH = 36;
export const LAP = HALF_WIDTH - XF;
/** Deep enough to reach into the band under the cup, however shallow a slosh leaves it. */
export const HALF_HEIGHT = 40;
export function halfCupPath(side: 'left' | 'right'): string {
  const lapY = CY + Math.sqrt(RN * RN - LAP * LAP);
  // The left half, drawn from the flat edge inwards; the right half is the same, read from the other side.
  const x = (n: number) => r2(side === 'left' ? n : HALF_WIDTH - n);
  const [turnIn, turnOut] = side === 'left' ? [1, 0] : [0, 1];
  return `M${x(0)} 0A${RF} ${RF} 0 0 ${turnIn} ${x(XF - XT)} ${r2(TY)}A${RN} ${RN} 0 0 ${turnOut} ${x(XF)} ${r2(D)}`
    + `A${RN} ${RN} 0 0 ${turnOut} ${x(HALF_WIDTH)} ${r2(lapY)}V${HALF_HEIGHT}H${x(0)}Z`;
}

/**
 * The centres of the bar's places, x: five columns of one width, with the
 * bar's 4 points of padding at either side.
 */
export function placeCentres(width: number, count = 5): number[] {
  const PAD = 4, step = (width - 2 * PAD) / count;
  return Array.from({ length: count }, (_, i) => PAD + (i + 0.5) * step);
}

/** 0 below `a`, 1 above `b`, and a smooth step between. */
export function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Where the cup is and how it moves at one moment. */
export type Frame = {
  x: number;        // the cup's centre
  v: number;        // its speed, points a second
  left: number;     // how far each side is stretched (1: at rest)
  right: number;
  depth: number;    // how deep it is (1: at rest)
  turn: number;     // the ball's turn, degrees
  mix: number;      // 0: the ball still shows the place it left; 1: the place it goes to
};

/** One move of the cup, start to rest, a frame every sixtieth of a second. */
export type Flight = { frames: Frame[]; seconds: number; to: number };

/** Where a move starts from: a cup at rest has no speed and an upright ball. */
export type From = { x: number; v: number; turn: number };

export const FPS = 60;
const MAX_FRAMES = 4 * FPS;   // no move takes four seconds; a guard, not a rule

/** A cup at rest at `x`: a move of one frame. */
export function atRest(x: number): Flight {
  return { frames: [{ x, v: 0, left: 1, right: 1, depth: 1, turn: 0, mix: 1 }], seconds: 0, to: x };
}

/**
 * The cup's move from where it is to `to`. A spring that settles in T
 * seconds — longer for a longer way — and runs a little over a hundredth of
 * the way past before it does; the trailing side of the cup is drawn out by
 * its speed and the leading side a little;
 * the ball turns as a ball rolling that far would, rounded so that it lands
 * the right way up, and by one whole turn at the least; once it is 97% of
 * the way the cup sloshes, and the move is over half a second later, when
 * the cup has come to rest.
 */
export function flight(from: From, to: number): Flight {
  const dist = to - from.x, far = Math.abs(dist), sign = dist < 0 ? -1 : 1;
  const T = Math.min(0.78, 0.44 + far * 0.001), zeta = 0.8, w = 4.6 / (zeta * T);
  const k = w * w, c = 2 * zeta * w, vref = 0.42 * w * far || 1;
  const roll = sign * 360 * far / (2 * Math.PI * RB);
  let turnEnd = Math.round((from.turn + roll) / 360) * 360;
  if (turnEnd === Math.round(from.turn / 360) * 360) turnEnd += sign * 360;

  const frames: Frame[] = [];
  const dt = 1 / FPS, steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
  let x = from.x, v = from.v, landed = -1;
  for (let n = 0; n < MAX_FRAMES; n++) {
    // The first frame is the start itself; every later one is a sixtieth of a second on.
    if (n > 0) for (let i = 0; i < steps; i++) { v += (-k * (x - to) - c * v) * h; x += v * h; }
    const p = dist ? (x - from.x) / dist : 1;
    const vn = Math.min(1, Math.abs(v) / vref), trail = 1 + 0.85 * vn, lead = 1 + 0.2 * vn;
    if (landed < 0 && p >= 0.97) landed = n;
    const tau = landed < 0 ? 0 : (n - landed) * dt;
    if (landed >= 0 && tau > 0.5 && Math.abs(x - to) < 0.3 && Math.abs(v) < 4) break;
    frames.push({
      x, v,
      left: v >= 0 ? trail : lead,
      right: v >= 0 ? lead : trail,
      depth: landed < 0 ? 1 : 1 + 0.16 * Math.exp(-9 * tau) * Math.sin(21 * tau),
      turn: from.turn + (turnEnd - from.turn) * p,
      mix: smooth(0.38, 0.62, p),
    });
  }
  // At rest, exactly there, the ball upright.
  frames.push({ x: to, v: 0, left: 1, right: 1, depth: 1, turn: turnEnd, mix: 1 });
  return { frames, seconds: (frames.length - 1) / FPS, to };
}

/**
 * The cup part of the way through a move (`progress`: 0 at its start, 1 at
 * its end): where a new move starts from when the member chooses another
 * place before the ball has arrived. A cup at rest is upright again, however
 * many turns the ball made on its way.
 */
export function partWay(f: Flight, progress: number): From & { mix: number } {
  const last = f.frames.length - 1;
  const at = Math.max(0, Math.min(1, progress)) * last;
  if (at >= last) return { x: f.to, v: 0, turn: 0, mix: 1 };
  const i = Math.floor(at), u = at - i, a = f.frames[i], b = f.frames[i + 1];
  const mid = (m: number, n: number) => m + (n - m) * u;
  return { x: mid(a.x, b.x), v: mid(a.v, b.v), turn: mid(a.turn, b.turn), mix: mid(a.mix, b.mix) };
}

/** What moves on the bar during a move, a list a thing, a value a frame. */
export type Tracks = {
  at: number[];           // how far through the move each frame is, 0 to 1
  x: number[];            // the cup's centre
  left: number[];         // each side's stretch
  right: number[];
  depth: number[];
  leftEdge: number[];     // where the cup meets the flat edge, either side
  rightEdge: number[];
  leftBoxX: number[];     // where each half's box is put, so that stretched about its own
  rightBoxX: number[];    // middle — as a phone stretches a box — the cup's centre line stays put…
  boxY: number[];         // …and, made deeper, its top stays on the bar's edge
  ballX: number[];        // the ball's box, top left
  ballY: number[];
  turn: number[];         // degrees
  faceOld: number[];      // how much of each drawing on the ball shows
  faceNew: number[];
  seen: number[][];       // each place's own drawing in the bar: how much of it shows…
  duck: number[][];       // …and how far it has ducked
  dip: number[];          // how far the «+» dips as the cup passes under it
  badgeX: number[];       // the unread count's ride up onto the ball
  badgeY: number[];
};

/** Within this of the cup's centre a place's drawing is gone; beyond `CLEAR` it is whole. */
const HIDDEN = 26, CLEAR = 62;
/** How far a drawing ducks, the «+» dips, and the count rides. */
const DUCK = 8, DIP = 4, RIDE_X = 8, RIDE_Y = -28;

/**
 * A move as the screen plays it. `centres`: the places' centres; `plus`:
 * which of them is the «+»; `badge`: which carries the unread count.
 */
export function tracks(f: Flight, centres: number[], plus: number, badge: number): Tracks {
  const last = f.frames.length - 1;
  const of = (pick: (q: Frame) => number) => f.frames.map(pick);
  const seenAt = (q: Frame, i: number) => smooth(HIDDEN, CLEAR, Math.abs(q.x - centres[i]));
  return {
    at: f.frames.map((_, i) => (last ? i / last : 0)),
    x: of(q => q.x),
    left: of(q => q.left),
    right: of(q => q.right),
    depth: of(q => q.depth),
    leftEdge: of(q => q.x - XF * q.left),
    rightEdge: of(q => q.x + XF * q.right),
    leftBoxX: of(q => q.x - HALF_WIDTH / 2 - (XF - HALF_WIDTH / 2) * q.left),
    rightBoxX: of(q => q.x - HALF_WIDTH / 2 - (LAP - HALF_WIDTH / 2) * q.right),
    boxY: of(q => HALF_HEIGHT / 2 * (q.depth - 1)),
    ballX: of(q => q.x - RB),
    ballY: of(q => ballY(q.depth) - RB),
    turn: of(q => q.turn),
    faceOld: of(q => 1 - q.mix),
    faceNew: of(q => q.mix),
    seen: centres.map((_, i) => of(q => seenAt(q, i))),
    duck: centres.map((_, i) => of(q => DUCK * (1 - seenAt(q, i)))),
    dip: of(q => DIP * (1 - smooth(0, CLEAR, Math.abs(q.x - centres[plus])))),
    badgeX: of(q => RIDE_X * (1 - seenAt(q, badge))),
    badgeY: of(q => RIDE_Y * (1 - seenAt(q, badge))),
  };
}
