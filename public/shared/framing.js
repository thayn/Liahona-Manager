// How a video (or picture) is framed for the ball's round screen.
//
//   fill      crop to a square; fills the circle (edges of a wide shot are lost)
//   balanced  crop to 4:3 (3:4 for tall video); the largest such picture inside the circle
//   whole     nothing cropped; the largest picture whose corners still fit inside the circle
//
// `position` moves the crop along the side that gets cut: 'start' (left / top),
// 'centre', or 'end' (right / bottom). Sizes are multiples of 16, which the ball's
// JPEG decoder works in. Shared by the browser converter and the tests.

export const FRAMINGS = {
  fill: { label: 'Fill', help: 'Fills the circle. The sides of a wide shot are cut off.' },
  balanced: { label: 'Balanced', help: 'A little cut off each side; the full height stays.' },
  whole: { label: 'Whole picture', help: 'Nothing cut off. Smaller, with black around it.' }
};
export const POSITIONS = ['start', 'centre', 'end'];
export const SCREEN = 720;          // the 4" ball; fits the 800 px 3.4" ball too (shown centred)

const down16 = (v) => Math.max(16, Math.floor(v / 16) * 16);

/** The largest w x h of aspect `a` (w/h) whose corners fit inside a circle of diameter d. */
export function insideCircle(a, d = SCREEN) {
  const h = d / Math.sqrt(1 + a * a);
  return { w: down16(h * a), h: down16(h) };
}

/**
 * Where to cut from the source and how big to draw it.
 * Returns { sx, sy, sw, sh, w, h, cropped: 'x' | 'y' | null }:
 * draw source rectangle (sx, sy, sw, sh) into a w x h frame.
 */
export function frameRect(vw, vh, framing = 'balanced', position = 'centre', d = SCREEN) {
  if (!(vw > 0 && vh > 0)) throw new Error('The video has no size');
  const a = vw / vh;
  let target;                                  // aspect of what we keep
  if (framing === 'fill') target = 1;
  else if (framing === 'balanced') target = a > 4 / 3 ? 4 / 3 : a < 3 / 4 ? 3 / 4 : a;
  else target = a;

  let sw = vw, sh = vh, cropped = null;
  if (a > target + 1e-6) { sw = vh * target; cropped = 'x'; }
  else if (a < target - 1e-6) { sh = vw / target; cropped = 'y'; }
  const k = { start: 0, centre: 0.5, end: 1 }[position] ?? 0.5;
  const sx = (vw - sw) * k, sy = (vh - sh) * k;

  const out = framing === 'fill' ? { w: down16(d), h: down16(d) } : insideCircle(target, d);
  return { sx: Math.round(sx), sy: Math.round(sy), sw: Math.round(sw), sh: Math.round(sh), w: out.w, h: out.h, cropped };
}

/** Codes kept in the .lmv header (bytes 24, 25) so the Manager can show what a clip used. */
export const FRAMING_CODE = { fill: 1, balanced: 2, whole: 3 };
export const POSITION_CODE = { start: 0, centre: 1, end: 2 };
