// Shared drawing helpers for all templates.
// Everything draws in "page units": the page is 1000 wide, its height follows the format.
// "boil" is a frame counter; styles that want a hand-made shimmer re-roll a wobble from it.

export function hash(n) {
  n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}
export const rnd = (a, b, c) => hash((a * 73856093) ^ (b * 19349663) ^ (c * 83492791));

// a stable number for any string id, so each object wobbles in its own way
export function seedOf(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 100000;
}

function densify(p, closed, step) {
  const o = []; const n = closed ? p.length : p.length - 1;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  if (!closed) o.push(p[p.length - 1]);
  return o;
}
function chaikin(p, it, closed) {
  let pts = p;
  for (let k = 0; k < it; k++) {
    const o = []; const n = closed ? pts.length : pts.length - 1;
    if (!closed) o.push(pts[0]);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
    }
    if (!closed) o.push(pts[pts.length - 1]);
    pts = o;
  }
  return pts;
}

export function samplePoints(s) {
  if (s.type === "ellipse") {
    const out = [];
    for (let i = 0; i < 56; i++) { const t = i / 56 * Math.PI * 2; out.push([s.cx + Math.cos(t) * s.rx, s.cy + Math.sin(t) * s.ry]); }
    return { pts: out, closed: true };
  }
  if (s.type === "rrect") {
    const { x, y, w, h } = s, r = Math.min(s.r || 0, w / 2, h / 2), out = [];
    for (const [cx, cy, a0] of [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]])
      for (let k = 0; k <= 8; k++) { const a = (a0 + k * 90 / 8) * Math.PI / 180; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return { pts: densify(out, true, 14), closed: true };
  }
  if (s.type === "blob") { const c = s.closed !== false; return { pts: chaikin(s.pts, 3, c), closed: c }; }
  if (s.type === "poly") return { pts: densify(s.pts, !!s.closed, 14), closed: !!s.closed };
  if (s.type === "line") return { pts: densify(s.pts, false, 14), closed: false };
  return { pts: [], closed: false };
}

export function wobble(pts, b, sid, A) {
  if (!A) return pts;
  const N = pts.length;
  const ph = [rnd(b, sid, 1) * 6.283, rnd(b, sid, 2) * 6.283, rnd(b, sid, 3) * 6.283];
  const ox = (rnd(b, sid, 4) - .5) * A * .8, oy = (rnd(b, sid, 5) - .5) * A * .8;
  return pts.map((p, i) => {
    const t = i / N * 6.283;
    const dx = A * (Math.sin(t * 2 + ph[0]) * .6 + Math.sin(t * 5 + ph[1]) * .3) + (rnd(b, sid, i + 10) - .5) * A * .35;
    const dy = A * (Math.cos(t * 3 + ph[2]) * .6 + Math.sin(t * 4 + ph[0]) * .3) + (rnd(b, sid, i + 999) - .5) * A * .35;
    return [p[0] + dx + ox, p[1] + dy + oy];
  });
}

export function smoothPath(ctx, pts, closed) {
  ctx.beginPath();
  if (pts.length < 2) return;
  if (closed) {
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const s = m(pts[pts.length - 1], pts[0]); ctx.moveTo(s[0], s[1]);
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = m(p, pts[(i + 1) % pts.length]); ctx.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
    ctx.closePath();
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const q = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], q[0], q[1]);
    }
    const l = pts[pts.length - 1]; ctx.lineTo(l[0], l[1]);
  }
}

// look = { ink, fill, wob }  (wob = wobble amplitude in page units)
export function drawShape(ctx, s, b, sid, look, noFill) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (s.type === "dot") {
    const A = look.wob * .7;
    ctx.fillStyle = look.ink; ctx.beginPath();
    ctx.ellipse(s.x + (rnd(b, sid, 1) - .5) * A, s.y + (rnd(b, sid, 2) - .5) * A, s.r, s.r * 1.15, 0, 0, 7);
    ctx.fill(); return;
  }
  const { pts, closed } = samplePoints(s);
  smoothPath(ctx, wobble(pts, b, sid, look.wob), closed);
  if (closed && s.fill !== false && !noFill) { ctx.fillStyle = look.fill; ctx.fill(); }
  ctx.strokeStyle = look.ink; ctx.lineWidth = s.width || 3.4; ctx.stroke();
}

export function drawShapes(ctx, shapes, b, seed, look, noFill) {
  shapes.forEach((s, i) => drawShape(ctx, s, b, seed * 37 + i, look, noFill));
}

// dashed arrow from (x,y) to (x2,y2); progress 0..1 lets it draw itself in
export function drawArrow(ctx, st, b, seed, progress, look, color, weight = 7) {
  const { x, y, x2, y2 } = st, A = look.wob * 1.4;
  const j = k => (rnd(b, seed, k) - .5) * A;
  const ex = x + (x2 - x) * progress, ey = y + (y2 - y) * progress;
  ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = "butt";
  ctx.setLineDash([weight * 2.4, weight * 1.6]);
  ctx.beginPath(); ctx.moveTo(x + j(1), y + j(2)); ctx.lineTo(ex + j(3), ey + j(4)); ctx.stroke();
  ctx.setLineDash([]);
  if (progress >= .99) {
    const ang = Math.atan2(y2 - y, x2 - x), L = weight * 3.4;
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
    ctx.moveTo(x2 + j(5) - Math.cos(ang - .6) * L, y2 + j(6) - Math.sin(ang - .6) * L);
    ctx.lineTo(x2 + j(7), y2 + j(8));
    ctx.lineTo(x2 + j(9) - Math.cos(ang + .6) * L, y2 + j(10) - Math.sin(ang + .6) * L);
    ctx.stroke();
  }
}

export function shapesBounds(shapes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of shapes) {
    const pts = s.type === "dot" ? [[s.x - s.r, s.y - s.r], [s.x + s.r, s.y + s.r]] : samplePoints(s).pts;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  if (!isFinite(x0)) return { x: -40, y: -40, w: 80, h: 80 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// colour helpers
export function mix(hexA, hexB, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const a = p(hexA), c = p(hexB);
  return "#" + a.map((v, i) => Math.round(v + (c[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

// Build the path for one shape (wobbled when wob > 0) without painting it.
// Returns "closed", "open" or "dot" so a style can decide how to ink it.
export function tracePath(ctx, s, b, sid, wob) {
  if (s.type === "dot") {
    const A = wob * .7;
    ctx.beginPath();
    ctx.ellipse(s.x + (rnd(b, sid, 1) - .5) * A, s.y + (rnd(b, sid, 2) - .5) * A, s.r, s.r * 1.15, 0, 0, 7);
    return "dot";
  }
  const { pts, closed } = samplePoints(s);
  smoothPath(ctx, wobble(pts, b, sid, wob), closed);
  return closed ? "closed" : "open";
}

// counter-rotate a page-space offset into an object's local space (for drop shadows / misregistration)
export function localOffset(dx, dy, st) {
  const a = -(st.r || 0) * Math.PI / 180, k = st.s || 1;
  return [(dx * Math.cos(a) - dy * Math.sin(a)) / k, (dx * Math.sin(a) + dy * Math.cos(a)) / k];
}

export const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return .2126 * r + .7152 * g + .0722 * b;
};
