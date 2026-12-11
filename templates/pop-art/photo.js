// Pop Art photo look: a comic-book print.
// Colours are pushed to the pop palette by hue, shadows go black, highlights white,
// mid-dark areas get Ben-Day halftone dots, and everything gets a fat black outline.

import { blur, canvasImage, channels, det, dilate, fill, hueDist, hueOf, hueSat, luma, over, percentile, rgb, smooth, xdog } from "../_shared/photo-kit.js";

const PAL = { yellow: "#ffe14d", pink: "#ff5fa2", cyan: "#2ec4f1", red: "#ff3b30", white: "#ffffff", black: "#141414" };

export default {
  name: "Comic print",
  about: "Loud flat colours picked by hue, halftone dots in the shadows, fat black outlines.",
  uses: ["bg", "outline"],

  render(img, P, S) {
    const { w, h, u } = img, d = det(P), n = w * h;
    const sm = 1.2 + (1 - d) * 3;
    const ch = channels(img), cb = { r: blur(ch.r, w, h, sm * u), g: blur(ch.g, w, h, sm * u), b: blur(ch.b, w, h, sm * u) };
    const { H, S: sat } = hueSat(cb);
    const L = luma(img, P), Lb = blur(L, w, h, sm * u);
    const tDark = percentile(Lb, .16), tLight = percentile(Lb, .86), tDots = percentile(Lb, .5);
    const lines = dilate(xdog(L, w, h, (1.6 - .6 * d) * u, { eps: -.004 - .02 * (1 - d), phi: 90 }), w, h, (S.outline || 7) * .3 * u);

    const bg = rgb(S.bg || PAL.yellow), black = rgb(PAL.black), white = rgb(PAL.white);
    const hues = ["yellow", "pink", "cyan", "red"].map(k => ({ c: rgb(PAL[k]), h: hueOf(rgb(PAL[k])) }));
    const cell = (16 - 7 * d) * u, ca = Math.SQRT1_2;

    const out = canvasImage(w, h);
    if (P.see === false) fill(out, bg);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const v = Lb[i];
      let c, a = 1;
      if (v < tDark) c = black;
      else if (v > tLight) c = white;
      else if (sat[i] < .16) { if (v > .58) { c = bg; a = P.see === false ? 1 : 0; } else c = rgb(PAL.cyan); }
      else { let best = hues[0], bd = 999; for (const q of hues) { const dd = hueDist(H[i], q.h); if (dd < bd) { bd = dd; best = q; } } c = best.c; }
      over(out, i, c, a);
      // Ben-Day dots on a 45° grid, bigger where it's darker
      if (v >= tDark && v < tDots) {
        const gx = (x + y) * ca / cell, gy = (y - x) * ca / cell, fx = gx - Math.round(gx), fy = gy - Math.round(gy);
        const dist = Math.hypot(fx, fy) * cell, r = cell * .48 * Math.sqrt(smooth(tDots, tDark, v));
        over(out, i, black, Math.max(0, Math.min(1, r - dist + .5)) * .9);
      }
      over(out, i, black, Math.min(1, lines[i] * 1.3));
    }
    return out;
  },
};
