// PNG, video and project-file export.

import { locate, totalFrames } from "./doc.js";
import { renderFrame, sizeOf } from "./render.js";

const slug = (s) => (s || "typera").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "typera";

export function download(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function exportPNG(T, doc, step) {
  const { W, H } = sizeOf(doc);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  renderFrame(c.getContext("2d"), W, H, T, doc, { step, boil: 3 });
  return new Promise(res => c.toBlob(b => { download(b, `${slug(doc.name)}-step${step + 1}.png`); res(); }, "image/png"));
}

export function canRecord() {
  return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
}

// records `loops` passes in real time; onProgress(0..1)
export async function exportVideo(T, doc, loops, onProgress) {
  const { W, H } = sizeOf(doc);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  c.style.cssText = "position:fixed;left:-99999px;top:0";
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const type = types.find(t => MediaRecorder.isTypeSupported(t)) || "";
  const stream = c.captureStream(0);
  const track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const fps = doc.settings.fps || 12, frames = totalFrames(doc) * loops;
  rec.start();
  for (let i = 0; i < frames; i++) {
    const { step, frame } = locate(doc, i);
    renderFrame(ctx, W, H, T, doc, { step, frame, boil: i });
    track.requestFrame?.();
    onProgress?.(i / frames);
    await new Promise(r => setTimeout(r, 1000 / fps));
  }
  rec.stop(); await done;
  c.remove();
  const ext = type.includes("mp4") ? "mp4" : "webm";
  download(new Blob(chunks, { type: type || "video/webm" }), `${slug(doc.name)}.${ext}`);
  return ext;
}

export function exportProject(doc) {
  download(new Blob([JSON.stringify(doc, null, 1)], { type: "application/json" }), `${slug(doc.name)}.typera.json`);
}

export function readProject(file) {
  return file.text().then(t => JSON.parse(t));
}
