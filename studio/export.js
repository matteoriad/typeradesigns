// PNG, carousel, video and project-file export.
// Every export can carry a small "made with typera" tag (opts.watermark).

import { locate, totalFrames } from "./doc.js";
import { renderFrame, sizeOf } from "./render.js";
import { makeZip } from "./zip.js";
import { packPhotos, preparePhotos } from "./photo.js";

export const slug = (s) => (s || "typera").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "typera";

export function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

const canvasFor = (doc) => { const { W, H } = sizeOf(doc); const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
const toBlob = (c) => new Promise(res => c.toBlob(res, "image/png"));

export async function pngBlob(T, doc, step, { watermark = false } = {}) {
  await preparePhotos(T, doc);
  const c = canvasFor(doc);
  renderFrame(c.getContext("2d"), c.width, c.height, T, doc, { step, boil: 3, watermark });
  return toBlob(c);
}

export async function exportPNG(T, doc, step, opts) {
  download(await pngBlob(T, doc, step, opts), `${slug(doc.name)}-step${step + 1}.png`);
}

// every step as its own slide: ready to post as an Instagram/LinkedIn carousel
export async function carouselZip(T, doc, opts = {}) {
  const files = [];
  for (let i = 0; i < doc.steps.length; i++) {
    files.push({ name: `${slug(doc.name)}-${String(i + 1).padStart(2, "0")}.png`, data: await pngBlob(T, doc, i, opts) });
    opts.onProgress?.((i + 1) / doc.steps.length);
  }
  return makeZip(files);
}
export async function exportCarousel(T, doc, opts) {
  download(await carouselZip(T, doc, opts), `${slug(doc.name)}-slides.zip`);
}

export function canRecord() {
  return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
}

// records `loops` passes in real time and returns { blob, ext }
export async function recordVideo(T, doc, loops = 1, { watermark = false, onProgress } = {}) {
  await preparePhotos(T, doc);
  const c = canvasFor(doc); const { width: W, height: H } = c;
  c.style.cssText = "position:fixed;left:-99999px;top:0";
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const type = types.find(t => MediaRecorder.isTypeSupported(t)) || "";
  const stream = c.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const fps = doc.settings.fps || 12, frames = totalFrames(doc) * loops;
  rec.start();
  for (let i = 0; i < frames; i++) {
    const { step, frame } = locate(doc, i);
    renderFrame(ctx, W, H, T, doc, { step, frame, boil: i, watermark });
    track.requestFrame?.();
    onProgress?.(i / frames);
    await new Promise(r => setTimeout(r, 1000 / fps));
  }
  rec.stop(); await done; c.remove();
  return { blob: new Blob(chunks, { type: type || "video/webm" }), ext: type.includes("mp4") ? "mp4" : "webm" };
}

export async function exportVideo(T, doc, loops, onProgress, opts = {}) {
  const { blob, ext } = await recordVideo(T, doc, loops, { ...opts, onProgress });
  download(blob, `${slug(doc.name)}.${ext}`);
  return ext;
}

export function exportProject(doc) {
  // photos travel inside the project file, but only the ones still on the page
  doc = { ...doc, photos: packPhotos(doc) };
  download(new Blob([JSON.stringify(doc, null, 1)], { type: "application/json" }), `${slug(doc.name)}.typera.json`);
}

export function readProject(file) {
  return file.text().then(t => JSON.parse(t));
}
