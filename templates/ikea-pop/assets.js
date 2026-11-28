// IKEA Pop parts: the shared library plus the manual-page bits (caption block, pointer label).

import { rnd } from "../_shared/sketch.js";
import { PARTS } from "../_shared/parts.js";

// ---------- page bits with custom drawing ----------
const caption = {
  name: "Caption block", group: "Page bits",
  props: { lines: 6, heading: "8.4" },
  draw(ctx, obj, b, look) {
    const lines = obj.lines ?? 6;
    ctx.fillStyle = look.ink;
    ctx.font = "bold 15px 'Space Mono', ui-monospace, monospace";
    ctx.fillText(obj.heading ?? "", 0, 0);
    ctx.globalAlpha = .72;
    for (let i = 0; i < lines; i++) {
      const len = (i === lines - 1 ? .45 : .8 + rnd(i, 31, 7) * .2) * 200;
      let x = 0;
      while (x < len) { const w = 10 + rnd(i, Math.round(x), 97) * 30; ctx.fillRect(x, 16 + i * 15, Math.min(w, len - x), 5); x += w + 6; }
    }
    ctx.globalAlpha = 1;
  },
  bounds: obj => ({ x: -4, y: -16, w: 208, h: 36 + (obj.lines ?? 6) * 15 }),
};
const leader = {
  name: "Pointer label", group: "Page bits",
  props: { label: "12" },
  draw(ctx, obj, b, look) {
    const j = k => (rnd(b, 911, k) - .5) * look.wob * .5;
    ctx.strokeStyle = look.ink; ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, j(1)); ctx.lineTo(130, j(2)); ctx.stroke();
    ctx.fillStyle = look.ink; ctx.font = "16px 'Space Mono', ui-monospace, monospace";
    ctx.fillText(obj.label ?? "", 140, 5);
  },
  bounds: () => ({ x: -6, y: -14, w: 190, h: 28 }),
};

export const ASSETS = { ...PARTS, caption, leader };
