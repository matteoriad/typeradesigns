// Neon Sign: glass tubes bent into shapes and words, glowing on a dark brick wall at night.
// Every shape is an outline tube with a hot white core; tubes cast a faint shadow on the wall,
// and now and then one buzzes and flickers. Signs switch on and off between steps.

import { hash, rnd, seedOf, tracePath, mix } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const ASSETS = {
  ...PARTS,
  moon: part("Moon", "Night", [{ type: "blob", pts: [[0, -80], [50, -60], [75, 0], [50, 60], [0, 80], [30, 40], [40, 0], [30, -40]] }]),
  martini: part("Glass", "Night", [{ type: "poly", closed: true, pts: [[-70, -60], [70, -60], [0, 20]] }, { type: "line", pts: [[0, 20], [0, 90]] }, { type: "line", pts: [[-40, 90], [40, 90]] }, { type: "dot", x: 20, y: -40, r: 9 }]),
  cassette: part("Cassette", "Night", [{ type: "rrect", x: -100, y: -62, w: 200, h: 124, r: 14 }, { type: "ellipse", cx: -45, cy: -8, rx: 20, ry: 20 }, { type: "ellipse", cx: 45, cy: -8, rx: 20, ry: 20 }, { type: "poly", closed: true, pts: [[-60, 62], [-45, 30], [45, 30], [60, 62]] }]),
};

const FONT = "Yellowtail";
const colorOf = (c, doc) => {
  const S = doc.settings;
  return { pink: S.pink, cyan: S.cyan, yellow: S.yellow, white: "#fff6ea" }[c] || (/^#/.test(c || "") ? c : null);
};
const AUTO = ["pink", "cyan", "yellow"];
const auto = (obj, doc) => colorOf(AUTO[seedOf(obj.id) % 3], doc);

// how lit a tube is this frame (1 = steady); a buzzing tube dips for a frame or two
function lit(S, b, seed) {
  if (!S.flicker) return 1;
  const r = rnd(Math.floor(b / 2), seed, 9);
  return r < .05 ? .25 : r < .09 ? .7 : 1;
}
const scaleOf = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b); };

// stroke the current path as a glowing tube
function tube(ctx, color, w, glow, power, wall) {
  const px = scaleOf(ctx);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // shadow on the wall, a little below
  ctx.save(); ctx.globalAlpha *= .5; ctx.strokeStyle = mix(wall, "#000000", .6); ctx.lineWidth = w * 1.1;
  ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 6 * px; ctx.shadowOffsetY = 10 * px * (w / 8); ctx.stroke(); ctx.restore();
  // unlit glass, always visible
  ctx.strokeStyle = mix(color, wall, .7); ctx.lineWidth = w; ctx.stroke();
  // the glow
  ctx.globalAlpha *= power;
  ctx.shadowColor = color; ctx.shadowBlur = glow * px * power;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); ctx.stroke();
  ctx.shadowBlur = glow * px * .35;
  ctx.strokeStyle = mix(color, "#ffffff", .75); ctx.lineWidth = w * .38; ctx.stroke();
  ctx.restore();
}

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const off = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: false, ...extra });
const sign = {
  id: "bean-bar", name: "Bean bar sign", kind: "animation", format: "4:5",
  settings: { motion: "snap" },
  objects: [
    { id: "moon", type: "shape", asset: "moon", name: "Moon", color: "yellow" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "pink" },
    { id: "glass", type: "shape", asset: "martini", name: "Glass", color: "cyan" },
    { id: "name", type: "text", name: "Bean Bar", text: "Bean Bar", font: FONT, size: 210, weight: 400, color: "pink", align: "center" },
    { id: "open", type: "text", name: "OPEN LATE", text: "OPEN LATE", font: "Schibsted Grotesk", size: 70, weight: 700, color: "cyan", align: "center", style: "outline", spacing: 10 },
  ],
  steps: (() => {
    const pos = { moon: [790, 230, -10, .9], bean: [360, 800, -5, 1.8], glass: [650, 820, 8, 1.4], name: [500, 470, -6, 1], open: [500, 1080, 0, 1] };
    const seq = [["moon"], ["moon", "name"], ["moon", "name", "bean"], ["moon", "name", "bean", "glass"], ["moon", "name", "bean", "glass", "open"], [], ["moon", "name", "bean", "glass", "open"]];
    return seq.map((on, i) => {
      const states = {};
      for (const [k, p] of Object.entries(pos)) states[k] = (on.includes(k) ? S : off)(...p, { v: k === "bean" && i >= 4 ? 2 : 0 });
      return { hold: [6, 5, 5, 5, 14, 2, 18][i], states };
    });
  })(),
};
const vibes = {
  id: "good-vibes", name: "Poster: good vibes only", kind: "poster", format: "4:5",
  settings: {},
  objects: [
    { id: "heart", type: "shape", asset: "heart", name: "Heart", color: "pink" },
    { id: "t1", type: "text", name: "good vibes", text: "good vibes", font: FONT, size: 190, weight: 400, color: "yellow", align: "center" },
    { id: "t2", type: "text", name: "ONLY", text: "ONLY", font: "Schibsted Grotesk", size: 130, weight: 700, color: "cyan", align: "center", style: "outline", spacing: 24 },
    { id: "s1", type: "shape", asset: "sparkle", name: "Sparkle", color: "white" },
    { id: "s2", type: "shape", asset: "sparkle", name: "Sparkle 2", color: "white" },
  ],
  steps: [{ hold: 12, states: {
    heart: S(500, 560, 0, 5.2), t1: S(500, 520, -7), t2: S(500, 760), s1: S(180, 260, 0, 1), s2: S(840, 1000, 20, .8),
  } }],
};

export default {
  id: "neon",
  name: "Neon Sign",
  blurb: "Glowing glass tubes on a dark brick wall: hot white cores, soft halos, and the odd buzzing flicker.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 24, motion: "smooth", tween: 6, arrowGrow: 6,
    wall: "#17121f", pink: "#ff3ea5", cyan: "#38e8ff", yellow: "#ffd84d",
    glow: 26, flicker: true, bricks: true,
  },
  settings: [
    { key: "wall", label: "Wall", type: "color" },
    { key: "pink", label: "Tube 1", type: "color" },
    { key: "cyan", label: "Tube 2", type: "color" },
    { key: "yellow", label: "Tube 3", type: "color" },
    { key: "glow", label: "Glow", type: "range", min: 0, max: 60, step: 1 },
    { key: "flicker", label: "Flicker", type: "toggle" },
    { key: "bricks", label: "Brick wall", type: "toggle" },
  ],
  palette: (doc) => [
    { id: "pink", label: "Pink", color: doc.settings.pink },
    { id: "cyan", label: "Cyan", color: doc.settings.cyan },
    { id: "yellow", label: "Yellow", color: doc.settings.yellow },
    { id: "white", label: "Warm white", color: "#fff6ea" },
  ],
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [sign, vibes, ...BEAN_STARTERS, { id: "blank", name: "Blank wall", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 12, states: {} }] }],
  fonts: ["Yellowtail", "Schibsted Grotesk", "Rubik Mono One", "Shantell Sans", "Instrument Serif"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "open", font: FONT, size: 180, weight: 400, color: "pink", align: "center", style: "fill" }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "cyan" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph) {
    const S = doc.settings;
    ctx.fillStyle = S.wall; ctx.fillRect(0, 0, 1000, ph);
    if (S.bricks) {
      const bw = 120, bh = 50;
      for (let row = 0, y = 0; y < ph; row++, y += bh) {
        for (let x = (row % 2) * -bw / 2, i = 0; x < 1000; x += bw, i++) {
          ctx.fillStyle = mix(S.wall, "#ffffff", .02 + hash(row * 97 + i * 13) * .035);
          ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
        }
      }
    }
    // light spilling onto the wall from the signs
    const g = ctx.createRadialGradient(500, ph * .5, 50, 500, ph * .5, ph * .7);
    g.addColorStop(0, mix(S.pink, S.wall, .82)); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = .55; ctx.fillStyle = g; ctx.fillRect(0, 0, 1000, ph); ctx.globalAlpha = 1;
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, seed = seedOf(obj.id), power = lit(S, b, seed);
    if (obj.type === "text") return drawText(ctx, obj, st, doc, power);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || auto(obj, doc), k = st.s || 1;
    shapes.forEach((sh, i) => {
      const kind = tracePath(ctx, sh, 0, seed * 37 + i, 0);
      if (kind === "dot") {
        ctx.save(); ctx.globalAlpha *= power; ctx.shadowColor = c; ctx.shadowBlur = S.glow * scaleOf(ctx);
        ctx.fillStyle = mix(c, "#ffffff", .6); ctx.fill(); ctx.restore(); return;
      }
      tube(ctx, c, Math.max(5, (sh.width || 4) * 1.6) / k, S.glow, power, S.wall);
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings, c = colorOf(obj.color, doc) || S.cyan, w = obj.weight || 8, power = lit(S, b, seedOf(obj.id));
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(ex, ey);
    if (progress >= .99) {
      const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), L = w * 4;
      ctx.moveTo(st.x2 - Math.cos(ang - .55) * L, st.y2 - Math.sin(ang - .55) * L);
      ctx.lineTo(st.x2, st.y2);
      ctx.lineTo(st.x2 - Math.cos(ang + .55) * L, st.y2 - Math.sin(ang + .55) * L);
    }
    tube(ctx, c, w, S.glow, power, S.wall);
  },

  drawOverlay(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, FONT);
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, st, doc, power) {
  const S = doc.settings, c = colorOf(obj.color, doc) || S.pink, px = scaleOf(ctx);
  eachLine(ctx, obj, FONT, (line, y) => {
    ctx.save(); ctx.lineJoin = "round";
    const draw = () => obj.style === "outline" ? ctx.strokeText(line, 0, y) : ctx.fillText(line, 0, y);
    ctx.lineWidth = Math.max(3, (obj.size || 100) / 26);
    // wall shadow, unlit glass, glow, core
    ctx.save(); ctx.globalAlpha *= .45; ctx.fillStyle = ctx.strokeStyle = "#000"; ctx.shadowColor = "rgba(0,0,0,.9)"; ctx.shadowBlur = 6 * px; ctx.shadowOffsetY = 10 * px; draw(); ctx.restore();
    ctx.fillStyle = ctx.strokeStyle = mix(c, S.wall, .7); draw();
    ctx.globalAlpha *= power; ctx.shadowColor = c; ctx.shadowBlur = S.glow * px * power;
    ctx.fillStyle = ctx.strokeStyle = c; draw(); draw();
    ctx.shadowBlur = S.glow * px * .3; ctx.fillStyle = ctx.strokeStyle = mix(c, "#ffffff", .7);
    if (obj.style === "outline") { ctx.lineWidth *= .38; ctx.strokeText(line, 0, y); }
    else { ctx.lineWidth = Math.max(1.5, (obj.size || 100) / 70); ctx.globalAlpha *= .9; ctx.strokeText(line, 0, y); }
    ctx.restore();
  });
}
