// Pop Art: flat loud colour, fat black outlines, hard drop shadows, Ben-Day halftone dots,
// a slowly spinning sunburst behind everything, and bouncy overshoot between poses.

import { mix, rnd, seedOf, localOffset, tracePath } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const PAL = { yellow: "#ffe14d", pink: "#ff5fa2", cyan: "#2ec4f1", red: "#ff3b30", white: "#ffffff", black: "#141414" };
const LABEL = { yellow: "Yellow", pink: "Pink", cyan: "Cyan", red: "Red", white: "White", black: "Black" };
const AUTO = ["pink", "cyan", "white", "red", "yellow"];
const INK = "#141414";

// ---------- extra parts ----------
const burstPts = Array.from({ length: 28 }, (_, i) => {
  const a = i / 28 * Math.PI * 2, r = i % 2 ? 92 + (i % 4) * 6 : 150 + ((i * 7) % 5) * 9;
  return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * .82)];
});
const ASSETS = {
  ...PARTS,
  burst: part("Burst", "Pop", [{ type: "poly", closed: true, pts: burstPts }]),
  bubble: part("Speech bubble", "Pop", [
    { type: "poly", closed: true, pts: [[-70, 40], [-120, 120], [-20, 60]] },
    { type: "ellipse", cx: 0, cy: 0, rx: 150, ry: 100 },
  ]),
  zap: part("Zap", "Pop", [{ type: "poly", closed: true, pts: [[10, -110], [-50, 10], [-5, 10], [-30, 110], [55, -20], [8, -20], [35, -110]] }]),
};

const hex = (c, doc) => PAL[c] || (/^#/.test(c || "") ? c : null);
function autoColor(obj, doc) {
  const bg = (doc.settings.bg || "").toLowerCase();
  const opts = AUTO.filter(k => PAL[k] !== bg);
  return PAL[opts[seedOf(obj.id) % opts.length]];
}

// small cache of halftone patterns per canvas context
const halftones = new WeakMap();
function halftone(ctx) {
  let p = halftones.get(ctx);
  if (!p) {
    const t = document.createElement("canvas"); t.width = t.height = 14;
    const g = t.getContext("2d"); g.fillStyle = "rgba(0,0,0,.22)";
    g.beginPath(); g.arc(7, 7, 2.9, 0, 7); g.fill();
    p = ctx.createPattern(t, "repeat"); halftones.set(ctx, p);
  }
  return p;
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const off = (x, y) => ({ x, y, r: 0, s: 1, v: 0, on: false });
const boing = {
  id: "boing", name: "BOING!", kind: "animation", format: "4:5",
  settings: { bg: "#2ec4f1" },
  objects: [
    { id: "burst", type: "shape", asset: "burst", name: "Burst", color: "yellow" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "white" },
    { id: "word", type: "text", name: "BOING!", text: "BOING!", font: "Bagel Fat One", size: 170, weight: 400, color: "pink", align: "center", spacing: 2 },
    { id: "up", type: "arrow", name: "Up", color: "red" }, { id: "down", type: "arrow", name: "Down", color: "red" },
  ],
  steps: [
    { hold: 4, states: { burst: S(500, 390, 0, .55), word: off(500, 390), bean: S(500, 900, 0, 1.4, { v: 4 }), up: { x: 230, y: 960, x2: 230, y2: 760, on: true }, down: { x: 780, y: 650, x2: 780, y2: 860, on: false } } },
    { hold: 4, states: { burst: S(500, 390, 8, 1.15), word: S(500, 300, -7, 1), bean: S(500, 640, -6, 1.5, { v: 1 }), up: { x: 230, y: 960, x2: 230, y2: 760, on: false }, down: { x: 780, y: 650, x2: 780, y2: 860, on: false } } },
    { hold: 4, states: { burst: S(500, 390, -6, 1.3), word: S(500, 290, 5, 1.15), bean: S(500, 570, 5, 1.5, { v: 2 }), up: { x: 230, y: 960, x2: 230, y2: 760, on: false }, down: { x: 780, y: 650, x2: 780, y2: 860, on: true } } },
    { hold: 4, states: { burst: S(500, 390, 3, 1), word: S(500, 300, -3, 1.05), bean: S(500, 880, 0, 1.45, { v: 3 }), up: { x: 230, y: 960, x2: 230, y2: 760, on: false }, down: { x: 780, y: 650, x2: 780, y2: 860, on: false } } },
    { hold: 5, states: { burst: S(500, 390, 0, .7), word: off(500, 390), bean: S(500, 900, 0, 1.4, { v: 0 }), up: { x: 230, y: 960, x2: 230, y2: 760, on: false }, down: { x: 780, y: 650, x2: 780, y2: 860, on: false } } },
  ],
};
const bubble = {
  id: "hej-bubble", name: "Poster: hej bubble", kind: "poster", format: "4:5",
  settings: { bg: "#ffe14d" },
  objects: [
    { id: "bubble", type: "shape", asset: "bubble", name: "Speech bubble", color: "white" },
    { id: "hej", type: "text", name: "hej!", text: "hej!", font: "Bagel Fat One", size: 170, weight: 400, color: "pink", align: "center" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "cyan" },
    { id: "zap", type: "shape", asset: "zap", name: "Zap", color: "red" },
  ],
  steps: [{ hold: 12, states: { bubble: S(620, 380, -4, 1.7), hej: S(625, 370, -6, 1), bean: S(410, 880, -4, 1.9, { v: 2 }), zap: S(180, 420, -14, 1.1) } }],
};

export default {
  id: "pop-art",
  name: "Pop Art",
  blurb: "Comic-book loud: flat colours, fat outlines, halftone dots, a spinning sunburst and bouncy moves.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 12, motion: "bouncy", tween: 4, arrowGrow: 2,
    bg: "#ffe14d", rays: true, dots: true, shadow: true, halftone: true, border: true,
    outline: 7, wobble: 4,
  },
  settings: [
    { key: "bg", label: "Background", type: "color" },
    { key: "rays", label: "Sunburst", type: "toggle" },
    { key: "dots", label: "Halftone corners", type: "toggle" },
    { key: "halftone", label: "Dots inside shapes", type: "toggle" },
    { key: "shadow", label: "Drop shadows", type: "toggle" },
    { key: "border", label: "Comic panel border", type: "toggle" },
    { key: "outline", label: "Outline", type: "range", min: 2, max: 14, step: 1 },
    { key: "wobble", label: "Print wobble", type: "range", min: 0, max: 20, step: 1 },
  ],
  palette: () => Object.keys(PAL).map(id => ({ id, label: LABEL[id], color: PAL[id] })),
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [boing, bubble, ...BEAN_STARTERS, { id: "blank", name: "Blank page", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 6, states: {} }] }],
  fonts: ["Bagel Fat One", "Archivo Black", "Rubik Mono One", "Shantell Sans", "DM Serif Display", "Caveat Brush"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "POP!", font: "Bagel Fat One", size: 170, weight: 400, color: "pink", align: "center", style: "fill", spacing: 2 }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "red" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },

  drawBackground() {},

  drawPage(ctx, doc, b, ph) {
    const S = doc.settings, bg = S.bg || PAL.yellow;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1000, ph);
    if (S.rays) {
      const cx = 500, cy = ph * .42, R = 2000, n = 18, spin = (b * .9) * Math.PI / 180;
      ctx.fillStyle = mix(bg, "#ffffff", .3);
      for (let i = 0; i < n; i += 2) {
        const a0 = spin + i / n * Math.PI * 2, a1 = spin + (i + 1) / n * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
        ctx.closePath(); ctx.fill();
      }
    }
    if (S.dots) {
      ctx.fillStyle = mix(bg, "#000000", .2);
      const step = 26;
      for (const [cx, cy] of [[0, 0], [1000, ph]]) {
        for (let y = 0; y <= ph; y += step) for (let x = 0; x <= 1000; x += step) {
          const d = Math.hypot(x - cx, y - cy), r = 10 * (1 - d / 520);
          if (r > .6) { ctx.beginPath(); ctx.arc(x + (y / step % 2) * step / 2, y, r, 0, 7); ctx.fill(); }
        }
      }
    }
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id);
    if (obj.type === "text") return drawText(ctx, obj, st, b, seed, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const wob = (S.wobble || 0) / 10, lw = (S.outline || 7) / (st.s || 1);
    const fill = hex(obj.color, doc) || autoColor(obj, doc), filled = obj.fill !== false;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (S.shadow && filled) {
      const [ox, oy] = localOffset(13, 13, st);
      ctx.save(); ctx.translate(ox, oy); ctx.fillStyle = INK;
      shapes.forEach((sh, i) => { if (sh.fill !== false && sh.type !== "line" && tracePath(ctx, sh, b, seed * 37 + i, wob) === "closed") ctx.fill(); });
      ctx.restore();
    }
    shapes.forEach((sh, i) => {
      const id = seed * 37 + i, kind = tracePath(ctx, sh, b, id, wob);
      if (kind === "dot") { ctx.fillStyle = INK; ctx.fill(); return; }
      if (kind === "closed" && filled && sh.fill !== false) {
        ctx.fillStyle = fill; ctx.fill();
        if (S.halftone) {
          // dots on the lower-right side only, like printed shading
          ctx.save(); ctx.clip();
          ctx.beginPath(); ctx.moveTo(-3000, 3000); ctx.lineTo(3000, -2960); ctx.lineTo(3000, 3000); ctx.closePath();
          ctx.fillStyle = halftone(ctx); ctx.fill();
          ctx.restore();
          tracePath(ctx, sh, b, id, wob);
        }
      }
      ctx.strokeStyle = INK; ctx.lineWidth = kind === "open" ? lw * .85 : lw; ctx.stroke();
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const col = hex(obj.color, doc) || PAL.red, w = (obj.weight || 7) * 1.6;
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), L = w * 2.6;
    const bx = ex - Math.cos(ang) * L * .8, by = ey - Math.sin(ang) * L * .8;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const line = (lw, c) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(bx, by); ctx.stroke(); };
    if (doc.settings.shadow) { ctx.save(); ctx.translate(9, 9); line(w + 10, INK); ctx.restore(); }
    line(w + 10, INK); line(w, col);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - .55) * L, ey - Math.sin(ang - .55) * L);
    ctx.lineTo(ex - Math.cos(ang + .55) * L, ey - Math.sin(ang + .55) * L);
    ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  },

  drawOverlay(ctx, W, H, doc) {
    if (!doc.settings.border) return;
    const lw = W * .018;
    ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, "Bagel Fat One");
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, b, seed, doc) {
  const size = obj.size || 100, col = hex(obj.color, doc) || PAL.pink, wob = (doc.settings.wobble || 0) / 10;
  const [ox, oy] = localOffset(size * .07, size * .07, { r: 0, s: 1 });
  ctx.lineJoin = "round";
  eachLine(ctx, obj, "Bagel Fat One", (line, y, i) => {
    ctx.save();
    ctx.translate((rnd(b, seed, i * 2 + 1) - .5) * wob * 2, y + (rnd(b, seed, i * 2 + 2) - .5) * wob * 2);
    const thick = Math.max(4, size / 8);
    if (doc.settings.shadow) { ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = thick; ctx.strokeText(line, ox, oy); ctx.fillText(line, ox, oy); }
    ctx.strokeStyle = INK; ctx.lineWidth = thick; ctx.strokeText(line, 0, 0);
    if (obj.style === "outline") { ctx.strokeStyle = col; ctx.lineWidth = thick * .45; ctx.strokeText(line, 0, 0); }
    else { ctx.fillStyle = col; ctx.fillText(line, 0, 0); }
    ctx.restore();
  });
}
