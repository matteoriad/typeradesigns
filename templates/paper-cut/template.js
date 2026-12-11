// Paper Cut: shapes snipped from coloured construction paper with slightly ragged scissor edges,
// stacked in layers that cast soft shadows. The paper has fibres; a torn strip of ground runs along
// the bottom. Between steps the pieces get nudged by hand, like stop-motion on a light table.

import { hash, rnd, seedOf, samplePoints, smoothPath, mix } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const rays = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 70 : 105; return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]; });
const ASSETS = {
  ...PARTS,
  sun: part("Sun", "Outside", [{ type: "poly", closed: true, pts: rays }, { type: "ellipse", cx: 0, cy: 0, rx: 62, ry: 62 }]),
  leaf: part("Leaf", "Outside", [{ type: "blob", pts: [[0, -110], [45, -50], [50, 20], [10, 100], [-40, 30], [-45, -50]] }, { type: "line", pts: [[0, -80], [2, 0], [8, 90]] }]),
  cloud: part("Cloud", "Outside", [{ type: "blob", pts: [[-120, 30], [-110, -20], [-60, -30], [-40, -70], [20, -70], [50, -30], [110, -30], [130, 20], [100, 45], [-90, 48]] }]),
  hill: part("Hill", "Outside", [{ type: "blob", pts: [[-260, 80], [-200, -20], [-80, -90], [60, -80], [190, -10], [260, 80]] }]),
};

const FONT = "Bagel Fat One";
const KEYS = ["red", "blue", "yellow", "navy", "green", "cream"];
const colorOf = (c, doc) => (KEYS.includes(c) ? doc.settings[c] : null) || (/^#/.test(c || "") ? c : null);
const auto = (obj, doc) => doc.settings[["red", "blue", "yellow", "green"][seedOf(obj.id) % 4]];
const scaleOf = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b); };

// scissor edges: a stable ragged outline for a shape (doesn't change frame to frame)
function cutPoints(sh, seed, rough) {
  const { pts, closed } = samplePoints(sh);
  if (!rough) return { pts, closed };
  const n = pts.length;
  return {
    closed,
    pts: pts.map((p, i) => {
      const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const d = (hash(seed * 131 + i * 7) - .5) * rough + Math.sin(i * 1.7 + seed) * rough * .25;
      return [p[0] - dy / L * d, p[1] + dx / L * d];
    }),
  };
}
// stop-motion nudge: each piece shifts a hair whenever a new step starts
function nudge(S, step, seed) {
  if (!S.jiggle) return [0, 0, 0];
  return [(rnd(step, seed, 1) - .5) * 5, (rnd(step, seed, 2) - .5) * 5, (rnd(step, seed, 3) - .5) * 1.6];
}
function withShadow(ctx, S, lift = 1) {
  const px = Math.sqrt(scaleOf(ctx) * (ctx.canvas.width / 1000));
  ctx.shadowColor = "rgba(50,30,10,.32)"; ctx.shadowBlur = S.shadow * 1.4 * px * lift;
  ctx.shadowOffsetX = S.shadow * .4 * px * lift; ctx.shadowOffsetY = S.shadow * .8 * px * lift;
}

// paper fibre texture, multiplied over everything
const fibres = new Map();
function fibreTile() {
  if (fibres.has(1)) return fibres.get(1);
  const t = document.createElement("canvas"); t.width = t.height = 256;
  const g = t.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    g.strokeStyle = hash(i * 5) > .5 ? "#d9d2c4" : "#ece6da"; g.globalAlpha = .5; g.lineWidth = .6 + hash(i * 9);
    const x = hash(i * 3) * 256, y = hash(i * 7) * 256, a = hash(i * 11) * 6.28, l = 2 + hash(i * 13) * 9;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  fibres.set(1, t); return t;
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const morning = {
  id: "morning", name: "Good morning", kind: "animation", format: "4:5",
  settings: {},
  objects: [
    { id: "sun", type: "shape", asset: "sun", name: "Sun", color: "yellow" },
    { id: "cloud", type: "shape", asset: "cloud", name: "Cloud", color: "cream" },
    { id: "hill", type: "shape", asset: "hill", name: "Hill", color: "green" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "red" },
    { id: "hand", type: "shape", asset: "hand", name: "Hand", color: "red" },
    { id: "word", type: "text", name: "good morning", text: "good\nmorning", font: FONT, size: 150, weight: 400, color: "navy", align: "center", lineHeight: .9 },
  ],
  steps: [0, 1, 2, 3, 4, 5].map(i => ({ hold: i === 5 ? 10 : 4, states: {
    sun: S(200 + i * 60, 800 - i * 60, i * 12, 1.2), cloud: S(800 - i * 14, 470, 0, .9),
    hill: S(500, 1000, 0, 2.2), bean: S(560, 860, [0, 3, -3, 3, -3, 0][i], 1.5, { v: [4, 4, 0, 0, 2, 3][i] }),
    hand: S(710, 760 + (i % 2) * 15, i % 2 ? 20 : -20, 1.4, { on: i >= 2 }),
    word: S(500, 200, -3, 1, { on: i >= 3 }),
  } })),
};
const make = {
  id: "make-stuff", name: "Poster: make stuff", kind: "poster", format: "4:5",
  settings: { board: "#29335c" },
  objects: [
    { id: "l1", type: "shape", asset: "leaf", name: "Leaf", color: "green" },
    { id: "l2", type: "shape", asset: "leaf", name: "Leaf 2", color: "blue" },
    { id: "star", type: "shape", asset: "star", name: "Star", color: "yellow" },
    { id: "heart", type: "shape", asset: "heart", name: "Heart", color: "red" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "cream" },
    { id: "t", type: "text", name: "make stuff", text: "make\nstuff.", font: FONT, size: 230, weight: 400, color: "yellow", align: "left", lineHeight: .88 },
  ],
  steps: [{ hold: 12, states: {
    l1: S(780, 860, 30, 2.2), l2: S(880, 980, 70, 1.6), star: S(830, 190, 12, 1.6), heart: S(160, 1040, -18, 1.6),
    bean: S(640, 930, -8, 2.0, { v: 2 }), t: S(90, 330, -4),
  } }],
};

export default {
  id: "paper-cut",
  name: "Paper Cut",
  blurb: "Construction-paper cut-outs with ragged scissor edges, layered shadows, paper fibres and stop-motion nudges.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 12, motion: "snap", tween: 3, arrowGrow: 3,
    board: "#f2e7d3", red: "#e4572e", blue: "#2e86ab", yellow: "#f3a712", navy: "#29335c", green: "#7fb069", cream: "#fbf5ea",
    shadow: 10, rough: 5, jiggle: true, texture: true, ground: true,
  },
  settings: [
    { key: "board", label: "Backing paper", type: "color" },
    { key: "red", label: "Paper 1", type: "color" },
    { key: "blue", label: "Paper 2", type: "color" },
    { key: "yellow", label: "Paper 3", type: "color" },
    { key: "green", label: "Paper 4", type: "color" },
    { key: "navy", label: "Dark paper", type: "color" },
    { key: "shadow", label: "Shadow depth", type: "range", min: 0, max: 30, step: 1 },
    { key: "rough", label: "Scissor wobble", type: "range", min: 0, max: 16, step: 1 },
    { key: "jiggle", label: "Stop-motion nudge", type: "toggle" },
    { key: "texture", label: "Paper fibres", type: "toggle" },
    { key: "ground", label: "Torn ground strip", type: "toggle" },
  ],
  palette: (doc) => [
    { id: "red", label: "Red", color: doc.settings.red },
    { id: "blue", label: "Blue", color: doc.settings.blue },
    { id: "yellow", label: "Yellow", color: doc.settings.yellow },
    { id: "green", label: "Green", color: doc.settings.green },
    { id: "navy", label: "Navy", color: doc.settings.navy },
    { id: "cream", label: "Cream", color: doc.settings.cream },
  ],
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [morning, make, ...BEAN_STARTERS, { id: "blank", name: "Blank sheet", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 6, states: {} }] }],
  fonts: ["Bagel Fat One", "Archivo Black", "Shantell Sans", "DM Serif Display", "Caveat Brush"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "snip!", font: FONT, size: 160, weight: 400, color: "red", align: "center", style: "fill" }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "navy" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph) {
    const S = doc.settings;
    ctx.fillStyle = S.board; ctx.fillRect(0, 0, 1000, ph);
    if (S.ground) {
      const pts = [[-20, ph + 20]];
      for (let x = -20; x <= 1020; x += 12) pts.push([x, ph - 150 + Math.sin(x / 160) * 22 + (hash(x * 3) - .5) * 9]);
      pts.push([1020, ph + 20]);
      ctx.save(); withShadow(ctx, S, .8);
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
      ctx.fillStyle = mix(S.board, S.navy, .18); ctx.fill(); ctx.restore();
      // the white core of the torn edge
      ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = 3; ctx.beginPath();
      pts.slice(1, -1).forEach(([x, y], i) => i ? ctx.lineTo(x, y - 1.5) : ctx.moveTo(x, y - 1.5)); ctx.stroke();
    }
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id), k = st.s || 1;
    const step = Math.floor(b / 6);
    const [nx, ny, nr] = nudge(S, step, seed);
    ctx.translate(nx / k, ny / k); ctx.rotate(nr * Math.PI / 180);
    if (obj.type === "text") return drawText(ctx, obj, st, doc, seed);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || auto(obj, doc);
    const dark = mix(S.navy, "#000000", .15);
    let closedN = 0;
    shapes.forEach((sh, i) => {
      ctx.save();
      if (sh.type === "dot") {
        withShadow(ctx, S, .35); ctx.fillStyle = dark;
        ctx.beginPath(); ctx.arc(sh.x, sh.y, sh.r * 1.25, 0, 7); ctx.fill(); ctx.restore(); return;
      }
      const { pts, closed } = cutPoints(sh, seed * 37 + i, S.rough * .6 / Math.sqrt(k));
      smoothPath(ctx, pts, closed);
      if (closed && obj.fill !== false && sh.fill !== false) {
        withShadow(ctx, S, closedN ? .5 : 1);
        ctx.fillStyle = closedN % 2 ? mix(c, "#ffffff", .18) : c; ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.6 / k; ctx.stroke();
        closedN++;
      } else {
        // a thin strip of dark paper
        withShadow(ctx, S, .35);
        ctx.strokeStyle = closed ? c : dark; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(6, (sh.width || 4) * 2) / k; ctx.stroke();
      }
      ctx.restore();
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings, c = colorOf(obj.color, doc) || S.navy, w = (obj.weight || 7) * 2.6, seed = seedOf(obj.id);
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), L = Math.hypot(ex - st.x, ey - st.y), H = w * 2.4;
    if (L < 2) return;
    const full = progress >= .99, shaft = full ? Math.max(0, L - H) : L;
    const pts = [[0, -w / 2], [shaft, -w / 2]];
    if (full) pts.push([shaft, -w * 1.3], [L, 0], [shaft, w * 1.3]);
    pts.push([shaft, w / 2], [0, w / 2]);
    const rough = pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length], out = [];
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 14));
      for (let j = 0; j < n; j++) out.push([p[0] + (q[0] - p[0]) * j / n + (hash(seed + i * 17 + j) - .5) * S.rough * .5, p[1] + (q[1] - p[1]) * j / n + (hash(seed + i * 23 + j * 3) - .5) * S.rough * .5]);
      return out;
    });
    ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(ang); withShadow(ctx, S, .7);
    ctx.beginPath(); rough.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    ctx.fillStyle = c; ctx.fill(); ctx.restore();
  },

  drawOverlay(ctx, W, H, doc) {
    if (!doc.settings.texture) return;
    const p = ctx.createPattern(fibreTile(), "repeat"), s = W / 1000 * 1.3;
    ctx.save(); ctx.globalCompositeOperation = "multiply"; ctx.scale(s, s); ctx.fillStyle = p; ctx.fillRect(0, 0, W / s, H / s); ctx.restore();
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, FONT);
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, doc, seed) {
  const S = doc.settings, c = colorOf(obj.color, doc) || S.red;
  eachLine(ctx, obj, FONT, (line, y, i) => {
    ctx.save(); withShadow(ctx, S, .8);
    if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(3, (obj.size || 100) / 22); ctx.lineJoin = "round"; ctx.strokeText(line, 0, y); }
    else { ctx.fillStyle = c; ctx.fillText(line, 0, y); }
    ctx.restore();
  });
}
