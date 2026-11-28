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

export function mountMake(root, recipe, templates) {
  const KEY = `typera:make:${recipe.id}`;
  let saved = {}; try { saved = JSON.parse(store.get(KEY)) || {}; } catch { saved = {}; }
  const fields = Object.fromEntries(recipe.fields.map(f => [f.key, saved.fields?.[f.key] ?? f.value]));
  const st = {
    style: templates.find(t => t.id === saved.style) ? saved.style : recipe.style,
    format: saved.format || "4:5",
    watermark: store.get("typera:watermark") !== "0",
    busy: false,
  };
  const T = () => templates.find(t => t.id === st.style);
  let doc = null, alive = true;

  root.innerHTML = `
  <div class="make">
    <header class="make-top">
      <a class="logo logo--small" href="#/">${window.TYPERA_LOGO}<span>typera</span></a>
      <nav class="make-nav" aria-label="Quick makers">${RECIPES.map(r => `<a href="#/make/${r.id}" class="mini ${r.id === recipe.id ? "is-on" : ""}">${esc(r.title)}</a>`).join("")}</nav>
    </header>
    <div class="make-grid">
      <section class="make-form panel">
        <h1>${esc(recipe.title)}</h1>
        <p class="hint">${esc(recipe.pitch)}</p>
        <div class="make-fields">
          ${recipe.fields.map(f => f.type === "toggle"
            ? `<label class="switch">${esc(f.label)}<input type="checkbox" data-f="${f.key}" ${fields[f.key] ? "checked" : ""}></label>`
            : f.type === "textarea"
              ? `<label class="lbl">${esc(f.label)}<textarea data-f="${f.key}" maxlength="${f.max || 500}" rows="5">${esc(fields[f.key])}</textarea></label>`
              : `<label class="lbl">${esc(f.label)}<input type="text" data-f="${f.key}" maxlength="${f.max || 80}" value="${esc(fields[f.key])}"></label>`).join("")}
        </div>
        <div class="lbl">Style<div class="style-pick">${templates.map(t => `<button data-style="${t.id}" class="${t.id === st.style ? "is-on" : ""}">${esc(t.name)}</button>`).join("")}</div></div>
        <div class="lbl">Size<div class="seg">${SIZES.map(([f, l]) => `<button data-size="${f}" class="${f === st.format ? "is-on" : ""}">${l}</button>`).join("")}</div></div>
      </section>

      <section class="make-out">
        <div class="make-preview"><canvas class="make-cv" aria-label="Live preview"></canvas></div>
        <div class="make-actions panel">
          <label class="switch">“made with typera” tag<input type="checkbox" data-wm ${st.watermark ? "checked" : ""}></label>
          <div class="make-btns">
            <button class="btn btn--hot" data-do="video" ${canRecord() ? "" : "disabled"}>${icon("play")}Video</button>
            <button class="btn" data-do="sizes" ${canRecord() ? "" : "disabled"} title="Feed, Story and Square in one .zip">${icon("download")}All 3 sizes</button>
            ${recipe.carousel ? `<button class="btn btn--sun" data-do="carousel">${icon("download")}Carousel slides</button>` : `<button class="btn" data-do="png">${icon("download")}Poster PNG</button>`}
            <button class="btn btn--ghost" data-do="studio" title="Open it in the full editor">Fine-tune in the studio →</button>
          </div>
          <div class="make-status" role="status"><span></span><div class="meter" hidden><i></i></div></div>
          ${canRecord() ? "" : `<p class="hint">This browser can't record video. Try Chrome, Edge or Safari for video; pictures work everywhere.</p>`}
        </div>
      </section>
    </div>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const page = $(".make"); // listen on our own element so nothing outlives this page
  const cv = $(".make-cv"), ctx = cv.getContext("2d");

  function save() { store.set(KEY, JSON.stringify({ fields, style: st.style, format: st.format })); }

  async function rebuild() {
    const t = T();
    await document.fonts?.load(`80px "${t.newText().font}"`).catch(() => {});
    doc = normalize(recipe.build(fields, t, st.format), t);
    const { W, H } = sizeOf(doc);
    const k = Math.min(1, 900 / Math.max(W, H)) ;
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    frame = 0;
  }
  let timer = 0;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => { save(); rebuild(); }, 160); };

  page.addEventListener("input", (e) => {
    const k = e.target.dataset.f; if (!k) return;
    fields[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    schedule();
  });
  page.addEventListener("change", (e) => {
    if (e.target.matches("[data-wm]")) { st.watermark = e.target.checked; store.set("typera:watermark", st.watermark ? "1" : "0"); }
  });
  page.addEventListener("click", async (e) => {
    const s = e.target.closest("[data-style]"), z = e.target.closest("[data-size]"), d = e.target.closest("[data-do]");
    if (s) { st.style = s.dataset.style; root.querySelectorAll("[data-style]").forEach(b => b.classList.toggle("is-on", b === s)); save(); rebuild(); }
    if (z) { st.format = z.dataset.size; root.querySelectorAll("[data-size]").forEach(b => b.classList.toggle("is-on", b === z)); save(); rebuild(); }
    if (d && !st.busy) await act(d.dataset.do, d);
  });

  // ---------- downloads ----------
  const status = (msg, p) => {
    if (!alive) return;
    $(".make-status span").textContent = msg || "";
    const m = $(".make-status .meter"); m.hidden = p == null; m.querySelector("i").style.width = ((p || 0) * 100).toFixed(1) + "%";
  };
  async function act(what, btn) {
    const t = T(), name = slug(doc.name), wm = st.watermark;
    st.busy = true; root.querySelectorAll("[data-do]").forEach(b => b.disabled = true);
    try {
      if (what === "studio") {
        store.set(`typera:${t.id}:doc`, JSON.stringify(doc));
        location.hash = `#/t/${t.id}`; return;
      }
      if (what === "png") { download(await pngBlob(t, doc, recipe.posterStep(doc), { watermark: wm }), `${name}.png`); status("Poster saved."); }
      if (what === "carousel") {
        status("Drawing slides…", 0);
        download(await carouselZip(t, doc, { watermark: wm, onProgress: p => status("Drawing slides…", p) }), `${name}-slides.zip`);
        status(`${doc.steps.length} slides saved. Post them in order as a carousel.`);
      }
      if (what === "video") {
        status("Recording… (it plays in real time)", 0);
        const { blob, ext } = await recordVideo(t, doc, recipe.videoLoops, { watermark: wm, onProgress: p => status("Recording… (it plays in real time)", p) });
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
    } catch (err) { status("Something went wrong: " + (err.message || err)); }
    finally { st.busy = false; root.querySelectorAll("[data-do]").forEach(b => b.disabled = false); if (!canRecord()) root.querySelectorAll('[data-do="video"],[data-do="sizes"]').forEach(b => b.disabled = true); }
  }

  // ---------- preview loop ----------
  let frame = 0, last = 0;
  function loop(t) {
    if (!alive) return;
    if (doc) {
      const fps = doc.settings.fps || 12;
      if (t - last >= 1000 / fps) {
        last = t; frame++;
        const { step, frame: f } = locate(doc, frame);
        renderFrame(ctx, cv.width, cv.height, T(), doc, { step, frame: f, boil: frame, watermark: st.watermark });
      }
    }
    requestAnimationFrame(loop);
  }
  rebuild().then(() => requestAnimationFrame(loop));
  return () => { alive = false; };
}
