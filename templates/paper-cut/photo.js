// Paper-cut photo look: the photo rebuilt from a few layers of construction paper.
// Tones are cut into 3–6 flat layers with scissor-ragged edges, each layer gets the closest paper
// colour, darker layers sit on top and cast a soft shadow down onto the ones below, and the paper has fibres.
// With Stop-motion nudge on, the cut edges shift a little between frames.

import { blur, canvasImage, channels, clamp01, det, hash2, hueDist, hueOf, hueSat, luma, noise, over, percentile, rgb } from "../_shared/photo-kit.js";

export default {
  name: "Paper cut-out",
  about: "A few layers of coloured paper with ragged scissor edges and soft shadows between them.",
  uses: ["board", "red", "blue", "yellow", "green", "navy", "cream", "shadow", "rough", "jiggle"],
  frames: (S) => (S.jiggle ? 2 : 1),

  render(img, P, S, frame, memo) {
    const { w, h, u } = img, d = det(P), n = w * h;
    const K = 3 + Math.round(3 * d);
    if (!memo.base) {
      const Lb = blur(luma(img, P), w, h, (5 - 3 * d) * u);
      const ch = channels(img), rr = blur(ch.r, w, h, 4 * u), gg = blur(ch.g, w, h, 4 * u), bb = blur(ch.b, w, h, 4 * u);
      const cuts = []; for (let k = 1; k < K; k++) cuts.push(percentile(Lb, k / K));
      memo.base = { Lb, rr, gg, bb, cuts };
    }
    const { Lb, rr, gg, bb, cuts } = memo.base;
    const rough = (S.rough ?? 5) * .006;
    const n1 = noise(w, h, 9 * u, 400 + frame * 13), n2 = noise(w, h, 2 * u, 500 + frame * 13);

    // which layer each pixel belongs to (0 = darkest, on top)
    const lev = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const v = Lb[i] + n1[i] * rough + n2[i] * rough * .35;
      let k = 0; while (k < cuts.length && v > cuts[k]) k++;
      lev[i] = k;
    }
    // pick a paper per layer: darkest = navy, lightest = cream/backing, the rest by hue (no repeats if possible)
    const papers = ["red", "blue", "yellow", "green"].map(k => ({ c: rgb(S[k]), h: hueOf(rgb(S[k])) }));
    const sum = Array.from({ length: K }, () => [0, 0, 0, 0]);
    for (let i = 0; i < n; i += 3) { const s = sum[lev[i]]; s[0] += rr[i]; s[1] += gg[i]; s[2] += bb[i]; s[3]++; }
    const used = new Set(), colors = [];
    for (let k = 0; k < K; k++) {
      if (k === 0) { colors.push(rgb(S.navy)); continue; }
      if (k === K - 1) { colors.push(null); continue; }
      const s = sum[k], c = s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [.5, .5, .5];
      const { H, S: sat } = hueSat({ r: [c[0]], g: [c[1]], b: [c[2]] });
      let best = null, bd = 999;
      for (const p of papers) {
        const dd = (sat[0] < .12 ? 0 : hueDist(H[0], p.h)) + (used.has(p) ? 200 : 0) + (sat[0] < .12 ? papers.indexOf(p) * 10 : 0);
        if (dd < bd) { bd = dd; best = p; }
      }
      used.add(best); colors.push(best.c);
    }
    colors[K - 1] = rgb(S.cream);

    // shadow: a darker (higher) layer up and to the left casts onto this pixel
    const off = Math.round((S.shadow ?? 10) * .45 * u), sh = new Float32Array(n);
    if (off > 0) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const sx = x - off, sy = y - off;
      if (sx >= 0 && sy >= 0 && lev[sy * w + sx] < lev[i]) sh[i] = 1;
    }
    const shb = off > 0 ? blur(sh, w, h, off * .6) : sh;

    const out = canvasImage(w, h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const c = colors[lev[i]], f = 1 - .22 * shb[i] + (hash2(x >> 1, y, 77) - .5) * .05;
      // the lightest layer is left as the backing paper when the page shows through
      const a = lev[i] === K - 1 && P.see !== false ? .35 * shb[i] : 1;
      const col = lev[i] === K - 1 && P.see !== false ? [0, 0, 0] : [c[0] * f, c[1] * f, c[2] * f];
      over(out, i, col.map(v => clamp01(v / 255) * 255), a);
    }
    return out;
  },
};
