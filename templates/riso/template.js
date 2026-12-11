// Riso Print: a two-ink risograph zine. Fluoro pink and blue overprint (multiply), the second
// ink drifts out of register every frame, the ink is grainy and a little under-inked,
// and things jump at a choppy 8 fps like a flip-book.

import { drawArrow as sketchArrow, hash, localOffset, mix, rnd, seedOf, tracePath } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const petals = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r = i % 2 ? 40 : 78; return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]; });
const ASSETS = {
  ...PARTS,
  flower: part("Flower", "Zine", [{ type: "blob", pts: petals }, { type: "ellipse", cx: 0, cy: 0, rx: 20, ry: 20, fill: false }]),
  squiggle: part("Squiggle", "Zine", [{ type: "line", width: 9, pts: Array.from({ length: 9 }, (_, i) => [-160 + i * 40, i % 2 ? -22 : 22]) }]),
  blobby: part("Splodge", "Zine", [{ type: "blob", pts: [[-90, -20], [-50, -80], [10, -60], [70, -90], [100, -10], [60, 70], [-10, 50], [-70, 80]] }]),
};

// which inks an object prints with
const INKS = { a: ["a"], b: ["b"], ab: ["a", "b"] };
const inkHex = (k, S) => k === "a" ? S.inkA : S.inkB;
const pick = (obj, fallback) => INKS[obj.color] ? obj.color : fallback(obj);
const autoShape = (obj) => obj.asset === "bean" ? "a" : ["a", "b", "ab"][seedOf(obj.id) % 3];

// the per-frame misregistration of ink B, in page units
function drift(S, b, seed) {
  const m = S.misreg || 0;
  return [m * .8 + (rnd(b, seed, 71) - .5) * m * .6, m * .5 + (rnd(b, seed, 72) - .5) * m * .6];
}

// grain: paper-coloured specks laid over everything, so ink looks patchy but paper stays paper
const grains = new Map();
function grainTile(paper) {
  if (grains.has(paper)) return grains.get(paper);
  const t = document.createElement("canvas"); t.width = t.height = 200;
  const g = t.getContext("2d"); g.fillStyle = paper;
  for (let i = 0; i < 520; i++) {
    g.globalAlpha = .18 + hash(i * 13) * .4;
    const r = .4 + hash(i * 7) * 1.1;
    g.beginPath(); g.arc(hash(i * 3) * 200, hash(i * 5) * 200, r, 0, 7); g.fill();
  }
  grains.set(paper, t); return t;
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const zine = {
  id: "zine", name: "Poster: zine cover", kind: "poster", format: "4:5",
  settings: {},
  objects: [
    { id: "splodge", type: "shape", asset: "blobby", name: "Splodge", color: "b" },
    { id: "title", type: "text", name: "BEAN ZINE", text: "BEAN\nZINE", font: "Archivo Black", size: 250, weight: 400, color: "ab", align: "center", spacing: 4, lineHeight: .88 },
    { id: "issue", type: "text", name: "issue", text: "issue no. 1 — all about beans", font: "Space Mono", size: 30, weight: 700, color: "b", align: "center" },
    { id: "f1", type: "shape", asset: "flower", name: "Flower", color: "b" },
    { id: "f2", type: "shape", asset: "flower", name: "Flower 2", color: "a" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "a" },
    { id: "sq", type: "shape", asset: "squiggle", name: "Squiggle", color: "a" },
  ],
  steps: [{ hold: 12, states: {
    splodge: S(350, 960, 10, 2.1), title: S(500, 320, -3), issue: S(500, 560),
    f1: S(200, 780, 0, .9), f2: S(820, 690, 20, .7), bean: S(600, 880, -5, 1.6, { v: 2 }), sq: S(500, 1140, 0, 1.1),
  } }],
};
const flowers = {
  id: "flower-power", name: "Flower power", kind: "animation", format: "1:1",
  settings: {},
  objects: [
    ...[0, 1, 2, 3].map(i => ({ id: "f" + i, type: "shape", asset: "flower", name: "Flower " + (i + 1), color: i % 2 ? "a" : "b" })),
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "ab" },
  ],
  steps: [0, 1, 2].map(k => ({ hold: 3, states: {
    f0: S(200, 220, k * 30, .9), f1: S(800, 230, -k * 30, .8), f2: S(190, 800, -k * 25, .8), f3: S(810, 790, k * 25, .95),
    bean: S(500, 560, [-6, 0, 6][k], 1.5, { v: [0, 2, 3][k] }),
  } })),
};

export default {
  id: "riso",
  name: "Riso Print",
  blurb: "Two-ink zine print: fluoro pink and blue overprinting, wobbly registration, grainy ink, flip-book jumps.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 8, motion: "snap", tween: 3, arrowGrow: 2,
    paper: "#f4efe3", inkA: "#ff48b0", inkB: "#0078bf", misreg: 7, wobble: 7, grain: true,
  },
  settings: [
    { key: "paper", label: "Paper", type: "color" },
    { key: "inkA", label: "Ink 1", type: "color" },
    { key: "inkB", label: "Ink 2", type: "color" },
    { key: "misreg", label: "Misregistration", type: "range", min: 0, max: 18, step: 1, hint: "How far ink 2 drifts" },
    { key: "wobble", label: "Hand wobble", type: "range", min: 0, max: 30, step: 1 },
    { key: "grain", label: "Grainy ink", type: "toggle" },
  ],
  palette: (doc) => [
    { id: "a", label: "Ink 1", color: doc.settings.inkA },
    { id: "b", label: "Ink 2", color: doc.settings.inkB },
    { id: "ab", label: "Both", color: mix(doc.settings.inkA, doc.settings.inkB, .5) },
  ],
  shapeColors: true,
  customColor: false,

  assets: ASSETS,
  starters: [zine, flowers, ...BEAN_STARTERS, { id: "blank", name: "Blank page", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 4, states: {} }] }],
  fonts: ["Archivo Black", "Space Mono", "Rubik Mono One", "Shantell Sans", "Instrument Serif", "Caveat Brush"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "ZINE", font: "Archivo Black", size: 160, weight: 400, color: "ab", align: "center", style: "fill", spacing: 4 }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "b" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph) {
    ctx.fillStyle = doc.settings.paper; ctx.fillRect(0, 0, 1000, ph);
    // faint paper fibres
    ctx.fillStyle = mix(doc.settings.paper, "#7a6a50", .25); ctx.globalAlpha = .25;
    for (let i = 0; i < 260; i++) ctx.fillRect(hash(i * 11) * 1000, hash(i * 17) * ph, 1 + hash(i) * 6, 1.2);
    ctx.globalAlpha = 1;
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id), wob = (S.wobble || 0) / 10;
    ctx.globalCompositeOperation = "multiply";
    if (obj.type === "text") return drawText(ctx, obj, st, b, seed, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const inks = INKS[pick(obj, autoShape)], filled = obj.fill !== false;
    const lineInk = inks.length === 1 && inks[0] === "b" ? "a" : "b";
    const k = st.s || 1;
    const offsetFor = (ink) => ink === "b" ? localOffset(...drift(S, b, seed), st) : [0, 0];
    ctx.lineCap = "round"; ctx.lineJoin = "round";

    // fills, one pass per ink
    for (const ink of inks) {
      const [ox, oy] = offsetFor(ink);
      ctx.save(); ctx.translate(ox, oy); ctx.fillStyle = inkHex(ink, S); ctx.globalAlpha *= .9;
      shapes.forEach((sh, i) => {
        if (!filled || sh.fill === false || sh.type === "line" || sh.type === "dot") return;
        if (tracePath(ctx, sh, b, seed * 37 + i + (ink === "b" ? 500 : 0), wob) === "closed") ctx.fill();
      });
      ctx.restore();
    }
    // lines, dots and outlines in the contrasting ink, misregistered
    const [lx, ly] = offsetFor(lineInk);
    ctx.save(); ctx.translate(lx, ly);
    const lc = inkHex(lineInk, S);
    shapes.forEach((sh, i) => {
      const kind = tracePath(ctx, sh, b, seed * 37 + i + 900, wob);
      if (kind === "dot") { ctx.fillStyle = lc; ctx.fill(); return; }
      if (kind === "closed" && filled && sh.fill !== false) { ctx.strokeStyle = lc; ctx.lineWidth = 3 / k; ctx.globalAlpha = .55; ctx.stroke(); ctx.globalAlpha = 1; return; }
      ctx.strokeStyle = kind === "closed" ? inkHex(inks[0], S) : lc; ctx.lineWidth = (sh.width || 4) / k; ctx.stroke();
    });
    ctx.restore();
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings;
    ctx.globalCompositeOperation = "multiply";
    const ink = INKS[obj.color] ? obj.color : "b";
    sketchArrow(ctx, st, b, seedOf(obj.id), progress, { wob: (S.wobble || 0) / 10 }, inkHex(ink === "ab" ? "b" : ink, S), obj.weight || 7);
  },

  drawOverlay(ctx, W, H, doc, b) {
    if (!doc.settings.grain) return;
    const t = grainTile(doc.settings.paper), p = ctx.createPattern(t, "repeat");
    const s = W / 1000 * 1.2, ox = (b * 53) % 200, oy = (b * 31) % 200;
    ctx.save(); ctx.scale(s, s); ctx.translate(-ox, -oy); ctx.fillStyle = p;
    ctx.fillRect(ox, oy, W / s, H / s); ctx.restore();
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, "Archivo Black");
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, b, seed, doc) {
  const S = doc.settings, inks = INKS[pick(obj, () => "ab")], wob = (S.wobble || 0) / 10;
  for (const ink of inks) {
    const [ox, oy] = ink === "b" && inks.length > 1 ? localOffset(...drift(S, b, seed), st) : [0, 0];
    ctx.save(); ctx.translate(ox, oy);
    const c = inkHex(ink, S);
    eachLine(ctx, obj, "Archivo Black", (line, y, i) => {
      const jx = (rnd(b, seed, i * 5 + (ink === "b" ? 3 : 1)) - .5) * wob, jy = (rnd(b, seed, i * 5 + 2) - .5) * wob;
      ctx.globalAlpha = .92;
      if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(2, (obj.size || 100) / 30); ctx.strokeText(line, jx, y + jy); }
      else { ctx.fillStyle = c; ctx.fillText(line, jx, y + jy); }
    });
    ctx.restore();
  }
}
