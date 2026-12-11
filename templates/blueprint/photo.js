// Blueprint photo look: a technical drawing of the photo.
// Thin white contour lines, and shadows built from hatching: one direction for mid tones,
// cross-hatching for darker, a third pass for the darkest. The blue sheet (and its grid) shows through.

import { blur, canvasImage, det, fill, luma, noise, over, percentile, rgb, smooth, xdog } from "../_shared/photo-kit.js";

export default {
  name: "Technical drawing",
  about: "White hairline contours with hatched and cross-hatched shadows on the blue sheet.",
  uses: ["paper", "line", "jitter"],

  render(img, P, S) {
    const { w, h, u } = img, d = det(P);
    const L = luma(img, P), Lb = blur(L, w, h, 1.4 * u);
    const lines = xdog(L, w, h, (1.3 - .5 * d) * u, { eps: -.003 - .018 * (1 - d), phi: 140 });
    const q1 = percentile(Lb, .55), q2 = percentile(Lb, .3), q3 = percentile(Lb, .12);
    const sp = (12 - 4 * d) * u, lw = 1.4 * u, k = Math.SQRT1_2;
    // pencil jitter bends the hatching a little
    const j = (S.jitter || 0) * .35 * u, jn = j > 0 ? noise(w, h, 40 * u, 7) : null;

    const line = rgb(S.line), out = canvasImage(w, h);
    if (P.see === false) fill(out, rgb(S.paper));
    const hatch = (t) => { const f = ((t % sp) + sp) % sp; return Math.max(0, Math.min(1, lw / 2 + .5 - Math.abs(f - sp / 2))); };
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const v = Lb[i], o = jn ? jn[i] * j : 0;
      const a1 = 1 - smooth(q1 - .02, q1 + .02, v), a2 = 1 - smooth(q2 - .02, q2 + .02, v), a3 = 1 - smooth(q3 - .02, q3 + .02, v);
      if (a1 > 0) over(out, i, line, a1 * .7 * hatch((x + y) * k + o));
      if (a2 > 0) over(out, i, line, a2 * .7 * hatch((x - y) * k + o));
      if (a3 > 0) over(out, i, line, a3 * .6 * hatch(x + o * .5));
      over(out, i, line, Math.min(1, lines[i] * 1.2) * .95);
    }
    return out;
  },
};
