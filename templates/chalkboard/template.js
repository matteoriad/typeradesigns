// Chalkboard: a green school board in a wooden frame. Everything is drawn in dusty chalk:
// broken, gritty strokes, scribbled fills, half-erased smudges behind. Coloured chalk for accents.
// The grit re-rolls every frame, so the chalk shimmers like a hand-drawn loop.

import { hash, rnd, seedOf, tracePath, mix } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const ASSETS = {
  ...PARTS,
  underline: part("Underline", "Lesson", [{ type: "line", width: 7, pts: [[-200, 6], [-80, -4], [60, 4], [200, -6]] }]),
  circleIt: part("Circle it", "Lesson", [{ type: "blob", closed: false, fill: false, width: 6, pts: [[-150, 10], [-120, -60], [0, -80], [140, -50], [160, 20], [80, 70], [-60, 72], [-150, 30], [-130, -40]] }]),
  tick: part("Tick", "Lesson", [{ type: "line", width: 10, pts: [[-50, 0], [-15, 40], [60, -60]] }]),
  cross: part("Cross", "Lesson", [{ type: "line", width: 10, pts: [[-45, -45], [45, 45]] }, { type: "line", width: 10, pts: [[45, -45], [-45, 45]] }]),
};

const FONT = "Caveat Brush";
const colorOf = (c, doc) => {
  const S = doc.settings;
  return { chalk: S.chalk, yellow: S.yellow, pink: S.pink, blue: S.blue }[c] || (/^#/.test(c || "") ? c : null);
};

// board-coloured grit laid over everything: it eats into the chalk but is invisible on the board
const grits = new Map();
function gritTile(board) {
  if (grits.has(board)) return grits.get(board);
  const t = document.createElement("canvas"); t.width = t.height = 160;
  const g = t.getContext("2d"); g.fillStyle = board;
  for (let i = 0; i < 900; i++) {
    g.globalAlpha = .25 + hash(i * 17) * .55;
    const w = .6 + hash(i * 3) * 2.2, h = .5 + hash(i * 29) * 1.2;
    g.save(); g.translate(hash(i * 7) * 160, hash(i * 11) * 160); g.rotate(-.5 + hash(i) * .3);
    g.fillRect(-w / 2, -h / 2, w, h); g.restore();
  }
  grits.set(board, t); return t;
}

// one chalk stroke along the current path: a dusty halo, a broken main line and a thin bright core
function chalkStroke(ctx, color, w, seed) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.globalAlpha *= .18; ctx.lineWidth = w * 2.1; ctx.stroke();
  ctx.globalAlpha /= .18;
  ctx.globalAlpha *= .85; ctx.lineWidth = w;
  ctx.setLineDash([w * (9 + hash(seed) * 10), w * (.5 + hash(seed + 1) * .9)]); ctx.lineDashOffset = hash(seed + 2) * 40;
  ctx.stroke(); ctx.setLineDash([]);
  ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.1); ctx.lineWidth = w * .4; ctx.stroke();
  ctx.restore();
}
// scribbled fill clipped to the current path
function scribble(ctx, color, k, b, seed) {
  ctx.save(); ctx.clip();
  ctx.strokeStyle = color; ctx.globalAlpha *= .5; ctx.lineWidth = 5 / k; ctx.lineCap = "round";
  const gap = 10 / k, a = -.75 + (rnd(seed, 1, 3) - .5) * .3;
  const ca = Math.cos(a), sa = Math.sin(a);
  ctx.beginPath();
  for (let d = -420, i = 0; d < 420; d += gap, i++) {
    const j = (rnd(b, seed, i) - .5) * gap * .8;
    ctx.moveTo(-sa * (d + j) - ca * 420, ca * (d + j) - sa * 420);
    ctx.lineTo(-sa * (d + j) + ca * 420, ca * (d + j) + sa * 420);
  }
  ctx.stroke(); ctx.restore();
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const off = (x, y) => ({ x, y, r: 0, s: 1, v: 0, on: false });
const word = (id, t, size, color = "chalk", extra = {}) => ({ id, type: "text", name: t, text: t, font: FONT, size, weight: 400, color, align: "center", ...extra });
const math = {
  id: "bean-math", name: "Bean maths", kind: "animation", format: "4:5",
  settings: {},
  objects: [
    word("title", "today: bean maths", 84, "chalk"), { id: "ul", type: "shape", asset: "underline", name: "Underline", color: "yellow" },
    { id: "b1", type: "shape", asset: "bean", name: "Bean 1", color: "chalk" }, word("plus", "+", 150, "yellow"),
    { id: "b2", type: "shape", asset: "bean", name: "Bean 2", color: "blue" }, word("eq", "=", 150, "yellow"),
    { id: "heart", type: "shape", asset: "heart", name: "Heart", color: "pink" },
    { id: "ring", type: "shape", asset: "circleIt", name: "Circle it", color: "yellow" },
  ],
  steps: (() => {
    const all = {
      title: S(500, 220, -2), ul: S(500, 290, 0, 1.4), b1: S(200, 720, -4, 1.2), plus: S(370, 690),
      b2: S(540, 720, 5, 1.2), eq: S(700, 690), heart: S(850, 690, -6, 1.5), ring: S(850, 690, 0, .8),
    };
    const order = [["title", "ul"], ["b1"], ["plus", "b2"], ["eq"], ["heart"], ["ring"]];
    return order.map((_, i) => {
      const shown = new Set(order.slice(0, i + 1).flat()), states = {};
      for (const [k, s] of Object.entries(all)) states[k] = shown.has(k) ? { ...s } : off(s.x, s.y);
      if (i >= 4) { states.b1.v = 2; states.b2.v = 3; }
      return { hold: i === order.length - 1 ? 10 : 5, states };
    });
  })(),
};
const lesson = {
  id: "lesson", name: "Poster: lesson one", kind: "poster", format: "4:5",
  settings: {},
  objects: [
    word("t", "lesson 1:\nbe more bean", 150, "chalk", { lineHeight: 1 }), { id: "ul", type: "shape", asset: "underline", name: "Underline", color: "pink" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "yellow" },
    { id: "tick", type: "shape", asset: "tick", name: "Tick", color: "blue" },
    word("n", "(homework: smile)", 56, "blue"),
  ],
  steps: [{ hold: 12, states: {
    t: S(500, 330, -3), ul: S(560, 470, -2, 1.5), bean: S(380, 860, -6, 2.1, { v: 2 }), tick: S(720, 760, 0, 1.5), n: S(640, 1040, -3),
  } }],
};

export default {
  id: "chalkboard",
  name: "Chalkboard",
  blurb: "Dusty chalk on a green board: broken gritty lines, scribbled fills, smudges and a wooden frame.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 10, motion: "snap", tween: 3, arrowGrow: 3,
    board: "#27443a", chalk: "#f3f1ea", yellow: "#ffe27a", pink: "#ff9fbd", blue: "#9fd6f2",
    wobble: 9, smudges: true, frame: true,
  },
  settings: [
    { key: "board", label: "Board", type: "color" },
    { key: "chalk", label: "White chalk", type: "color" },
    { key: "yellow", label: "Chalk 2", type: "color" },
    { key: "pink", label: "Chalk 3", type: "color" },
    { key: "blue", label: "Chalk 4", type: "color" },
    { key: "wobble", label: "Hand wobble", type: "range", min: 0, max: 30, step: 1 },
    { key: "smudges", label: "Eraser smudges", type: "toggle" },
    { key: "frame", label: "Wooden frame", type: "toggle" },
  ],
  palette: (doc) => [
    { id: "chalk", label: "White", color: doc.settings.chalk },
    { id: "yellow", label: "Yellow", color: doc.settings.yellow },
    { id: "pink", label: "Pink", color: doc.settings.pink },
    { id: "blue", label: "Blue", color: doc.settings.blue },
  ],
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [math, lesson, ...BEAN_STARTERS, { id: "blank", name: "Clean board", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 6, states: {} }] }],
  fonts: ["Caveat Brush", "Shantell Sans", "Space Mono", "Instrument Serif"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "hello class", font: FONT, size: 120, weight: 400, color: "chalk", align: "center", style: "fill" }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "yellow" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph) {
    const S = doc.settings;
    ctx.fillStyle = S.board; ctx.fillRect(0, 0, 1000, ph);
    if (S.smudges) {
      // old half-erased chalk: wide soft swipes
      ctx.lineCap = "round";
      for (let i = 0; i < 7; i++) {
        const x = hash(i * 31) * 1000, y = hash(i * 37) * ph, len = 200 + hash(i * 41) * 380, a = -.3 + hash(i * 43) * .6;
        ctx.strokeStyle = S.chalk; ctx.globalAlpha = .035 + hash(i * 47) * .04; ctx.lineWidth = 60 + hash(i * 53) * 90;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * len / 2, y + 40, x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const v = ctx.createRadialGradient(500, ph / 2, 200, 500, ph / 2, ph * .8);
    v.addColorStop(0, "rgba(255,255,255,.03)"); v.addColorStop(1, "rgba(0,0,0,.28)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, 1000, ph);
    if (S.frame) {
      const wood = "#8a5a33", t = 34;
      ctx.fillStyle = wood;
      ctx.fillRect(0, 0, 1000, t); ctx.fillRect(0, ph - t - 26, 1000, t + 26); ctx.fillRect(0, 0, t, ph); ctx.fillRect(1000 - t, 0, t, ph);
      // grain
      ctx.strokeStyle = "#6e4425"; ctx.lineWidth = 1.5; ctx.globalAlpha = .6;
      for (let i = 0; i < 40; i++) { const y = hash(i * 7) * t; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1000, y + (hash(i) - .5) * 6); ctx.stroke(); }
      for (let i = 0; i < 30; i++) { const y = ph - t - 26 + hash(i * 9) * (t + 26); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1000, y + (hash(i * 3) - .5) * 6); ctx.stroke(); }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#5a361b"; ctx.lineWidth = 3; ctx.strokeRect(t, t, 1000 - 2 * t, ph - 2 * t - 26);
      // the tray, with a stick of chalk and the eraser
      ctx.fillStyle = "#6e4425"; ctx.fillRect(t - 6, ph - t - 26, 1000 - 2 * t + 12, 10);
      ctx.fillStyle = S.chalk; ctx.beginPath(); ctx.roundRect?.(160, ph - t - 40, 90, 14, 7); ctx.fill();
      ctx.fillStyle = S.yellow; ctx.beginPath(); ctx.roundRect?.(280, ph - t - 38, 60, 12, 6); ctx.fill();
      ctx.fillStyle = "#3d3d3d"; ctx.fillRect(720, ph - t - 52, 150, 26); ctx.fillStyle = "#c9b48a"; ctx.fillRect(720, ph - t - 32, 150, 8);
    }
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id), wob = (S.wobble || 0) / 10;
    if (obj.type === "text") return drawText(ctx, obj, st, b, seed, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || S.chalk, k = st.s || 1;
    shapes.forEach((sh, i) => {
      const sid = seed * 37 + i;
      let kind = tracePath(ctx, sh, b, sid, wob);
      if (kind === "dot") { ctx.fillStyle = c; ctx.globalAlpha *= .9; ctx.fill(); ctx.globalAlpha /= .9; return; }
      if (kind === "closed" && obj.fill !== false && sh.fill !== false) {
        ctx.save(); ctx.fillStyle = S.board; ctx.fill(); ctx.restore();
        if (i === 0 || sh.type !== "ellipse") scribble(ctx, c, k, b, sid);
        kind = tracePath(ctx, sh, b, sid, wob);
      }
      chalkStroke(ctx, c, Math.max(4, (sh.width || 4) * 1.2) / k, sid + b * 7);
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings, c = colorOf(obj.color, doc) || S.yellow, w = obj.weight || 7, seed = seedOf(obj.id), A = (S.wobble || 0) / 10 * 1.6;
    const j = n => (rnd(b, seed, n) - .5) * A;
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const mx = (st.x + ex) / 2 - (ey - st.y) * .12, my = (st.y + ey) / 2 + (ex - st.x) * .12;
    ctx.beginPath(); ctx.moveTo(st.x + j(1), st.y + j(2)); ctx.quadraticCurveTo(mx + j(3), my + j(4), ex + j(5), ey + j(6));
    chalkStroke(ctx, c, w, seed + b * 7);
    if (progress >= .99) {
      const ang = Math.atan2(st.y2 - my, st.x2 - mx), L = w * 4.5;
      ctx.beginPath();
      ctx.moveTo(st.x2 - Math.cos(ang - .5) * L + j(7), st.y2 - Math.sin(ang - .5) * L + j(8));
      ctx.lineTo(st.x2 + j(9), st.y2 + j(10));
      ctx.lineTo(st.x2 - Math.cos(ang + .5) * L + j(11), st.y2 - Math.sin(ang + .5) * L + j(12));
      chalkStroke(ctx, c, w, seed + b * 7 + 3);
    }
  },

  drawOverlay(ctx, W, H, doc, b) {
    const t = gritTile(doc.settings.board), p = ctx.createPattern(t, "repeat");
    const s = W / 1000 * 1.1, ox = (b * 37) % 160, oy = (b * 23) % 160;
    ctx.save(); ctx.scale(s, s); ctx.translate(-ox, -oy); ctx.fillStyle = p;
    ctx.fillRect(ox, oy, W / s, H / s); ctx.restore();
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, FONT);
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, b, seed, doc) {
  const S = doc.settings, c = colorOf(obj.color, doc) || S.chalk, wob = (S.wobble || 0) / 10;
  eachLine(ctx, obj, FONT, (line, y, i) => {
    const jx = (rnd(b, seed, i * 3 + 1) - .5) * wob, jy = (rnd(b, seed, i * 3 + 2) - .5) * wob;
    ctx.save();
    if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(2, (obj.size || 100) / 35); ctx.globalAlpha *= .9; ctx.strokeText(line, jx, y + jy); }
    else {
      ctx.fillStyle = c; ctx.globalAlpha *= .2; ctx.fillText(line, jx + 3, y + jy + 2);
      ctx.globalAlpha /= .2; ctx.globalAlpha *= .9; ctx.fillText(line, jx, y + jy);
    }
    ctx.restore();
  });
}
