// Draws one frame of a document with whatever template it belongs to.
//
// Motion between steps comes from doc.settings.motion:
//   "snap"   - cut straight to the next pose (the hand-made, stop-motion feel)
//   "smooth" - glide there over doc.settings.tween frames, easing in and out
//   "bouncy" - glide and overshoot a little, then settle
// Things that appear or disappear between steps fade over the same frames.

import { FORMATS } from "./doc.js";
import { drawPhoto } from "./photo.js";

export function sizeOf(doc) { const f = FORMATS[doc.format]; return { W: f.w, H: f.h }; }

const EASE = {
  smooth: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  bouncy: t => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t; };

// where an object is at `frame` frames into `cur`, coming from `prev`
export function stateAt(doc, id, cur, prev, frame) {
  const s = cur.states[id];
  // a glide never takes longer than the step itself
  const motion = doc.settings.motion || "snap", tw = Math.max(1, Math.min(doc.settings.tween || 6, cur.hold || 1));
  if (!s) return null;
  if (motion === "snap" || !prev || frame >= tw) return s.on ? { s, alpha: 1 } : null;
  const p = prev.states[id];
  const raw = Math.min(1, (frame + 1) / tw), t = (EASE[motion] || EASE.smooth)(raw);
  if (!p) return s.on ? { s, alpha: 1 } : null;
  if (p.on && !s.on) return { s: p, alpha: 1 - raw };
  if (!p.on && s.on) return { s, alpha: raw };
  if (!s.on) return null;
  const m = { ...s, x: lerp(p.x, s.x, t), y: lerp(p.y, s.y, t), v: raw < .5 ? p.v : s.v };
  if (s.r != null) m.r = lerpAngle(p.r || 0, s.r || 0, t);
  if (s.s != null) m.s = Math.max(.05, lerp(p.s ?? 1, s.s ?? 1, t));
  if (s.x2 != null) { m.x2 = lerp(p.x2, s.x2, t); m.y2 = lerp(p.y2, s.y2, t); }
  return { s: m, alpha: 1 };
}

// opts: { step, frame, boil, onion }
// frame = how far into the step we are; a big number means "settled"
export function renderFrame(ctx, W, H, T, doc, opts = {}) {
  const { step = 0, frame = 999, boil = 0, onion = false } = opts;
  const n = doc.steps.length, si = Math.min(step, n - 1);
  const cur = doc.steps[si];
  const prev = n > 1 ? doc.steps[(si - 1 + n) % n] : null;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  T.drawBackground(ctx, W, H, doc, boil, { step: si, steps: n, frame });
  const M = T.pageMatrix(W, H, doc);
  const { h: ph } = T.pageSize(W, H);
  ctx.setTransform(M);
  T.drawPage(ctx, doc, boil, ph, { step: si, steps: n, frame });

  if (onion && prev && si > 0) {
    ctx.save(); ctx.globalAlpha = .2;
    drawObjects(ctx, T, doc, prev, null, 999, boil, true, ph);
    ctx.restore();
  }
  drawObjects(ctx, T, doc, cur, prev, frame, boil, false, ph);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  T.drawOverlay(ctx, W, H, doc, boil, { step: si, steps: n, frame });
  if (opts.watermark) drawWatermark(ctx, W, H);
  return M;
}

// the little "made with typera" tag on exports
export function drawWatermark(ctx, W, H) {
  const u = Math.min(W, H) / 1000, fs = 22 * u, pad = 10 * u, label = "made with typera";
  ctx.save();
  ctx.font = `700 ${fs}px "Shantell Sans", system-ui, sans-serif`;
  const tw = ctx.measureText(label).width, bw = tw + pad * 2 + fs * 1.1, bh = fs + pad * 1.4;
  const x = W - bw - 26 * u, y = H - bh - 26 * u;
  ctx.globalAlpha = .92;
  ctx.fillStyle = "#fffdf8"; ctx.strokeStyle = "#1f1d1a"; ctx.lineWidth = 2 * u;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bw, bh, bh / 2) : ctx.rect(x, y, bw, bh); ctx.fill(); ctx.stroke();
  // tiny bean
  ctx.fillStyle = "#ffc53d"; ctx.beginPath(); ctx.ellipse(x + pad + fs * .4, y + bh / 2, fs * .32, fs * .44, -.2, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#1f1d1a"; ctx.textBaseline = "middle";
  ctx.fillText(label, x + pad + fs * 1.0, y + bh / 2 + u);
  ctx.restore();
}

function drawObjects(ctx, T, doc, step, prev, frame, boil, ghost, ph) {
  const grow = doc.settings.arrowGrow || 2;
  for (const obj of doc.objects) {
    const at = ghost ? (step.states[obj.id]?.on ? { s: step.states[obj.id], alpha: 1 } : null) : stateAt(doc, obj.id, step, prev, frame);
    if (!at || at.alpha <= 0) continue;
    const s = at.s;
    ctx.save();
    ctx.globalAlpha *= at.alpha;
    if (obj.type === "arrow") {
      if (!ghost) {
        // an arrow already showing in the previous step stays fully drawn
        const was = prev && prev.states[obj.id]?.on;
        T.drawArrow(ctx, obj, s, boil, doc, was ? 1 : Math.min(1, (frame + 1) / grow));
      }
    } else {
      // photos stay inside the page unless you say otherwise
      if (obj.type === "photo" && obj.clip !== false) { ctx.beginPath(); ctx.rect(0, 0, 1000, ph); ctx.clip(); }
      ctx.translate(s.x, s.y);
      ctx.rotate((s.r || 0) * Math.PI / 180);
      ctx.scale(s.s || 1, s.s || 1);
      if (obj.type === "photo") drawPhoto(ctx, T, doc, obj, boil);
      else T.drawObject(ctx, obj, s, boil, doc);
    }
    ctx.restore();
  }
}
