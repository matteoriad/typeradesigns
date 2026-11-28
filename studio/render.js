// Draws one frame of a document with whatever template it belongs to.
//
// Motion between steps comes from doc.settings.motion:
//   "snap"   - cut straight to the next pose (the hand-made, stop-motion feel)
//   "smooth" - glide there over doc.settings.tween frames, easing in and out
//   "bouncy" - glide and overshoot a little, then settle
// Things that appear or disappear between steps fade over the same frames.

import { FORMATS } from "./doc.js";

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
    drawObjects(ctx, T, doc, prev, null, 999, boil, true);
    ctx.restore();
  }
  drawObjects(ctx, T, doc, cur, prev, frame, boil, false);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  T.drawOverlay(ctx, W, H, doc, boil, { step: si, steps: n, frame });
  return M;
}

function drawObjects(ctx, T, doc, step, prev, frame, boil, ghost) {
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
      ctx.translate(s.x, s.y);
      ctx.rotate((s.r || 0) * Math.PI / 180);
      ctx.scale(s.s || 1, s.s || 1);
      T.drawObject(ctx, obj, s, boil, doc);
    }
    ctx.restore();
  }
}
