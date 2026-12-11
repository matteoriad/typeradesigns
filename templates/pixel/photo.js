// Pixel Arcade photo look: the photo as an 8-bit screen.
// Averaged into big square cells (the style's pixel size), squeezed into the screen's small palette
// (its colours plus darker shades) with an ordered 4×4 Bayer dither, the classic console look.
// Cells that land on the screen colour stay see-through, so the starfield shows.

import { BAYER4, canvasImage, det, luma, nearest, rgb, mixRGB } from "../_shared/photo-kit.js";

export default {
  name: "8-bit sprite",
  about: "Chunky pixels in the screen's small palette with an ordered dither, like an old console.",
  uses: ["bg", "white", "yellow", "red", "cyan", "ground", "pixel"],
  crisp: true,

  render(img, P, S) {
    const { w, h, u } = img, d = det(P), n = w * h;
    const cell = Math.max(1, (S.pixel || 6) * u);
    const cw = Math.ceil(w / cell), chh = Math.ceil(h / cell);
    const L = luma(img, P), src = img.data;

    const base = [S.bg, S.white, S.yellow, S.red, S.cyan, S.ground].map(rgb);
    const pal = [...base, ...base.slice(1).map(c => mixRGB(c, [0, 0, 0], .45)), mixRGB(base[0], [255, 255, 255], .18)];
    const spread = 70 * (1.15 - .7 * d);

    const out = canvasImage(w, h), o = out.data;
    for (let cy = 0; cy < chh; cy++) for (let cx = 0; cx < cw; cx++) {
      const x0 = Math.floor(cx * cell), y0 = Math.floor(cy * cell), x1 = Math.min(w, Math.floor((cx + 1) * cell)), y1 = Math.min(h, Math.floor((cy + 1) * cell));
      let r = 0, g = 0, b = 0, l = 0, k = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = y * w + x, j = i * 4; r += src[j]; g += src[j + 1]; b += src[j + 2]; l += L[i]; k++;
      }
      if (!k) continue;
      // keep the colour, but use the levelled brightness so every photo has contrast
      const raw = (r + g + b) / (3 * k) || 1, lum = l / k * 255, s = lum / raw;
      const t = (BAYER4[(cy & 3) * 4 + (cx & 3)] - .5) * spread;
      const c = [r / k * s + t, g / k * s + t, b / k * s + t].map(v => Math.max(0, Math.min(255, v)));
      const idx = nearest(c, pal), col = pal[idx], a = idx === 0 && P.see !== false ? 0 : 255;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const j = (y * w + x) * 4; o[j] = col[0]; o[j + 1] = col[1]; o[j + 2] = col[2]; o[j + 3] = a;
      }
    }
    return out;
  },
};
