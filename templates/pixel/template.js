// Pixel Arcade: an 8-bit game screen. Everything is drawn as chunky sprites (flat colour,
// thick dark outline), then the whole frame is crushed down to big square pixels with CRT scanlines.
// A HUD counts the score up step by step, stars twinkle, and motion jumps at a choppy 8 fps.

import { hash, rnd, seedOf, tracePath, mix } from "../_shared/sketch.js";
import { PARTS, part, shapesFor, boundsFor } from "../_shared/parts.js";
import { eachLine, textBounds } from "../_shared/text.js";
import { BEAN_STARTERS } from "../_shared/bean-starters.js";
import photo from "./photo.js";

const ASSETS = {
  ...PARTS,
  coin: part("Coin", "Arcade", [{ type: "ellipse", cx: 0, cy: 0, rx: 34, ry: 44 }, { type: "rrect", x: -6, y: -24, w: 12, h: 48, r: 0 }]),
  block: part("? Block", "Arcade", [{ type: "rrect", x: -60, y: -60, w: 120, h: 120, r: 0 }, { type: "poly", closed: false, width: 14, pts: [[-22, -22], [-22, -36], [22, -36], [22, -6], [0, -6], [0, 12]] }, { type: "dot", x: 0, y: 34, r: 8 }]),
  ghost: part("Ghost", "Arcade", [{ type: "poly", closed: true, pts: [[-60, 70], [-60, -20], [-40, -60], [40, -60], [60, -20], [60, 70], [40, 50], [20, 70], [0, 50], [-20, 70], [-40, 50]] }, { type: "dot", x: -22, y: -10, r: 12 }, { type: "dot", x: 22, y: -10, r: 12 }]),
  heart8: part("Pixel heart", "Arcade", [{ type: "poly", closed: true, pts: [[-60, -40], [-40, -60], [-20, -60], [0, -40], [20, -60], [40, -60], [60, -40], [60, 0], [0, 60], [-60, 0]] }]),
};

const FONT = "Press Start 2P";
const KEYS = ["white", "yellow", "red", "cyan"];
const colorOf = (c, doc) => (KEYS.includes(c) ? doc.settings[c] : null) || (/^#/.test(c || "") ? c : null);
const auto = (obj, doc) => doc.settings[["yellow", "red", "cyan", "white"][seedOf(obj.id) % 4]];

let small = null;

// ---------- starters ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const level = {
  id: "level-1", name: "Level 1", kind: "animation", format: "4:5",
  settings: {},
  objects: [
    { id: "title", type: "text", name: "LEVEL 1", text: "WORLD 1-1", font: FONT, size: 56, weight: 400, color: "white", align: "center" },
    { id: "block", type: "shape", asset: "block", name: "? Block", color: "yellow" },
    { id: "coin", type: "shape", asset: "coin", name: "Coin", color: "yellow" },
    { id: "ghost", type: "shape", asset: "ghost", name: "Ghost", color: "red" },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "white" },
    { id: "pts", type: "text", name: "+100", text: "+100", font: FONT, size: 48, weight: 400, color: "cyan", align: "center" },
  ],
  steps: (() => {
    const bean = [[180, 975, 0, 0], [290, 840, -8, 1], [410, 730, -10, 2], [520, 700, 0, 2], [620, 790, 8, 2], [700, 975, 0, 3], [700, 975, 0, 3]];
    return bean.map(([x, y, r, v], i) => ({ hold: i === 6 ? 10 : 2, states: {
      title: S(500, 250), block: S(520, 570, 0, 1), coin: S(520, 460, 0, 1, { on: i < 3 }),
      ghost: S(i % 2 ? 860 : 890, 1035, 0, .9), bean: S(x, y, r, 1.15, { v }),
      pts: S(520, 450 - Math.max(0, i - 3) * 30, 0, 1, { on: i >= 3 }),
    } }));
  })(),
};
const start = {
  id: "press-start", name: "Poster: press start", kind: "poster", format: "4:5",
  settings: { floor: false },
  objects: [
    { id: "t", type: "text", name: "PRESS START", text: "PRESS\nSTART", font: FONT, size: 120, weight: 400, color: "yellow", align: "center", lineHeight: 1.25 },
    { id: "bean", type: "shape", asset: "bean", name: "Bean", color: "white" },
    { id: "h1", type: "shape", asset: "heart8", name: "Heart", color: "red" },
    { id: "g", type: "shape", asset: "ghost", name: "Ghost", color: "cyan" },
    { id: "c", type: "text", name: "credit", text: "1 CREDIT", font: FONT, size: 48, weight: 400, color: "white", align: "center" },
  ],
  steps: [{ hold: 12, states: {
    t: S(500, 420), bean: S(500, 860, 0, 1.8, { v: 2 }), h1: S(270, 780, -10, .9), g: S(740, 800, 0, 1.1), c: S(500, 1130),
  } }],
};

export default {
  id: "pixel",
  name: "Pixel Arcade",
  blurb: "An 8-bit game screen: chunky outlined sprites, big square pixels, CRT scanlines and a score that ticks up.",
  kinds: ["animation", "poster"],
  photo,                           // how an uploaded photo is converted into this style (./photo.js)

  defaults: {
    fps: 8, motion: "snap", tween: 2, arrowGrow: 2,
    bg: "#14112b", white: "#f4f4f4", yellow: "#ffd23f", red: "#ff4d6d", cyan: "#3ee6d6", ground: "#2f9e44",
    pixel: 6, scanlines: true, hud: true, stars: true, floor: true,
  },
  settings: [
    { key: "bg", label: "Screen", type: "color" },
    { key: "white", label: "Colour 1", type: "color" },
    { key: "yellow", label: "Colour 2", type: "color" },
    { key: "red", label: "Colour 3", type: "color" },
    { key: "cyan", label: "Colour 4", type: "color" },
    { key: "pixel", label: "Pixel size", type: "range", min: 2, max: 24, step: 1 },
    { key: "scanlines", label: "Scanlines", type: "toggle" },
    { key: "hud", label: "Score bar", type: "toggle" },
    { key: "stars", label: "Starfield", type: "toggle" },
    { key: "floor", label: "Ground", type: "toggle" },
    { key: "ground", label: "Ground colour", type: "color", when: s => s.floor },
  ],
  palette: (doc) => KEYS.map((k, i) => ({ id: k, label: ["White", "Yellow", "Red", "Cyan"][i], color: doc.settings[k] })),
  shapeColors: true,
  customColor: true,

  assets: ASSETS,
  starters: [level, start, ...BEAN_STARTERS, { id: "blank", name: "Empty level", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 4, states: {} }] }],
  fonts: ["Press Start 2P", "Rubik Mono One", "Space Mono", "Archivo Black"],

  variantsOf(obj) { return obj.type === "shape" ? ((obj.asset ? ASSETS[obj.asset]?.variants : obj.variants) || []) : []; },
  newText() { return { type: "text", name: "Text", text: "GAME OVER", font: FONT, size: 70, weight: 400, color: "white", align: "center", style: "fill" }; },
  newArrow() { return { type: "arrow", name: "Arrow", color: "yellow" }; },

  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W) { return new DOMMatrix().scale(W / 1000); },
  drawBackground() {},

  drawPage(ctx, doc, b, ph, info = {}) {
    const S = doc.settings;
    ctx.fillStyle = S.bg; ctx.fillRect(0, 0, 1000, ph);
    if (S.stars) {
      for (let i = 0; i < 70; i++) {
        const tw = rnd(Math.floor(b / 2), i, 4);
        if (tw < .2) continue;
        ctx.fillStyle = tw > .9 ? S.yellow : S.white; ctx.globalAlpha = tw > .6 ? 1 : .5;
        const z = hash(i * 13) > .85 ? 10 : 6;
        ctx.fillRect(Math.floor(hash(i * 3) * 1000), Math.floor(hash(i * 7) * (ph - 200)), z, z);
      }
      ctx.globalAlpha = 1;
    }
    if (S.floor) {
      const top = ph - 140;
      ctx.fillStyle = S.ground; ctx.fillRect(0, top, 1000, 24);
      ctx.fillStyle = mix(S.ground, "#5a3410", .75); ctx.fillRect(0, top + 24, 1000, 116);
      ctx.fillStyle = mix(S.ground, "#000000", .55);
      for (let y = top + 24, r = 0; y < ph; y += 36, r++) for (let x = (r % 2) * -30; x < 1000; x += 60) ctx.fillRect(x, y, 6, 36), ctx.fillRect(x, y, 60, 6);
    }
  },

  drawObject(ctx, obj, st, b, doc) {
    const S = doc.settings, k = st.s || 1;
    if (obj.type === "text") return drawText(ctx, obj, doc);
    const shapes = shapesFor(obj, st.v, ASSETS); if (!shapes) return;
    const c = colorOf(obj.color, doc) || auto(obj, doc), outline = mix(S.bg, "#000000", .5);
    const thick = Math.max(S.pixel * 1.3, 8) / k;
    ctx.lineCap = "square"; ctx.lineJoin = "miter";
    // outline pass first so the fills sit on a dark rim
    shapes.forEach((sh) => {
      const kind = tracePath(ctx, sh, 0, 0, 0);
      if (kind === "closed" && sh.fill !== false && obj.fill !== false) { ctx.strokeStyle = outline; ctx.lineWidth = thick * 2; ctx.stroke(); }
    });
    shapes.forEach((sh, i) => {
      const kind = tracePath(ctx, sh, 0, 0, 0);
      if (kind === "dot") { ctx.fillStyle = outline; ctx.beginPath(); ctx.rect(sh.x - Math.max(sh.r, S.pixel * .8 / k), sh.y - Math.max(sh.r, S.pixel * .8 / k), Math.max(sh.r, S.pixel * .8 / k) * 2, Math.max(sh.r, S.pixel * .8 / k) * 2); ctx.fill(); return; }
      if (kind === "closed" && sh.fill !== false && obj.fill !== false) {
        ctx.fillStyle = i && sh.type !== "blob" ? mix(c, "#ffffff", .35) : c; ctx.fill();
        // a highlight along the top-left, the classic sprite shine
        ctx.save(); ctx.clip(); ctx.translate(-S.pixel * 1.2 / k, -S.pixel * 1.2 / k);
        tracePath(ctx, sh, 0, 0, 0); ctx.strokeStyle = mix(c, "#ffffff", .55); ctx.lineWidth = S.pixel * 1.2 / k; ctx.stroke(); ctx.restore();
        return;
      }
      ctx.strokeStyle = kind === "closed" ? c : outline; ctx.lineWidth = Math.max(thick, (sh.width || 4) / k); ctx.stroke();
    });
  },

  drawArrow(ctx, obj, st, b, doc, progress) {
    const S = doc.settings, c = colorOf(obj.color, doc) || S.yellow, w = Math.max(S.pixel * 1.4, obj.weight || 10);
    const ex = st.x + (st.x2 - st.x) * progress, ey = st.y + (st.y2 - st.y) * progress;
    const ang = Math.atan2(st.y2 - st.y, st.x2 - st.x), L = w * 3;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = w; ctx.lineCap = "butt";
    ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(ex - Math.cos(ang) * L * .6, ey - Math.sin(ang) * L * .6); ctx.stroke();
    if (progress >= .99 || (b % 2)) {
      ctx.beginPath(); ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(ang - .6) * L, ey - Math.sin(ang - .6) * L);
      ctx.lineTo(ex - Math.cos(ang + .6) * L, ey - Math.sin(ang + .6) * L);
      ctx.closePath(); ctx.fill();
    }
  },

  // crush the finished frame into big pixels, then lay scanlines over it
  drawOverlay(ctx, W, H, doc, b, info = {}) {
    const S = doc.settings, px = Math.max(1, S.pixel * W / 1000);
    const w = Math.max(1, Math.round(W / px)), h = Math.max(1, Math.round(H / px));
    small ||= document.createElement("canvas");
    if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
    const g = small.getContext("2d"); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, w, h); g.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, w, h);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H); ctx.drawImage(small, 0, 0, w, h, 0, 0, W, H);
    if (S.scanlines) {
      ctx.fillStyle = "rgba(0,0,0,.28)";
      const step = W / w;
      for (let y = 0; y < H; y += step) ctx.fillRect(0, Math.round(y + step * .66), W, Math.max(1, Math.round(step * .34)));
    }
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .4, W / 2, H / 2, Math.max(W, H) * .78);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // the score bar sits on top, drawn on the pixel grid so it stays readable
    if (S.hud) drawHud(ctx, W, doc, info, px);
  },

  objectBounds(ctx, obj, st) {
    if (obj.type === "text") return textBounds(ctx, obj, FONT);
    return boundsFor(obj, st.v, ASSETS);
  },
};

function drawText(ctx, obj, doc) {
  const S = doc.settings, c = colorOf(obj.color, doc) || S.white, sh = mix(S.bg, "#000000", .5), d = Math.max(6, (obj.size || 60) / 12);
  eachLine(ctx, obj, FONT, (line, y) => {
    if (obj.style === "outline") { ctx.strokeStyle = c; ctx.lineWidth = Math.max(4, (obj.size || 100) / 18); ctx.strokeText(line, 0, y); return; }
    ctx.fillStyle = sh; ctx.fillText(line, d, y + d);
    ctx.fillStyle = c; ctx.fillText(line, 0, y);
  });
}

function drawHud(ctx, W, doc, info, px) {
  const S = doc.settings, u = W / 1000, fs = Math.max(8, Math.round(px / 2) * 8), snap = v => Math.round(v / px) * px;
  ctx.save(); ctx.font = `${fs}px "${FONT}", monospace`; ctx.textBaseline = "top";
  const score = String(((info.step || 0) + 1) * 1250 % 1000000).padStart(6, "0");
  const row1 = snap(46 * u), row2 = snap(46 * u + fs * 1.5);
  ctx.textAlign = "left"; ctx.fillStyle = S.white; ctx.fillText("1UP", snap(50 * u), row1); ctx.fillStyle = S.yellow; ctx.fillText(score, snap(50 * u), row2);
  ctx.textAlign = "center"; ctx.fillStyle = S.white; ctx.fillText("HI-SCORE", snap(500 * u), row1); ctx.fillStyle = S.cyan; ctx.fillText("999990", snap(500 * u), row2);
  // lives, as tiny pixel hearts
  const q = Math.max(1, Math.round(px / 2)), heart = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  ctx.fillStyle = S.red;
  for (let n = 0; n < 3; n++) heart.forEach((r, y) => [...r].forEach((c, x) => { if (c === "1") ctx.fillRect(snap(W - 50 * u) - (3 - n) * 9 * q + x * q, row1 + y * q, q, q); }));
  ctx.restore();
}
