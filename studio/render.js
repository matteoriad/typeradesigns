// Draws one frame of a document with whatever template it belongs to.

import { FORMATS } from "./doc.js";

export function sizeOf(doc) { const f = FORMATS[doc.format]; return { W: f.w, H: f.h }; }

// opts: { step, frame, boil, onion }
// frame = how far into the step we are (arrows use it to draw themselves in); a big number = finished
export function renderFrame(ctx, W, H, T, doc, opts = {}) {
  const { step = 0, frame = 999, boil = 0, onion = false } = opts;
  const n = doc.steps.length;
  const cur = doc.steps[Math.min(step, n - 1)];
  const prev = doc.steps[(step - 1 + n) % n];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  T.drawBackground(ctx, W, H, doc, boil);
  const M = T.pageMatrix(W, H, doc);
  const { h: ph } = T.pageSize(W, H);
  ctx.setTransform(M);
  T.drawPage(ctx, doc, boil, ph);

  if (onion && n > 1 && step > 0) {
    ctx.save(); ctx.globalAlpha = .2;
    drawObjects(ctx, T, doc, prev, null, 999, boil, true);
    ctx.restore();
  }
  drawObjects(ctx, T, doc, cur, n > 1 ? prev : null, frame, boil, false);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  T.drawOverlay(ctx, W, H, doc, boil);
  return M;
}

function drawObjects(ctx, T, doc, step, prev, frame, boil, ghost) {
  const grow = doc.settings.arrowGrow || 2;
  for (const obj of doc.objects) {
    const s = step.states[obj.id];
    if (!s || !s.on) continue;
    ctx.save();
    if (obj.type === "arrow") {
      if (!ghost) {
        // an arrow that was already showing in the previous step stays drawn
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
