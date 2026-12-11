// Photos: upload, keep, convert into the current style, draw.
//
// A photo lives in the document twice:
//   doc.photos = { [photoId]: "data:image/jpeg;base64,..." }    the picture itself, stored once
//   doc.objects: { type: "photo", photo: photoId, w, h, ... }   a placement you can move, scale, rotate
// w and h are its size in page units at scale 1 (the page is 1000 wide).
//
// Conversion is deterministic: each template has a photo.js with a render() that turns the pixels
// into that style. Results are cached per photo + style + knobs + frame, so playback only draws images.
// The work runs off the drawing path (the last good picture stays up meanwhile), and exports call
// preparePhotos() first so every frame is ready before anything is rendered.

import { canvasImage, luma, nearest, rgb, det, BAYER4 } from "../templates/_shared/photo-kit.js";

const MAX_SIDE = 1600;    // stored photo size (long side), JPEG
const WORK_SIDE = 1200;   // conversion resolution (long side)
const WORK_MIN = 1000;
const CACHE_MAX = 18;

const images = new Map();   // photoId -> { img, ready, src }
const sources = new Map();  // photoId -> working pixels { w, h, data }
const results = new Map();  // key -> canvas (insertion order = LRU)
const memos = new Map();    // key without frame -> memo object shared by a style's frames
const lastGood = new Map(); // object id -> canvas shown while a new conversion is cooking
const jobs = new Map();     // object id -> { base, timer }
let listener = null;

export function onPhotoReady(fn) { listener = fn; }
const ping = () => listener?.();

// ---------- import ----------
function fnv(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 7) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

async function decode(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode(); return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

// file -> { id, src, w, h } (pixel size of the stored JPEG)
export async function importPhoto(file) {
  if (!file || !/^image\//.test(file.type || "")) throw new Error("That isn't an image.");
  const bmp = await decode(file);
  const iw = bmp.width, ih = bmp.height, k = Math.min(1, MAX_SIDE / Math.max(iw, ih));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // transparent PNGs land on white
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const src = c.toDataURL("image/jpeg", .86);
  const id = "ph" + fnv(src) + src.length.toString(36);
  return { id, src, w: c.width, h: c.height };
}

// size in page units so the photo covers (or fits inside) the page
export function photoFit(pw, ph, pageH, mode = "cover") {
  const k = (mode === "cover" ? Math.max : Math.min)(1000 / pw, pageH / ph);
  return { w: pw * k, h: ph * k };
}

// only the photos that objects still use (for autosave, project files, style switching)
export function packPhotos(doc) {
  const used = new Set(doc.objects.filter(o => o.type === "photo").map(o => o.photo));
  const photos = {};
  for (const id of used) if (doc.photos?.[id]) photos[id] = doc.photos[id];
  return photos;
}
export const hasPhotos = (doc) => doc.objects.some(o => o.type === "photo");

// ---------- loading ----------
function imageFor(doc, id) {
  const src = doc.photos?.[id]; if (!src) return null;
  let rec = images.get(id);
  if (!rec || rec.src !== src) {
    const img = new Image();
    rec = { img, ready: false, src };
    img.onload = () => { rec.ready = true; ping(); };
    img.src = src;
    images.set(id, rec);
  }
  return rec;
}
const waitFor = (rec) => rec.ready ? Promise.resolve() : rec.img.decode().then(() => { rec.ready = true; }).catch(() => {});

function workingPixels(id, rec) {
  let s = sources.get(id); if (s) return s;
  // big photos come down to WORK_SIDE; small ones go up to WORK_MIN so lines and dots have room
  const iw = rec.img.naturalWidth, ih = rec.img.naturalHeight, long = Math.max(iw, ih);
  const k = Math.min(WORK_SIDE / long, Math.max(1, WORK_MIN / long));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(rec.img, 0, 0, c.width, c.height);
  s = { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  sources.set(id, s);
  return s;
}

// ---------- conversion ----------
// a style without its own photo.js still gets something: its palette, posterised and dithered
const GENERIC = {
  name: "Palette print",
  about: "The photo squeezed into this style's colours.",
  render(img, P, S, frame, memo, T, doc) {
    const pal = (T.palette ? T.palette(doc) : []).map(c => c.color).filter(c => /^#[0-9a-f]{6}$/i.test(c)).map(rgb);
    if (pal.length < 2) pal.push([20, 20, 20], [245, 245, 240]);
    const { w, h } = img, L = luma(img, P), d = det(P), out = canvasImage(w, h), o = out.data, src = img.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const j = i * 4, raw = (src[j] + src[j + 1] + src[j + 2]) / 3 || 1, s = L[i] * 255 / raw;
      const t = (BAYER4[(y & 3) * 4 + (x & 3)] - .5) * 60 * (1.1 - d);
      const c = pal[nearest([src[j] * s + t, src[j + 1] * s + t, src[j + 2] * s + t], pal)];
      o[j] = c[0]; o[j + 1] = c[1]; o[j + 2] = c[2]; o[j + 3] = 255;
    }
    return out;
  },
};
export const photoStyleOf = (T) => T.photo || GENERIC;

export const paramsOf = (obj) => ({ detail: obj.detail ?? 50, contrast: obj.contrast ?? 0, bright: obj.bright ?? 0, see: obj.see !== false });
const framesOf = (F, S) => Math.max(1, (typeof F.frames === "function" ? F.frames(S) : F.frames) || 1);

function baseKey(T, doc, obj) {
  const F = photoStyleOf(T), S = doc.settings;
  const set = (F.uses || Object.keys(S)).map(k => S[k]);
  return `${obj.photo}|${T.id}|${Math.round(obj.w)}|${JSON.stringify(paramsOf(obj))}|${JSON.stringify(set)}`;
}

function remember(key, canvas) {
  results.delete(key); results.set(key, canvas);
  while (results.size > CACHE_MAX) {
    const old = results.keys().next().value; results.delete(old);
    memos.delete(old.slice(0, old.lastIndexOf("#")));
  }
}

function convert(T, doc, obj, rec, base, frame) {
  const F = photoStyleOf(T), px = workingPixels(obj.photo, rec);
  const img = { ...px, u: px.w / Math.max(1, obj.w) };
  let memo = memos.get(base); if (!memo) { memo = {}; memos.set(base, memo); }
  const out = F.render(img, paramsOf(obj), doc.settings, frame, memo, T, doc);
  const c = document.createElement("canvas"); c.width = out.w; c.height = out.h;
  c.getContext("2d").putImageData(new ImageData(out.data, out.w, out.h), 0, 0);
  remember(`${base}#${frame}`, c);
  return c;
}

// work out every frame of one placement now (exports), or soon (editing)
function convertAll(T, doc, obj, rec, base) {
  const F = photoStyleOf(T), n = framesOf(F, doc.settings);
  for (let f = 0; f < n; f++) if (!results.has(`${base}#${f}`)) convert(T, doc, obj, rec, base, f);
}
function schedule(T, doc, obj, rec, base) {
  // one pending job per placement: dragging a slider replaces the job instead of queueing dozens
  const j = jobs.get(obj.id);
  if (j?.base === base) return;
  if (j) clearTimeout(j.t);
  // copy what we need: the doc can change under us while we wait
  const o = { ...obj }, d = { settings: { ...doc.settings }, photos: doc.photos, objects: doc.objects };
  jobs.set(obj.id, { base, t: setTimeout(() => {
    jobs.delete(obj.id);
    try { convertAll(T, d, o, rec, base); } catch (e) { console.error("photo conversion failed", e); }
    ping();
  }, 90) });
}

// ---------- drawing ----------
export const photoBounds = (obj) => ({ x: -(obj.w || 1000) / 2, y: -(obj.h || 1000) / 2, w: obj.w || 1000, h: obj.h || 1000 });

// draws the placement centred on the origin (the caller has already moved/rotated/scaled)
export function drawPhoto(ctx, T, doc, obj, boil = 0) {
  const rec = imageFor(doc, obj.photo), b = photoBounds(obj);
  if (!rec || !rec.ready) {
    ctx.fillStyle = "rgba(120,120,120,.25)"; ctx.fillRect(b.x, b.y, b.w, b.h);
    return;
  }
  ctx.save();
  ctx.globalAlpha *= 1 - (obj.fade || 0) / 100;
  if (obj.raw) { ctx.drawImage(rec.img, b.x, b.y, b.w, b.h); ctx.restore(); return; }

  const F = photoStyleOf(T), base = baseKey(T, doc, obj), n = framesOf(F, doc.settings);
  const frame = n > 1 ? Math.floor(boil / 2) % n : 0;  // boiling styles cycle their frames
  let c = results.get(`${base}#${frame}`);
  if (c) { lastGood.set(obj.id, c); results.delete(`${base}#${frame}`); results.set(`${base}#${frame}`, c); }
  else { schedule(T, doc, obj, rec, base); c = lastGood.get(obj.id); }

  if (!c) { ctx.globalAlpha *= .5; ctx.drawImage(rec.img, b.x, b.y, b.w, b.h); ctx.restore(); return; }
  const P = paramsOf(obj);
  ctx.globalCompositeOperation = (F.blend && F.blend(P, doc.settings)) || "source-over";
  ctx.globalAlpha *= F.alpha ? F.alpha(boil, doc.settings) : 1;
  if (F.crisp) ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, b.x, b.y, b.w, b.h);
  ctx.restore();
}

// make sure every photo in the doc is loaded and converted (call before exporting)
export async function preparePhotos(T, doc) {
  for (const obj of doc.objects) {
    if (obj.type !== "photo") continue;
    const rec = imageFor(doc, obj.photo); if (!rec) continue;
    await waitFor(rec);
    if (!obj.raw) convertAll(T, doc, obj, rec, baseKey(T, doc, obj));
  }
}

// make sure a placement's conversion is cached (used by tests and the home page)
export function photoReady(T, doc, obj) {
  const rec = images.get(obj.photo);
  return !!rec?.ready && results.has(`${baseKey(T, doc, obj)}#0`);
}
