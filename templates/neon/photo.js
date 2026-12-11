// Neon photo look: the photo's contours bent into glowing tubes.
// Each tube takes the nearest neon colour to the photo underneath, gets a white-hot core and a
// soft halo. It's drawn with "screen", so the dark parts vanish and the brick wall shows through.
// With Flicker on, the sign dips now and then.

import { blur, canvasImage, channels, det, dilate, hash, hueDist, hueOf, hueSat, luma, mixRGB, rgb, xdog } from "../_shared/photo-kit.js";

export default {
  name: "Neon sign",
  about: "Contours turned into glowing tubes in the neon colours, with halos. The wall shows through.",
  uses: ["wall", "pink", "cyan", "yellow", "glow"],
  blend: (P) => (P.see === false ? "source-over" : "screen"),
  alpha: (boil, S) => (S.flicker && hash(boil * 7919 + 13) < .06 ? .55 : 1),

  render(img, P, S) {
    const { w, h, u } = img, d = det(P), n = w * h;
    const L = luma(img, P);
    const thin = xdog(L, w, h, (2.2 - 1 * d) * u, { eps: -.006 - .025 * (1 - d), phi: 70 });
    const tube = dilate(thin, w, h, 1.1 * u);
    const ch = channels(img), hs = hueSat({ r: blur(ch.r, w, h, 4 * u), g: blur(ch.g, w, h, 4 * u), b: blur(ch.b, w, h, 4 * u) });
    const tubes = ["pink", "cyan", "yellow"].map(k => ({ c: rgb(S[k]), h: hueOf(rgb(S[k])) }));

    // coloured tube light, then a halo from blurring it
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let c;
      if (hs.S[i] < .18) c = tubes[1].c;
      else { let best = tubes[0], bd = 999; for (const t of tubes) { const dd = hueDist(hs.H[i], t.h); if (dd < bd) { bd = dd; best = t; } } c = best.c; }
      const a = Math.min(1, tube[i] * 1.3);
      R[i] = c[0] * a; G[i] = c[1] * a; B[i] = c[2] * a;
    }
    const g = (S.glow ?? 26) * .45 * u;
    const hR = blur(R, w, h, g), hG = blur(G, w, h, g), hB = blur(B, w, h, g);
    const near = Math.max(1, g * .3), nR = blur(R, w, h, near), nG = blur(G, w, h, near), nB = blur(B, w, h, near);

    const wall = P.see === false ? rgb(S.wall) : [0, 0, 0];
    const out = canvasImage(w, h), o = out.data;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const core = Math.min(1, thin[i] * 1.4);
      const add = [hR[i] * 1.6 + nR[i] * .8 + R[i] * .6, hG[i] * 1.6 + nG[i] * .8 + G[i] * .6, hB[i] * 1.6 + nB[i] * .8 + B[i] * .6];
      const hot = mixRGB(add, [255, 250, 240], core * .85);
      // screen the light onto the wall colour
      for (let k = 0; k < 3; k++) o[j + k] = 255 - (255 - wall[k]) * (255 - Math.min(255, hot[k])) / 255;
      o[j + 3] = 255;
    }
    return out;
  },
};
