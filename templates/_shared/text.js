// Text helpers shared by every style.

export const textLines = (obj) => String(obj.text ?? "").split("\n");
export const fontString = (obj, fallback = "Shantell Sans") => `${obj.weight || 400} ${obj.size || 100}px "${obj.font || fallback}"`;
export const lineHeight = (obj) => (obj.size || 100) * (obj.lineHeight || .95);

export function setSpacing(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = (px || 0) + "px"; }

// local box of a text object, centred vertically on its origin
export function textBounds(ctx, obj, fallback) {
  ctx.save(); ctx.font = fontString(obj, fallback); setSpacing(ctx, obj.spacing);
  const lines = textLines(obj), lh = lineHeight(obj);
  const w = Math.max(10, ...lines.map(l => ctx.measureText(l).width));
  ctx.restore();
  const h = lh * lines.length, x = obj.align === "left" ? 0 : obj.align === "right" ? -w : -w / 2;
  return { x: x - 6, y: -h / 2 - 6, w: w + 12, h: h + 12 };
}

// calls draw(line, y) for every line with font/alignment set up
export function eachLine(ctx, obj, fallback, draw) {
  const lines = textLines(obj), lh = lineHeight(obj);
  ctx.font = fontString(obj, fallback); setSpacing(ctx, obj.spacing);
  ctx.textAlign = obj.align || "center"; ctx.textBaseline = "middle";
  lines.forEach((line, i) => draw(line, (i - (lines.length - 1) / 2) * lh, i));
  setSpacing(ctx, 0); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}
