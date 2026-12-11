// Chalkboard photo look: the photo drawn in chalk on the board.
// Light areas become chalk, laid down in slanted streaky strokes with dusty gaps; contours are
// broken chalk lines. Colourful areas pick up the coloured chalks. The dust re-settles every frame.

import { blur, canvasImage, channels, clamp01, det, fill, hueDist, hueOf, hueSat, luma, noise, over, percentile, rgb, smooth, xdog } from "../_shared/photo-kit.js";

export default {
  name: "Chalk drawing",
  about: "Streaky chalk strokes for the light parts, broken chalk contours, coloured chalk where it's colourful.",
  uses: ["board", "chalk", "yellow", "pink", "blue"],
  frames: () => 3,

  render(img, P, S, frame, memo) {
    const { w, h, u } = img, d = det(P), n = w * h;
    if (!memo.base) {
      const L = luma(img, P), Lb = blur(L, w, h, 1.2 * u);
      const ch = channels(img), hs = hueSat({ r: blur(ch.r, w, h, 3 * u), g: blur(ch.g, w, h, 3 * u), b: blur(ch.b, w, h, 3 * u) });
      memo.base = {
        Lb, hs, lo: percentile(Lb, .3), hi: percentile(Lb, .97),
        lines: xdog(L, w, h, (1.6 - .6 * d) * u, { eps: -.004 - .02 * (1 - d), phi: 110 }),
      };
    }
    const { Lb, hs, lo, hi, lines } = memo.base;
    const seed = 31 + frame * 7;
    // long thin streaks (the chalk's drag) and soft dusty clumps
    const streak = noise(w, h, 1.3 * u, seed, { angle: -.6, stretch: 16 });
    const breaks = noise(w, h, 7 * u, seed + 3);
    const dust = noise(w, h, 1.1 * u, seed + 9);
    const chalk = rgb(S.chalk), tints = ["yellow", "pink", "blue"].map(k => ({ c: rgb(S[k]), h: hueOf(rgb(S[k])) }));
    const out = canvasImage(w, h);
    if (P.see === false) fill(out, rgb(S.board));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const c = smooth(lo, hi, Lb[i]);
      const st = streak[i] * .5 + .5, du = dust[i] * .5 + .5;
      const a = clamp01((c - st) * 3 + .15) * (.55 + .45 * du);
      let col = chalk;
      if (hs.S[i] > .3) {
        let best = tints[0], bd = 999; for (const t of tints) { const dd = hueDist(hs.H[i], t.h); if (dd < bd) { bd = dd; best = t; } }
        col = best.c;
      }
      over(out, i, col, a * .9);
      const ln = lines[i] * smooth(-.35, .1, breaks[i]) * (.55 + .45 * du);
      over(out, i, chalk, Math.min(1, ln * 1.2) * .85);
    }
    return out;
  },
};
