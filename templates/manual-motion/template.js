// Instruction Manual — a template for Typera.
// Look: a page from an assembly manual, filmed off a screen. Lines boil, parts snap between
// poses, red dashed arrows draw themselves in.
//
// A template is a plain object; see templates/README.md for the full contract.

import { drawArrow, drawShapes, hash, mix, rnd, seedOf, shapesBounds } from "./engine.js";
import { ASSETS, assetBounds, drawAsset } from "./assets.js";
import { STARTERS } from "./starters.js";

const look = (doc) => ({ ink: doc.settings.ink, fill: mix(doc.settings.paper, "#ffffff", .25), wob: doc.settings.wobble / 10 });
const colorOf = (c, doc) => c === "accent" ? doc.settings.accent : c === "ink" || !c ? doc.settings.ink : c;

export default {
  id: "manual-motion",
  name: "Instruction Manual",
  blurb: "Assembly-manual pages with boiling lines, snapping parts and red dashed arrows. Loops or posters.",
  kinds: ["animation", "poster"],

  defaults: {
    fps: 12, arrowGrow: 3, wobble: 14,
    paper: "#ecebe6", ink: "#34353b", accent: "#e2606c",
    frame: true, section: "3.3", pageNo: "6",
    screenLook: true, grain: true,
  },

  // drives the "Page" panel in the studio
  settings: [
    { key: "paper", label: "Paper", type: "color" },
    { key: "ink", label: "Ink", type: "color" },
    { key: "accent", label: "Arrow red", type: "color" },
    { key: "wobble", label: "Wobble", type: "range", min: 0, max: 40, step: 1, hint: "How shaky the lines are" },
    { key: "arrowGrow", label: "Arrow draw-in", type: "range", min: 1, max: 12, step: 1, unit: "frames" },
    { key: "frame", label: "Manual page frame", type: "toggle" },
    { key: "section", label: "Section no.", type: "text", when: s => s.frame },
    { key: "pageNo", label: "Page no.", type: "text", when: s => s.frame },
    { key: "screenLook", label: "Filmed-off-a-screen look", type: "toggle", hint: "Tilted page, vignette" },
    { key: "grain", label: "Grain", type: "toggle" },
  ],

  assets: ASSETS,
  starters: STARTERS,
  variantsOf(obj) {
    if (obj.type !== "shape") return [];
    if (obj.asset) return ASSETS[obj.asset]?.variants || [];
    return obj.variants || [];
  },

  // ----- geometry -----
  // the page is 1000 units wide; height follows the canvas
  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },

  // page units -> canvas pixels
  pageMatrix(W, H, doc) {
    const { h: ph } = this.pageSize(W, H);
    if (!doc.settings.screenLook) return new DOMMatrix().scale(W / 1000);
    const m = .07 * Math.min(W, H), s = Math.min((W - 2 * m) / 1000, (H - 2 * m) / ph);
    return new DOMMatrix()
      .translate(W / 2, H / 2)
      .multiply(new DOMMatrix([1, -0.04, 0.03, 1, 0, 0]))
      .rotate(-0.7)
      .scale(s)
      .translate(-500, -ph / 2);
  },

  // ----- drawing -----
  drawBackground(ctx, W, H, doc) {
    if (!doc.settings.screenLook) return;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#bfc4c0"); g.addColorStop(1, "#a3aaa6");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },

  drawPage(ctx, doc, b, ph) {
    const S = doc.settings;
    if (S.screenLook) { ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; }
    const g = ctx.createLinearGradient(0, 0, 1000, ph);
    g.addColorStop(0, mix(S.paper, "#ffffff", .25));
    g.addColorStop(.6, S.paper);
    g.addColorStop(1, mix(S.paper, "#808080", S.screenLook ? .14 : .04));
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, ph);
    ctx.shadowColor = "transparent";
    if (!S.frame) return;
    const j = k => (rnd(b, 777, k) - .5) * S.wobble / 18;
    const ink = mix(S.ink, S.paper, .15);
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 3; ctx.lineCap = "butt";
    const top = 90, bot = ph - 90;
    ctx.beginPath();
    ctx.moveTo(90, top + j(1)); ctx.lineTo(910, top - 2 + j(2)); ctx.moveTo(90, top - 10); ctx.lineTo(90, top + 10); ctx.moveTo(910, top - 12); ctx.lineTo(910, top + 8);
    ctx.moveTo(90, bot + j(3)); ctx.lineTo(910, bot + 2 + j(4)); ctx.moveTo(90, bot - 10); ctx.lineTo(90, bot + 10); ctx.moveTo(910, bot - 8); ctx.lineTo(910, bot + 12);
    ctx.stroke();
    ctx.font = "16px 'Space Mono', ui-monospace, monospace";
    ctx.textAlign = "left"; ctx.fillText(S.section || "", 96, top - 18);
    ctx.textAlign = "right"; ctx.fillText(S.pageNo || "", 904, top - 18);
    ctx.textAlign = "left";
  },

  // called with the context already moved/rotated/scaled to the object's state
  drawObject(ctx, obj, st, b, doc) {
    const L = look(doc), seed = seedOf(obj.id);
    if (obj.type === "text") return drawText(ctx, obj, b, seed, L, doc);
    if (obj.asset) return drawAsset(ctx, obj, st.v, b, seed, L);
    const vs = obj.variants || [];
    const v = vs[Math.min(st.v || 0, vs.length - 1)];
    if (v) drawShapes(ctx, v.shapes, b, seed, L, obj.fill === false);
  },

  // arrows live in page space: st = {x,y,x2,y2}
  drawArrow(ctx, obj, st, b, doc, progress) {
    drawArrow(ctx, st, b, seedOf(obj.id), progress, look(doc), colorOf(obj.color || "accent", doc), obj.weight || 7);
  },

  drawOverlay(ctx, W, H, doc, b) {
    const S = doc.settings;
    if (S.screenLook) {
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(20,30,28,.28)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    }
    if (S.grain) {
      const n = Math.round(W * H / 1100);
      ctx.globalAlpha = S.screenLook ? .05 : .035;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = hash(b * 5000 + i) > .5 ? "#fff" : "#000";
        ctx.fillRect(hash(b * 9000 + i * 3) * W, hash(b * 7000 + i * 7) * H, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  },

  // bounding box in the object's local space (for selecting and handles)
  objectBounds(ctx, obj, st, doc) {
    if (obj.type === "text") return textBounds(ctx, obj);
    if (obj.asset) return assetBounds(obj, st.v);
    const vs = obj.variants || [];
    const v = vs[Math.min(st.v || 0, vs.length - 1)];
    return v ? shapesBounds(v.shapes) : { x: -40, y: -40, w: 80, h: 80 };
  },

  // what "Add text" creates
  newText() {
    return { type: "text", name: "Text", text: "Hello", font: "Shantell Sans", size: 120, weight: 800, color: "ink", align: "center", style: "fill", spacing: 0 };
  },
  newArrow() { return { type: "arrow", name: "Arrow", color: "accent", weight: 7 }; },

  fonts: ["Shantell Sans", "Archivo Black", "Instrument Serif", "Bagel Fat One", "Rubik Mono One", "DM Serif Display", "Caveat Brush", "Space Mono"],
};

// ---------- helpers ----------

function fontOf(obj) { return `${obj.weight || 400} ${obj.size || 100}px "${obj.font || "Shantell Sans"}"`; }

function textLines(obj) { return String(obj.text ?? "").split("\n"); }

function textBounds(ctx, obj) {
  ctx.save(); ctx.font = fontOf(obj);
  if ("letterSpacing" in ctx) ctx.letterSpacing = (obj.spacing || 0) + "px";
  const lines = textLines(obj), lh = (obj.size || 100) * (obj.lineHeight || .95);
  const w = Math.max(10, ...lines.map(l => ctx.measureText(l).width));
  ctx.restore();
  const h = lh * lines.length;
  const x = obj.align === "left" ? 0 : obj.align === "right" ? -w : -w / 2;
  return { x: x - 6, y: -h / 2 - 6, w: w + 12, h: h + 12 };
}

// text boils too: each frame nudges every line a hair and tilts it a touch
function drawText(ctx, obj, b, seed, L, doc) {
  const lines = textLines(obj), size = obj.size || 100, lh = size * (obj.lineHeight || .95);
  ctx.font = fontOf(obj);
  if ("letterSpacing" in ctx) ctx.letterSpacing = (obj.spacing || 0) + "px";
  ctx.textAlign = obj.align || "center"; ctx.textBaseline = "middle";
  const col = colorOf(obj.color, doc);
  lines.forEach((line, i) => {
    const y = (i - (lines.length - 1) / 2) * lh;
    const A = L.wob * (.6 + size / 300);
    ctx.save();
    ctx.translate((rnd(b, seed, i * 3 + 1) - .5) * A, y + (rnd(b, seed, i * 3 + 2) - .5) * A);
    ctx.rotate((rnd(b, seed, i * 3 + 3) - .5) * L.wob * .0016);
    if (obj.style === "outline") {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.5, size / 32); ctx.lineJoin = "round";
      ctx.strokeText(line, 0, 0);
    } else {
      ctx.fillStyle = col; ctx.fillText(line, 0, 0);
    }
    ctx.restore();
  });
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}

