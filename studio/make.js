// Quick-make page: fill a few fields, pick a style and size, download. No canvas skills needed.

import { normalize, locate } from "./doc.js";
import { renderFrame, sizeOf } from "./render.js";
import { canRecord, carouselZip, download, pngBlob, recordVideo, slug } from "./export.js";
import { makeZip } from "./zip.js";
import { RECIPES, SIZES } from "./recipes.js";
import { icon } from "./icons.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
// three colours that say what a style looks like
function swatches(T) {
  const pal = T.palette ? T.palette({ settings: T.defaults }) : [];
  const bg = T.defaults.bg || T.defaults.paper;
  return [bg, ...pal.map(p => p.color)].filter(Boolean).slice(0, 3);
}
const SIZE_PX = { "4:5": "1080×1350", "9:16": "1080×1920", "1:1": "1080×1080" };

export function mountMake(root, recipe, templates) {
  const KEY = `typera:make:${recipe.id}`;
  let saved = {}; try { saved = JSON.parse(store.get(KEY)) || {}; } catch { saved = {}; }
  const fields = Object.fromEntries(recipe.fields.map(f => [f.key, saved.fields?.[f.key] ?? f.value]));
  const st = {
    style: templates.find(t => t.id === saved.style) ? saved.style : recipe.style,
    format: saved.format || "4:5",
    watermark: store.get("typera:watermark") !== "0",
    busy: false, playing: true,
  };
  const T = () => templates.find(t => t.id === st.style);
  let doc = null, alive = true;
  const rec = canRecord();
  const primary = recipe.carousel ? "carousel" : "video";

  const fieldHtml = (f) => {
    const hint = f.hint ? `<small>${esc(f.hint)}</small>` : "";
    if (f.type === "toggle") return `<label class="switch">${esc(f.label)}<input type="checkbox" data-f="${f.key}" ${fields[f.key] ? "checked" : ""}></label>`;
    if (f.type === "textarea") return `<label class="lbl">${esc(f.label)}${hint}<textarea data-f="${f.key}" maxlength="${f.max || 500}" rows="5">${esc(fields[f.key])}</textarea></label>`;
    return `<label class="lbl">${esc(f.label)}${hint}<input type="text" data-f="${f.key}" maxlength="${f.max || 80}" value="${esc(fields[f.key])}"></label>`;
  };
  const btn = (what, label, ic, cls = "") => `<button class="btn ${cls}" data-do="${what}" ${(what === "video" || what === "sizes") && !rec ? "disabled" : ""}>${icon(ic)}${label}</button>`;

  root.innerHTML = `
  <div class="make">
    <header class="make-top">
      <a class="logo logo--small" href="#/">${window.TYPERA_LOGO}<span>typera</span></a>
      <nav class="make-nav" aria-label="Quick makers">${RECIPES.map(r => `<a href="#/make/${r.id}" class="mini ${r.id === recipe.id ? "is-on" : ""}" ${r.id === recipe.id ? 'aria-current="page"' : ""}>${esc(r.title)}</a>`).join("")}</nav>
    </header>
    <div class="make-grid">
      <section class="make-form panel">
        <div class="make-head">
          <h1>${esc(recipe.title)}</h1>
          <p class="hint">${esc(recipe.pitch)}</p>
        </div>
        <div class="make-fields">${recipe.fields.map(fieldHtml).join("")}</div>
        <button class="linkish make-reset" data-reset>Bring back the example text</button>
        <div class="lbl">Style<div class="style-pick">${templates.map(t => `<button data-style="${t.id}" class="${t.id === st.style ? "is-on" : ""}" aria-pressed="${t.id === st.style}">
          <span class="dots">${swatches(t).map(c => `<i style="--c:${esc(c)}"></i>`).join("")}</span>${esc(t.name)}</button>`).join("")}</div></div>
        <div class="lbl">Size<div class="seg">${SIZES.map(([f, l]) => `<button data-size="${f}" class="${f === st.format ? "is-on" : ""}" aria-pressed="${f === st.format}">${l}</button>`).join("")}</div></div>
      </section>

      <section class="make-out">
        <div class="make-preview">
          <canvas class="make-cv" aria-label="Live preview"></canvas>
          <div class="make-ctrl">
            <button class="btn btn--icon" data-pp title="Pause / play">${icon("pause")}</button>
            <div class="make-dots" aria-label="Steps"></div>
            <span class="make-size"></span>
          </div>
          ${recipe.carousel ? `<div class="make-strip" aria-label="Slides"></div>` : ""}
        </div>
        <div class="make-actions panel">
          <div class="make-btns">
            ${primary === "carousel" ? btn("carousel", "Carousel slides", "download", "btn--hot") : btn("video", "Download video", "play", "btn--hot")}
            ${primary === "carousel" ? btn("video", "Reel video", "play") : ""}
            ${btn("sizes", "All 3 sizes", "download")}
            ${primary === "carousel" ? "" : btn("png", "Poster PNG", "download")}
            <button class="btn btn--ghost" data-do="studio" title="Open it in the full editor">Fine-tune in the studio →</button>
          </div>
          <label class="switch make-wm">“made with typera” tag<input type="checkbox" data-wm ${st.watermark ? "checked" : ""}></label>
          <div class="make-status" role="status" aria-live="polite"><span></span><div class="meter" hidden><i></i></div></div>
          ${rec ? "" : `<p class="hint">This browser can't record video. Chrome, Edge or Safari can. Pictures work everywhere.</p>`}
        </div>
      </section>
    </div>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const page = $(".make"); // listen on our own element so nothing outlives this page
  const cv = $(".make-cv"), ctx = cv.getContext("2d");

  function save() { store.set(KEY, JSON.stringify({ fields, style: st.style, format: st.format })); }

  // ---------- build + preview ----------
  let frame = 0, last = 0, hold = null; // hold = step index when paused on a slide
  async function rebuild() {
    const t = T();
    await document.fonts?.load(`80px "${t.newText().font}"`).catch(() => {});
    if (!alive) return;
    doc = normalize(recipe.build(fields, t, st.format), t);
    const { W, H } = sizeOf(doc);
    const k = Math.min(1, 900 / Math.max(W, H));
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    $(".make-size").textContent = SIZE_PX[st.format] || "";
    frame = 0; if (hold != null) hold = Math.min(hold, doc.steps.length - 1);
    renderDots(); renderStrip(); paint();
  }
  function current() { return hold != null ? { step: hold, frame: 999 } : locate(doc, frame); }
  function paint() {
    if (!doc) return;
    const { step, frame: f } = current();
    renderFrame(ctx, cv.width, cv.height, T(), doc, { step, frame: f, boil: frame, watermark: st.watermark });
    $(".make-dots").querySelectorAll("button").forEach((b, i) => b.classList.toggle("is-on", i === step));
    $(".make-strip")?.querySelectorAll("button").forEach((b, i) => b.classList.toggle("is-on", i === step));
  }
  function renderDots() {
    const n = doc.steps.length;
    $(".make-dots").innerHTML = n > 24 ? "" : doc.steps.map((_, i) => `<button data-go="${i}" aria-label="Show step ${i + 1}"></button>`).join("");
  }
  function renderStrip() {
    const strip = $(".make-strip"); if (!strip) return;
    const { W, H } = sizeOf(doc), th = 70, tw = Math.round(th * W / H), t = T();
    strip.innerHTML = doc.steps.map((_, i) => `<button data-go="${i}" aria-label="Show slide ${i + 1}"><canvas width="${tw * 2}" height="${th * 2}" style="width:${tw}px;height:${th}px"></canvas><span>${i + 1}</span></button>`).join("");
    strip.querySelectorAll("canvas").forEach((c, i) => renderFrame(c.getContext("2d"), c.width, c.height, t, doc, { step: i, boil: 1 }));
  }
  function setPlaying(on) {
    st.playing = on; if (on) hold = null;
    $("[data-pp]").innerHTML = icon(on ? "pause" : "play");
  }

  let timer = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { save(); rebuild(); }, 160); };

  page.addEventListener("input", (e) => {
    const k = e.target.dataset.f; if (!k) return;
    fields[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    schedule();
  });
  page.addEventListener("change", (e) => {
    if (e.target.matches("[data-wm]")) { st.watermark = e.target.checked; store.set("typera:watermark", st.watermark ? "1" : "0"); paint(); }
  });
  page.addEventListener("click", async (e) => {
    const s = e.target.closest("[data-style]"), z = e.target.closest("[data-size]"), d = e.target.closest("[data-do]"), g = e.target.closest("[data-go]");
    if (s) { st.style = s.dataset.style; root.querySelectorAll("[data-style]").forEach(b => { b.classList.toggle("is-on", b === s); b.setAttribute("aria-pressed", b === s); }); save(); rebuild(); }
    if (z) { st.format = z.dataset.size; root.querySelectorAll("[data-size]").forEach(b => { b.classList.toggle("is-on", b === z); b.setAttribute("aria-pressed", b === z); }); save(); rebuild(); }
    if (g) { setPlaying(false); hold = +g.dataset.go; paint(); }
    if (e.target.closest("[data-pp]")) setPlaying(!st.playing);
    if (e.target.closest("[data-reset]")) {
      recipe.fields.forEach(f => {
        fields[f.key] = f.value;
        const el = root.querySelector(`[data-f="${f.key}"]`); if (!el) return;
        if (el.type === "checkbox") el.checked = !!f.value; else el.value = f.value;
      });
      save(); rebuild();
    }
    if (d && !st.busy) await act(d.dataset.do);
  });

  // ---------- downloads ----------
  const status = (msg, p) => {
    if (!alive) return;
    $(".make-status span").textContent = msg || "";
    const m = $(".make-status .meter"); m.hidden = p == null; m.querySelector("i").style.width = ((p || 0) * 100).toFixed(1) + "%";
  };
  async function act(what) {
    const t = T(), name = slug(doc.name), wm = st.watermark;
    if (what === "studio") { store.set(`typera:${t.id}:doc`, JSON.stringify(doc)); location.hash = `#/t/${t.id}`; return; }
    st.busy = true; root.querySelectorAll("[data-do]").forEach(b => b.disabled = true);
    try {
      if (what === "png") { download(await pngBlob(t, doc, recipe.posterStep(doc), { watermark: wm }), `${name}.png`); status("Poster saved."); }
      if (what === "carousel") {
        status("Drawing slides…", 0);
        download(await carouselZip(t, doc, { watermark: wm, onProgress: p => status("Drawing slides…", p) }), `${name}-slides.zip`);
        status(`${doc.steps.length} slides saved. Post them in order as one carousel.`);
      }
      if (what === "video") {
        const secs = Math.ceil(doc.steps.reduce((n, s) => n + s.hold, 0) * recipe.videoLoops / (doc.settings.fps || 12));
        const msg = `Recording… about ${secs} s, it plays in real time.`;
        status(msg, 0);
        const { blob, ext } = await recordVideo(t, doc, recipe.videoLoops, { watermark: wm, onProgress: p => status(msg, p) });
        download(blob, `${name}-${st.format.replace(":", "x")}.${ext}`); status(`Video saved (${ext.toUpperCase()}).`);
      }
      if (what === "sizes") {
        const files = [];
        for (const [i, [f, label]] of SIZES.entries()) {
          const d = normalize(recipe.build(fields, t, f), t);
          const { blob, ext } = await recordVideo(t, d, recipe.videoLoops, { watermark: wm, onProgress: p => status(`Recording ${label} (${i + 1} of 3)…`, (i + p) / 3) });
          files.push({ name: `${name}-${f.replace(":", "x")}.${ext}`, data: blob });
        }
        download(await makeZip(files), `${name}-all-sizes.zip`); status("Feed, Story and Square saved in one .zip.");
      }
    } catch (err) { status("That didn't work: " + (err.message || err)); }
    finally {
      st.busy = false;
      root.querySelectorAll("[data-do]").forEach(b => b.disabled = (b.dataset.do === "video" || b.dataset.do === "sizes") && !rec);
    }
  }

  // ---------- preview loop ----------
  function loop(t) {
    if (!alive) return;
    if (doc) {
      const fps = doc.settings.fps || 12;
      if (t - last >= 1000 / fps) { last = t; if (st.playing) frame++; paint(); }
    }
    requestAnimationFrame(loop);
  }
  rebuild().then(() => requestAnimationFrame(loop));
  return () => { alive = false; };
}
