// The parts library for the Instruction Manual template.
// Each asset has one or more variants; a variant is a list of shapes drawn around (0,0).
// Shapes: blob (smooth closed pts), poly (sharp pts, closed?), line, rrect, ellipse, dot.
// Add "fill:false" to a shape to keep it see-through.

import { drawShapes, rnd, shapesBounds } from "./engine.js";

// move/scale a shape (used to build hands etc. from one drawing)
function tf(s, k, dx = 0, dy = 0) {
  const P = ([x, y]) => [Math.round(x * k + dx), Math.round(y * k + dy)];
  const K = Math.abs(k);
  if (s.type === "ellipse") return { ...s, cx: s.cx * k + dx, cy: s.cy * k + dy, rx: s.rx * K, ry: s.ry * K };
  if (s.type === "rrect") {
    const xa = s.x * k + dx, xb = (s.x + s.w) * k + dx, ya = s.y * k + dy, yb = (s.y + s.h) * k + dy;
    return { ...s, x: Math.min(xa, xb), y: Math.min(ya, yb), w: s.w * K, h: s.h * K, r: s.r * K };
  }
  if (s.type === "dot") return { ...s, x: s.x * k + dx, y: s.y * k + dy, r: s.r * K };
  return { ...s, pts: s.pts.map(P) };
}
const T = (shapes, k, dx, dy) => shapes.map(s => tf(s, k, dx, dy));

// ---------- characters ----------
const beanBody = { type: "blob", pts: [[-55, -150], [-10, -185], [40, -165], [60, -100], [52, -30], [78, 20], [62, 85], [0, 100], [-50, 80], [-62, 10], [-60, -80]] };
const faces = {
  Smile: [{ type: "dot", x: -38, y: -92, r: 6 }, { type: "dot", x: -14, y: -94, r: 6 }, { type: "line", pts: [[-36, -64], [-24, -58], [-12, -64]] }],
  Surprised: [{ type: "dot", x: -38, y: -94, r: 6 }, { type: "dot", x: -14, y: -96, r: 6 }, { type: "ellipse", cx: -25, cy: -62, rx: 7, ry: 9 }],
  Happy: [{ type: "line", pts: [[-45, -90], [-38, -98], [-31, -90]] }, { type: "line", pts: [[-21, -92], [-14, -100], [-7, -92]] }, { type: "blob", pts: [[-42, -68], [-8, -70], [-18, -55], [-32, -54]] }],
  Wink: [{ type: "dot", x: -38, y: -92, r: 6 }, { type: "line", pts: [[-21, -94], [-8, -94]] }, { type: "line", pts: [[-38, -66], [-24, -58], [-10, -66]] }],
  Meh: [{ type: "dot", x: -38, y: -92, r: 6 }, { type: "dot", x: -14, y: -94, r: 6 }, { type: "line", pts: [[-36, -62], [-12, -62]] }],
};

// ---------- hands (drawn around the palm) ----------
const fistCore = [{ type: "ellipse", cx: 0, cy: 68, rx: 15, ry: 14 }, { type: "line", pts: [[-6, 62], [6, 62]] }];
function finger(deg, len) {
  const a = deg * Math.PI / 180, d = [Math.sin(a), Math.cos(a)], n = [d[1], -d[0]], c = [0, 70], w = 5, L = 16 + len;
  const p = (s, t) => [c[0] + d[0] * s + n[0] * t, c[1] + d[1] * s + n[1] * t];
  return { type: "blob", pts: [p(4, -w), p(L, -w), p(L + 5, 0), p(L, w), p(4, w)] };
}
const handSets = {
  Open: [{ type: "blob", pts: [[-14, 62], [-27, 57], [-29, 66], [-17, 74]] }, { type: "blob", pts: [[-13, 56], [13, 56], [18, 72], [10, 88], [-10, 88], [-18, 72]] }],
  Fist: fistCore,
  Point: [{ type: "rrect", x: -5, y: 66, w: 10, h: 36, r: 5 }, ...fistCore],
  Peace: [finger(-18, 14), finger(18, 14), ...fistCore],
  "Jazz hand": [finger(-70, 4), finger(-35, 9), finger(0, 11), finger(35, 9), finger(70, 4), { type: "ellipse", cx: 0, cy: 70, rx: 16, ry: 16 }],
};
// hands are drawn pointing down; flip so fingers point up, then centre on the palm
const handVariants = Object.entries(handSets).map(([name, shapes]) => ({ name, shapes: T(shapes, -2.2, 0, 154) }));

const thumbsUp = [
  { type: "blob", pts: [[-40, -34], [-37, -92], [-26, -104], [-12, -96], [-11, -34]] },
  { type: "rrect", x: -60, y: -50, w: 108, h: 100, r: 30 },
  { type: "ellipse", cx: 48, cy: 0, rx: 15, ry: 48 },
  { type: "line", pts: [[-34, -16], [-14, -14]] },
];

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

const V = (shapes) => [{ name: "Default", shapes }];

export const ASSETS = {
  bean: { name: "Bean", group: "Characters", variants: Object.entries(faces).map(([n, f]) => ({ name: n, shapes: [beanBody, ...f] })) },
  thumbs: { name: "Thumbs up", group: "Hands", variants: V(thumbsUp) },
  hand: { name: "Hand", group: "Hands", variants: handVariants },
  limb: { name: "Limb", group: "Characters", variants: V([{ type: "rrect", x: -11, y: -40, w: 22, h: 80, r: 11 }]) },
  foot: { name: "Foot", group: "Characters", variants: V([{ type: "ellipse", cx: 0, cy: 0, rx: 28, ry: 12 }]) },

  blob: { name: "Blob", group: "Basics", variants: V([{ type: "blob", pts: [[-60, -30], [-10, -70], [50, -50], [70, 10], [30, 60], [-40, 55], [-75, 20]] }]) },
  box: { name: "Box", group: "Basics", variants: V([{ type: "rrect", x: -55, y: -40, w: 110, h: 80, r: 16 }, { type: "line", pts: [[30, -38], [30, 38]] }]) },
  ball: { name: "Ball", group: "Basics", variants: V([{ type: "ellipse", cx: 0, cy: 0, rx: 40, ry: 37 }, { type: "line", pts: [[-14, -8], [14, -8]] }]) },
  star: { name: "Star", group: "Basics", variants: V([{ type: "poly", closed: true, pts: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 22 : 52; return [Math.cos(a) * r, Math.sin(a) * r]; }) }]) },
  heart: { name: "Heart", group: "Basics", variants: V([{ type: "blob", pts: [[0, -20], [25, -50], [55, -30], [45, 10], [0, 50], [-45, 10], [-55, -30], [-25, -50]] }]) },
  sparkle: { name: "Sparkle", group: "Basics", variants: V([{ type: "line", pts: [[0, -40], [0, 40]] }, { type: "line", pts: [[-40, 0], [40, 0]] }, { type: "line", pts: [[-22, -22], [22, 22]] }, { type: "line", pts: [[22, -22], [-22, 22]] }]) },

  mokaBase: { name: "Moka base", group: "Kitchen", variants: V([{ type: "poly", closed: true, pts: [[-85, 70], [85, 70], [65, -70], [-65, -70]] }, { type: "line", pts: [[0, 70], [0, -70]] }, { type: "dot", x: 40, y: -10, r: 5 }]) },
  mokaTop: { name: "Moka top", group: "Kitchen", variants: V([
    { type: "poly", closed: true, pts: [[-62, 90], [62, 90], [78, -60], [-78, -60]] }, { type: "line", pts: [[0, 90], [0, -60]] },
    { type: "poly", closed: true, pts: [[-78, -60], [-112, -80], [-70, -86]] },
    { type: "poly", closed: true, pts: [[-84, -90], [84, -90], [78, -60], [-78, -60]] },
    { type: "rrect", x: -14, y: -108, w: 28, h: 18, r: 8 },
    { type: "blob", fill: false, pts: [[78, -50], [130, -40], [132, 40], [66, 55]] }]) },
  mokaFunnel: { name: "Moka funnel", group: "Kitchen", variants: V([{ type: "poly", closed: true, pts: [[-52, -55], [52, -55], [44, -15], [-44, -15]] }, { type: "rrect", x: -9, y: -15, w: 18, h: 70, r: 6 }]) },
  cup: { name: "Cup", group: "Kitchen", variants: V([{ type: "blob", fill: false, pts: [[48, -20], [80, -15], [78, 20], [44, 25]] }, { type: "poly", closed: true, pts: [[-55, -45], [55, -45], [42, 45], [-42, 45]] }, { type: "ellipse", cx: 0, cy: -45, rx: 55, ry: 10 }]) },
  stoolSeat: { name: "Stool seat", group: "Furniture", variants: V([{ type: "ellipse", cx: 0, cy: 12, rx: 150, ry: 42 }, { type: "ellipse", cx: 0, cy: 0, rx: 150, ry: 42 }, { type: "ellipse", cx: 0, cy: 0, rx: 14, ry: 5, fill: false }]) },
  stoolLeg: { name: "Stool leg", group: "Furniture", variants: V([{ type: "rrect", x: -11, y: -115, w: 22, h: 230, r: 10 }]) },

  caption, leader,
};

export const assetVariants = (asset) => asset.variants || [{ name: "Default", shapes: [] }];

export function drawAsset(ctx, obj, v, b, seed, look) {
  const a = ASSETS[obj.asset];
  if (!a) return;
  if (a.draw) return a.draw(ctx, obj, b, look);
  const vs = assetVariants(a), shapes = vs[Math.min(v || 0, vs.length - 1)].shapes;
  drawShapes(ctx, shapes, b, seed, look, obj.fill === false);
}

export function assetBounds(obj, v) {
  const a = ASSETS[obj.asset];
  if (!a) return { x: -40, y: -40, w: 80, h: 80 };
  if (a.bounds) return a.bounds(obj);
  const vs = assetVariants(a);
  return shapesBounds(vs[Math.min(v || 0, vs.length - 1)].shapes);
}
