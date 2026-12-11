// Minimal: quiet paper, solid silhouettes, one sharp accent, hairline arrows,
// a running step counter, and smooth eased motion between poses. No wobble at all.

import { luminance, tracePath, seedOf } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const ASSETS = {
  ...PARTS,
  ring: part("Ring", "Geometry", [{ type: "ellipse", cx: 0, cy: 0, rx: 70, ry: 70, fill: false, width: 4 }]),
  disc: part("Disc", "Geometry", [{ type: "ellipse", cx: 0, cy: 0, rx: 70, ry: 70 }]),
  half: part("Half circle", "Geometry", [{ type: "poly", closed: true, pts: [...Array.from({ length: 25 }, (_, i) => { const a = Math.PI + i / 24 * Math.PI; return [Math.round(Math.cos(a) * 90), Math.round(Math.sin(a) * 90)]; })] }]),
  bar: part("Bar", "Geometry", [{ type: "rrect", x: -120, y: -12, w: 240, h: 24, r: 12 }]),
  arch: part("Arch", "Geometry", [{ type: "blob", pts: [[-70, 90], [-70, -20], [-40, -80], [40, -80], [70, -20], [70, 90]] }]),
};

const colorOf = (c, doc) => {
  const S = doc.settings;
  return { ink: S.ink, accent: S.accent, mute: S.mute, paper: S.paper }[c] || (/^#/.test(c || "") ? c : null);
};

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const N = 8;
const orbit = {
  id: "orbit", name: "Orbit", kind: "animation", format: "4:5",
  settings: { tween: 8 },
  objects: [
    { id: "path", type: "shape", name: "Orbit path", color: "mute", variants: [{ name: "Default", shapes: [{ type: "ellipse", cx: 0, cy: 0, rx: 330, ry: 150, fill: false, width: 2 }] }] },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "ink" },
    { id: "ball", type: "shape", asset: "disc", name: "Moon", color: "accent" },
    { id: "label", type: "text", name: "caption", text: "one small orbit", font: "Schibsted Grotesk", size: 30, weight: 500, color: "ink", align: "left" },
  ],
  steps: Array.from({ length: N }, (_, i) => {
    const a = -Math.PI / 2 + i / N * Math.PI * 2;
    return { hold: 8, states: {
      path: S(500, 700), bean: S(500, 760, Math.sin(a) * 6, 1.25, { v: i % 4 === 2 ? 1 : 0 }),
      ball: S(500 + Math.cos(a) * 330, 700 + Math.sin(a) * 150, 0, .55), label: S(70, 1120),
    } };
  }),
};
const quiet = {
  id: "quiet", name: "Poster: slow down", kind: "poster", format: "4:5",
  settings: {},
  objects: [
    { id: "title", type: "text", name: "slow down.", text: "slow\ndown.", font: "Schibsted Grotesk", size: 230, weight: 700, color: "ink", align: "left", spacing: -8, lineHeight: .9 },
    { id: "half", type: "shape", asset: "half", name: "Half circle", color: "accent" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "ink" },
    { id: "note", type: "text", name: "note", text: "a bean, resting", font: "Schibsted Grotesk", size: 30, weight: 500, color: "ink", align: "left" },
  ],
  steps: [{ hold: 12, states: {
    title: S(70, 420), half: S(700, 1020, 0, 2.2), bean: S(700, 950, -84, 1.05, { v: 4 }), note: S(70, 1120),
  } }],
};

export default {
  id: "minimal",
  name: "Minimal",
  blurb: "Quiet and exact: solid silhouettes, one accent colour, hairline arrows and smooth, eased motion.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 24, motion: "smooth", tween: 10, arrowGrow: 8,
    paper: "#f2f0eb", ink: "#151515", accent: "#ff4f00", mute: "#c9c5bb",
    shapes: "solid", grid: true, label: "typera", counter: true,
  },
  settings: [
    { key: "paper", label: "Paper", type: "color" },
    { key: "ink", label: "Ink", type: "color" },
    { key: "accent", label: "Accent", type: "color" },
    { key: "mute", label: "Quiet grey", type: "color" },
    { key: "shapes", label: "Shapes", type: "select", options: [["solid", "Solid silhouettes"], ["line", "Line drawings"]] },
    { key: "grid", label: "Dot grid", type: "toggle" },
    { key: "label", label: "Corner label", type: "text" },
    { key: "counter", label: "Step counter", type: "toggle" },
  ],
  palette: (doc) => [
    { id: "ink", label: "Ink", color: doc.settings.ink },
    { id: "accent", label: "Accent", color: doc.settings.accent },
    { id: "mute", label: "Grey", color: doc.settings.mute },
    { id: "paper", label: "Paper", color: doc.settings.paper },
  ],
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [orbit, quiet, ...BEAN_STARTERS, { id: "blank", name: "Blank page", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 12, states: {} }] }],
  fonts: ["Schibsted Grotesk", "Instrument Serif", "Space Mono", "DM Serif Display", "Archivo Black"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "Less.", font: "Schibsted Grotesk", size: 140, weight: 700, color: "ink", align: "center", style: "fill", spacing: -4 }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "ink", weight: 3 }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph, info = {}) {
    const S = doc.settings;
    ctx.fillStyle = S.paper; ctx.fillRect(0, 0, 1000, ph);
    if (S.grid) {
      ctx.fillStyle = S.mute;
      for (let y = 140; y < ph - 60; y += 50) for (let x = 70; x <= 930; x += 50) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill(); }
    }
    ctx.fillStyle = S.ink; ctx.font = '500 22px "Schibsted Grotesk", system-ui, sans-serif'; ctx.textBaseline = "alphabetic";
    if (S.label) { ctx.textAlign = "left"; ctx.fillText(S.label, 70, 80); }
    if (S.counter && info.steps > 1) {
      const p = n => String(n).padStart(2, "0");
      ctx.textAlign = "right"; ctx.fillText(`${p(info.step + 1)} / ${p(info.steps)}`, 930, 80);
    }
    ctx.textAlign = "left";
    ctx.strokeStyle = S.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(70, 100); ctx.lineTo(930, 100); ctx.stroke();
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings;
    if (obj.type === "text") return drawText(ctx, obj, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || S.ink, k = st.s || 1;
    const solid = S.shapes !== "line" && obj.fill !== false;
    const hasFill = solid && shapes.some(sh => sh.fill !== false && sh.type !== "line" && sh.type !== "dot");
    const detail = hasFill ? (luminance(c) > .55 ? S.ink : S.paper) : c;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    shapes.forEach((sh) => {
      const kind = tracePath(ctx, sh, 0, 0, 0);
      if (kind === "dot") { ctx.fillStyle = detail; ctx.fill(); return; }
      if (kind === "closed" && solid && sh.fill !== false) { ctx.fillStyle = c; ctx.fill(); return; }
      ctx.strokeStyle = kind === "open" ? detail : c;
      ctx.lineWidth = (sh.width || 3.2) / k; ctx.stroke();
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const c = colorOf(obj.color, doc) || doc.settings.ink, w = obj.weight || 3;
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), L = 10 + w * 3;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w; ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(ex - Math.cos(ang) * L * .6, ey - Math.sin(ang) * L * .6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - .42) * L, ey - Math.sin(ang - .42) * L);
    ctx.lineTo(ex - Math.cos(ang + .42) * L, ey - Math.sin(ang + .42) * L);
    ctx.closePath(); ctx.fill();
  },

  drawOverlay() {},

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, "Schibsted Grotesk");
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, doc) {
  const c = colorOf(obj.color, doc) || doc.settings.ink;
  eachLine(ctx, obj, "Schibsted Grotesk", (line, y) => {
    if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, (obj.size || 100) / 60); ctx.strokeText(line, 0, y); }
    else { ctx.fillStyle = c; ctx.fillText(line, 0, y); }
  });
}
