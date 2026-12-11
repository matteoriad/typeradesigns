// Minimal photo look: smooth solid silhouettes in three quiet tones (ink, grey, paper)
// plus one accent where the photo is most colourful. No outlines, no texture.

import { blur, canvasImage, channels, det, fill, hueSat, luma, over, percentile, rgb, smooth } from "../_shared/photo-kit.js";

export default {
  name: "Solid silhouettes",
  about: "Three calm tones with soft, clean edges and one accent where the photo is most colourful.",
  uses: ["paper", "ink", "accent", "mute"],

  render(img, P, S) {
    const { w, h, u } = img, d = det(P);
    const r = (2 + 7 * (1 - d)) * u;
    const L = blur(luma(img, P), w, h, r);
    const ch = channels(img), { S: sat } = hueSat({ r: blur(ch.r, w, h, r * 1.5), g: blur(ch.g, w, h, r * 1.5), b: blur(ch.b, w, h, r * 1.5) });
    const tInk = percentile(L, .3), tMute = percentile(L, .62);
    const sHi = Math.max(.32, percentile(sat, .9)), e = .012;

    const ink = rgb(S.ink), mute = rgb(S.mute), accent = rgb(S.accent), paper = rgb(S.paper);
    const out = canvasImage(w, h);
    if (P.see === false) fill(out, paper);
    for (let i = 0; i < w * h; i++) {
      const v = L[i];
      over(out, i, mute, 1 - smooth(tMute - e, tMute + e, v));
      over(out, i, ink, 1 - smooth(tInk - e, tInk + e, v));
      over(out, i, accent, smooth(sHi - .03, sHi + .03, sat[i]) * smooth(tInk - e, tInk + e, v));
    }
    return out;
  },
};
