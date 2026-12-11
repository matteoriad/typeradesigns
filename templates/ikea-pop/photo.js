// IKEA Pop photo look: the photo redrawn as an assembly-manual illustration.
// Clean pencil outlines (XDoG), two flat grey tones for shadows, everything else left as paper.
// The outlines boil: each frame nudges the lines with a different noise field, like the parts do.

import { blur, canvasImage, det, dilate, fill, luma, noise, over, percentile, rgb, mixRGB, smooth, warp, xdog } from "../_shared/photo-kit.js";

export default {
  name: "Manual line art",
  about: "Pencil outlines and two flat greys, like a page from an assembly manual. The lines boil.",
  uses: ["paper", "ink", "wobble"],
  frames: (S) => (S.wobble > 0 ? 3 : 1),

  render(img, P, S, frame, memo) {
    const { w, h, u } = img, d = det(P);
    if (!memo.base) {
      const L = luma(img, P), soft = blur(L, w, h, 1.6 * u);
      const lines = dilate(xdog(L, w, h, (1.5 - .7 * d) * u, { eps: -.002 - .02 * (1 - d), phi: 120 }), w, h, .5 * u);
      memo.base = { soft, lines, t1: percentile(soft, .16), t2: percentile(soft, .4) };
    }
    const { soft, lines, t1, t2 } = memo.base;
    const amp = (S.wobble || 0) / 14 * 1.6 * u;
    const ln = amp <= 0 ? lines : warp(lines, w, h, noise(w, h, 26 * u, 101 + frame * 17), noise(w, h, 26 * u, 202 + frame * 17), amp);

    const paper = rgb(S.paper), ink = rgb(S.ink);
    const g1 = mixRGB(paper, ink, .16), g2 = mixRGB(paper, ink, .3);
    const out = canvasImage(w, h);
    if (P.see === false) fill(out, paper);
    for (let i = 0; i < w * h; i++) {
      const v = soft[i];
      over(out, i, g1, 1 - smooth(t2 - .015, t2 + .015, v));
      over(out, i, g2, 1 - smooth(t1 - .015, t1 + .015, v));
      over(out, i, ink, Math.min(1, ln[i] * 1.15));
    }
    return out;
  },
};
