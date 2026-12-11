// Blueprint: a technical drawing on cyan-blue paper. White hairlines, hatched fills,
// a measured grid, a title block that counts the sheets, and arrows that are dimension lines
// (with their length written on them). Things glide like an exploded-view animation.

import { hash, rnd, seedOf, tracePath, mix } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const gear = Array.from({ length: 24 }, (_, i) => {
  const a = i / 24 * Math.PI * 2 + (i % 2 ? .08 : -.08), r = (i >> 1) % 2 ? 62 : 80;
  return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
});
const ASSETS = {
  ...PARTS,
  gear: part("Gear", "Workshop", [{ type: "poly", closed: true, pts: gear }, { type: "ellipse", cx: 0, cy: 0, rx: 22, ry: 22, fill: false }]),
  bolt: part("Bolt", "Workshop", [{ type: "poly", closed: true, pts: [[-30, -50], [30, -50], [40, -30], [-40, -30]] }, { type: "rrect", x: -14, y: -30, w: 28, h: 110, r: 4 }, ...[0, 1, 2, 3, 4].map(i => ({ type: "line", pts: [[-14, -14 + i * 18], [14, -6 + i * 18]] }))]),
  crosshair: part("Crosshair", "Workshop", [{ type: "ellipse", cx: 0, cy: 0, rx: 40, ry: 40, fill: false, width: 2 }, { type: "line", width: 2, pts: [[-60, 0], [60, 0]] }, { type: "line", width: 2, pts: [[0, -60], [0, 60]] }]),
};

const colorOf = (c, doc) => {
  const S = doc.settings;
  return { line: S.line, accent: S.accent, paper: S.paper }[c] || (/^#/.test(c || "") ? c : null);
};
const FONT = "Space Mono";

// faint chalky specks, the paper's texture
const specks = new Map();
function speckTile(color) {
  if (specks.has(color)) return specks.get(color);
  const t = document.createElement("canvas"); t.width = t.height = 220;
  const g = t.getContext("2d"); g.fillStyle = color;
  for (let i = 0; i < 380; i++) { g.globalAlpha = .04 + hash(i * 19) * .1; g.fillRect(hash(i * 3) * 220, hash(i * 5) * 220, 1 + hash(i) * 2, 1 + hash(i * 7) * 2); }
  specks.set(color, t); return t;
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const off = (x, y) => ({ x, y, r: 0, s: 1, v: 0, on: false });
const A = (x, y, x2, y2, on = true) => ({ x, y, x2, y2, on });
const label = (id, t) => ({ id, type: "text", name: t, text: t, font: FONT, size: 26, weight: 700, color: "line", align: "left" });
const exploded = {
  id: "exploded", name: "Exploded moka", kind: "animation", format: "4:5",
  settings: { project: "MOKA POT, 3-CUP" },
  objects: [
    { id: "base", type: "shape", asset: "mokaBase", name: "Boiler" },
    { id: "funnel", type: "shape", asset: "mokaFunnel", name: "Funnel" },
    { id: "top", type: "shape", asset: "mokaTop", name: "Upper chamber" },
    label("la", "A — UPPER CHAMBER"), label("lb", "B — FILTER FUNNEL"), label("lc", "C — BOILER"),
    { id: "dim", type: "arrow", name: "Height", color: "accent" },
    { id: "title", type: "text", name: "title", text: "FIG. 1", font: FONT, size: 56, weight: 700, color: "line", align: "left" },
  ],
  steps: [
    { hold: 12, states: { base: S(430, 900, 0, 1.3), funnel: S(430, 860, 0, 1.3), top: S(430, 728, 0, 1.3), la: off(640, 420), lb: off(640, 660), lc: off(640, 900), dim: A(170, 590, 170, 990, false), title: S(90, 200) } },
    { hold: 12, states: { base: S(430, 900, 0, 1.3), funnel: S(430, 660, 0, 1.3), top: S(430, 420, 0, 1.3), la: off(640, 420), lb: off(640, 660), lc: off(640, 900), dim: A(170, 290, 170, 990, false), title: S(90, 200) } },
    { hold: 10, states: { base: S(430, 900, 0, 1.3), funnel: S(430, 660, 0, 1.3), top: S(430, 420, 0, 1.3), la: S(640, 420), lb: S(640, 660), lc: S(640, 900), dim: A(170, 290, 170, 990), title: S(90, 200) } },
    { hold: 16, states: { base: S(430, 900, 0, 1.3), funnel: S(430, 660, 0, 1.3), top: S(430, 420, 0, 1.3), la: S(640, 420), lb: S(640, 660), lc: S(640, 900), dim: A(170, 290, 170, 990), title: S(90, 200) } },
  ],
};
const patent = {
  id: "patent", name: "Poster: bean patent", kind: "poster", format: "4:5",
  settings: { project: "BEAN, MK. I" },
  objects: [
    { id: "c", type: "shape", asset: "crosshair", name: "Centre mark", color: "accent" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean" },
    { id: "h", type: "arrow", name: "Height", color: "accent" }, { id: "w", type: "arrow", name: "Width", color: "accent" },
    { id: "title", type: "text", name: "title", text: "THE BEAN", font: FONT, size: 110, weight: 700, color: "line", align: "left", spacing: -2 },
    { id: "sub", type: "text", name: "sub", text: "fig. 2 — side elevation, smiling", font: FONT, size: 26, weight: 400, color: "line", align: "left" },
  ],
  steps: [{ hold: 12, states: {
    c: S(530, 680, 0, 1.1), bean: S(520, 760, 0, 2.3, { v: 2 }), h: A(260, 330, 260, 990), w: A(377, 1040, 699, 1040),
    title: S(90, 160), sub: S(94, 230),
  } }],
};

export default {
  id: "blueprint",
  name: "Blueprint",
  blurb: "Technical drawing on cyan paper: white hairlines, hatched fills, a title block, and arrows that measure things.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 12, motion: "smooth", tween: 8, arrowGrow: 6,
    paper: "#1f4e8c", line: "#eef6ff", accent: "#ffd23f",
    hatch: true, grid: true, jitter: 3, titleBlock: true, project: "TYPERA",
  },
  settings: [
    { key: "paper", label: "Paper", type: "color" },
    { key: "line", label: "Lines", type: "color" },
    { key: "accent", label: "Dimensions", type: "color" },
    { key: "hatch", label: "Hatched fills", type: "toggle" },
    { key: "grid", label: "Grid", type: "toggle" },
    { key: "jitter", label: "Pencil jitter", type: "range", min: 0, max: 20, step: 1 },
    { key: "titleBlock", label: "Title block", type: "toggle" },
    { key: "project", label: "Drawing title", type: "text", when: s => s.titleBlock },
  ],
  palette: (doc) => [
    { id: "line", label: "Lines", color: doc.settings.line },
    { id: "accent", label: "Dimensions", color: doc.settings.accent },
    { id: "paper", label: "Paper", color: doc.settings.paper },
  ],
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [exploded, patent, ...BEAN_STARTERS, { id: "blank", name: "Blank sheet", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 12, states: {} }] }],
  fonts: ["Space Mono", "Schibsted Grotesk", "Rubik Mono One", "Instrument Serif"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "FIG. 3", font: FONT, size: 90, weight: 700, color: "line", align: "center", style: "fill" }; },
  newArrow() { return { type: "arrow", name: "Dimension", color: "accent", weight: 2.5 }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph, info = {}) {
    const S = doc.settings;
    ctx.fillStyle = S.paper; ctx.fillRect(0, 0, 1000, ph);
    const g = ctx.createRadialGradient(500, ph / 2, 100, 500, ph / 2, ph * .75);
    g.addColorStop(0, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(0,0,0,.18)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, ph);
    if (S.grid) {
      ctx.strokeStyle = S.line;
      for (let x = 50, i = 0; x < 1000; x += 25, i++) { ctx.globalAlpha = i % 5 === 1 ? .2 : .07; ctx.lineWidth = i % 5 === 1 ? 1.2 : .8; ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, ph - 40); ctx.stroke(); }
      for (let y = 50, i = 0; y < ph; y += 25, i++) { ctx.globalAlpha = i % 5 === 1 ? .2 : .07; ctx.lineWidth = i % 5 === 1 ? 1.2 : .8; ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(960, y); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    // sheet border
    ctx.strokeStyle = S.line; ctx.lineWidth = 3; ctx.strokeRect(40, 40, 920, ph - 80);
    ctx.lineWidth = 1; ctx.strokeRect(52, 52, 896, ph - 104);
    if (S.titleBlock) {
      const w = 380, h = 120, x = 948 - w, y = ph - 52 - h;
      ctx.fillStyle = S.paper; ctx.fillRect(x, y, w, h);
      ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 64); ctx.lineTo(x + w, y + 64); ctx.moveTo(x + 190, y + 64); ctx.lineTo(x + 190, y + h); ctx.stroke();
      ctx.fillStyle = S.line; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
      ctx.font = `400 15px "${FONT}", monospace`; ctx.fillText("DRAWING", x + 12, y + 20); ctx.fillText("SHEET", x + 12, y + 84); ctx.fillText("DRAWN BY", x + 202, y + 84);
      ctx.font = `700 26px "${FONT}", monospace`; ctx.fillText(String(S.project || "").slice(0, 22), x + 12, y + 52);
      const p = n => String(n).padStart(2, "0");
      ctx.font = `700 22px "${FONT}", monospace`;
      ctx.fillText(`${p((info.step || 0) + 1)} / ${p(info.steps || 1)}`, x + 12, y + 110); ctx.fillText("typera", x + 202, y + 110);
    }
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id), wob = (S.jitter || 0) / 10;
    if (obj.type === "text") return drawText(ctx, obj, st, b, seed, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || S.line, k = st.s || 1;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    shapes.forEach((sh, i) => {
      const kind = tracePath(ctx, sh, b, seed * 37 + i, wob);
      if (kind === "dot") { ctx.fillStyle = c; ctx.fill(); return; }
      if (kind === "closed" && obj.fill !== false && sh.fill !== false) {
        // knock out what's behind, then hatch
        ctx.fillStyle = S.paper; ctx.fill();
        if (S.hatch) {
          ctx.save(); ctx.clip();
          ctx.strokeStyle = c; ctx.globalAlpha *= .35; ctx.lineWidth = 1.2 / k;
          const gap = 11 / k; ctx.beginPath();
          for (let d = -400; d < 400; d += gap) { ctx.moveTo(d - 300, -300); ctx.lineTo(d + 300, 300); }
          ctx.stroke(); ctx.restore();
          tracePath(ctx, sh, b, seed * 37 + i, wob);
        }
      }
      ctx.strokeStyle = c; ctx.lineWidth = Math.max(2.2, (sh.width || 3) * .8) / k; ctx.stroke();
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings, c = colorOf(obj.color, doc) || S.accent, w = obj.weight || 2.5;
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), nx = -Math.sin(ang), ny = Math.cos(ang), L = 22;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w; ctx.lineCap = "butt";
    // extension ticks at both ends
    const tick = (x, y) => { ctx.beginPath(); ctx.moveTo(x - nx * 24, y - ny * 24); ctx.lineTo(x + nx * 24, y + ny * 24); ctx.stroke(); };
    tick(st.x, st.y);
    ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(ex, ey); ctx.stroke();
    const head = (x, y, a) => {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(a - .3) * L, y - Math.sin(a - .3) * L); ctx.lineTo(x - Math.cos(a + .3) * L, y - Math.sin(a + .3) * L);
      ctx.closePath(); ctx.fill();
    };
    head(st.x, st.y, ang + Math.PI);
    if (progress >= .99) {
      head(st.x2, st.y2, ang); tick(st.x2, st.y2);
      // the measurement, written along the line
      const len = Math.round(Math.hypot(st.x2 - st.x, st.y2 - st.y));
      let ta = ang; if (ta > Math.PI / 2 || ta < -Math.PI / 2) ta += Math.PI;
      ctx.save(); ctx.translate((st.x + st.x2) / 2, (st.y + st.y2) / 2); ctx.rotate(ta);
      ctx.font = `700 24px "${FONT}", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const label = `${len} mm`, tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = S.paper; ctx.fillRect(-tw / 2, -16, tw, 32);
      ctx.fillStyle = c; ctx.fillText(label, 0, 1);
      ctx.restore();
    }
  },

  drawOverlay(ctx, W, H, doc) {
    const p = ctx.createPattern(speckTile(doc.settings.line), "repeat"), s = W / 1000;
    ctx.save(); ctx.scale(s, s); ctx.fillStyle = p; ctx.fillRect(0, 0, W / s, H / s); ctx.restore();
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, FONT);
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, b, seed, doc) {
  const S = doc.settings, c = colorOf(obj.color, doc) || S.line, wob = (S.jitter || 0) / 10;
  eachLine(ctx, obj, FONT, (line, y, i) => {
    const jx = (rnd(b, seed, i * 3 + 1) - .5) * wob, jy = (rnd(b, seed, i * 3 + 2) - .5) * wob;
    if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1.5, (obj.size || 100) / 50); ctx.strokeText(line, jx, y + jy); }
    else { ctx.fillStyle = c; ctx.fillText(line, jx, y + jy); }
  });
}
