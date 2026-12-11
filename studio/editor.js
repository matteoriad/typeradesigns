// The studio: one editor shared by every template.
// Templates decide how things look; the studio handles picking, moving, steps, undo and export.

import { FORMATS, changeFormat, clone, locate, normalize, pageHeight, totalFrames, uid } from "./doc.js";
import { renderFrame, sizeOf } from "./render.js";
import { canRecord, exportCarousel, exportPNG, exportProject, exportVideo, readProject } from "./export.js";
import { icon } from "./icons.js";
import { drawPhoto, hasPhotos, importPhoto, onPhotoReady, packPhotos, photoBounds, photoFit, photoStyleOf } from "./photo.js";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; /* private mode, or full (big photos) */ } },
};

export function mountEditor(root, T, { starter, templates = [] } = {}) {
  const KEY = `typera:${T.id}:doc`;
  const fromStarter = (id) => normalize(T.starters.find(s => s.id === id) || T.starters[0], T);
  let doc = null;
  if (!starter) { try { doc = JSON.parse(store.get(KEY)); } catch { doc = null; } }
  doc = doc ? normalize(doc, T) : fromStarter(starter || T.starters[0].id);
  // every photo seen in this session. Undo snapshots leave the (big) pictures out and borrow them back from here.
  const bank = {};
  const adopt = (d) => { Object.assign(bank, d.photos || {}); d.photos = bank; return d; };
  const freeze = () => { const { photos, ...rest } = doc; return JSON.stringify(rest); };
  const thaw = (str) => adopt(JSON.parse(str));
  adopt(doc);
  let warnedFull = false;
  function persist() {
    const ok = store.set(KEY, JSON.stringify({ ...doc, photos: packPhotos(doc) }));
    if (!ok && hasPhotos(doc) && !warnedFull) { warnedFull = true; setTimeout(() => toast("That photo is too big to autosave here. Export a project file to keep it."), 400); }
  }

  const S = { cur: 0, sel: null, hover: null, playing: false, playFrame: 0, playStep: -1, boil: 0, onion: true, drag: null, M: null };
  const undoStack = [], redoStack = [];
  let lastTag = "", lastTime = 0, alive = true;

  // ---------- layout ----------
  root.innerHTML = `
  <div class="studio">
    <header class="bar">
      <a class="logo logo--small" href="#/" title="Back to all templates">${window.TYPERA_LOGO}<span>typera</span></a>
      <label class="bar-style" title="Switch style. Same piece, new look.">
        <span class="sr">Style</span>
        <select data-style>${(templates.length ? templates : [T]).map(t => `<option value="${esc(t.id)}" ${t.id === T.id ? "selected" : ""}>${esc(t.name)}</option>`).join("")}</select>
      </label>
      <input class="field bar-name" data-k="d.name" aria-label="Name of this piece" />
      <div class="bar-actions">
        <button class="btn btn--icon" data-act="help" title="How this works">?</button>
        <button class="btn" data-act="new">New</button>
        <button class="btn btn--icon" data-act="undo" title="Undo (Ctrl/⌘ Z)">${icon("undo")}</button>
        <button class="btn btn--icon" data-act="redo" title="Redo (Ctrl/⌘ ⇧ Z)">${icon("redo")}</button>
        <button class="btn btn--sun" data-act="play">${icon("play")}<span>Play</span></button>
        <button class="btn btn--hot" data-act="export">${icon("download")}<span>Export</span></button>
      </div>
    </header>

    <aside class="side side--left panel">
      <div class="tabs" role="tablist">
        <button class="tab is-on" data-tab="add" role="tab">Add stuff</button>
        <button class="tab" data-tab="layers" role="tab">Layers</button>
      </div>
      <div class="tabpane" data-pane="add">
        <div class="quick">
          <button class="tile tile--text" draggable="true" data-add="text" title="Add text">${icon("text")}<span>Text</span></button>
          <button class="tile tile--arrow" draggable="true" data-add="arrow" title="Add an arrow">${icon("arrow")}<span>Arrow</span></button>
          <label class="tile tile--photo" title="Upload a photo. It becomes the background, redrawn in this style. You can also drop or paste one onto the page.">${icon("photo")}<span>Photo</span><input type="file" accept="image/*" hidden data-photo-file></label>
        </div>
        <div class="lib"></div>
      </div>
      <div class="tabpane" data-pane="layers" hidden><ul class="layers"></ul></div>
    </aside>

    <main class="stage">
      <div class="stage-box"><canvas class="cv" tabindex="0" aria-label="Canvas. Click things to select them, drag to move."></canvas></div>
      <div class="stage-empty" hidden>
        <b>A blank page. Lovely.</b>
        <span>Add <button class="linkish" data-add="text">some text</button> or <button class="linkish" data-add="bean">the bean</button>, drag any part from the left, or drop a photo here.</span>
      </div>
      <div class="coach panel" hidden role="note">
        <b>How this works</b>
        <ol>
          <li><b>Drag</b> things on the page. Yellow dot resizes, green dot rotates.</li>
          <li><b>Add a step</b> below: it copies the one you're on.</li>
          <li><b>Move things</b> into their next pose. The ghost shows the last one.</li>
          <li><b>Play.</b> Done? Export.</li>
        </ol>
        <button class="btn btn--mint" data-act="coach-ok">Got it</button>
      </div>
    </main>

    <aside class="side side--right panel"><div class="insp"></div></aside>

    <footer class="timeline panel">
      <div class="tl-bar">
        <button class="btn btn--sun" data-act="play">${icon("play")}<span>Play</span></button>
        <label class="switch tl-onion" title="Show the previous step as a ghost">Ghost of last step <input type="checkbox" data-act="onion" checked></label>
        <span class="tl-info"></span>
      </div>
      <div class="tl-steps"></div>
    </footer>
  </div>

  <dialog class="dlg-new"></dialog>
  <dialog class="dlg-export"></dialog>`;

  const $ = (s) => root.querySelector(s);
  const studioEl = $(".studio"); // listen on our own element so nothing outlives this editor
  const cv = $(".cv"), ctx = cv.getContext("2d");
  const lib = $(".lib"), insp = $(".insp"), layers = $(".layers"), steps = $(".tl-steps");

  // ---------- history ----------
  function snapshot(tag) {
    const now = Date.now();
    if (tag && tag === lastTag && now - lastTime < 900) { lastTime = now; return; }
    undoStack.push(freeze()); if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0; lastTag = tag || ""; lastTime = now;
  }
  function undo() { if (!undoStack.length) return; redoStack.push(freeze()); doc = thaw(undoStack.pop()); afterSwap(); }
  function redo() { if (!redoStack.length) return; undoStack.push(freeze()); doc = thaw(redoStack.pop()); afterSwap(); }
  function afterSwap() {
    S.cur = Math.min(S.cur, doc.steps.length - 1);
    if (S.sel && !objById(S.sel)) S.sel = null;
    lastTag = ""; changed({ all: true });
  }

  let thumbTimer = 0;
  function changed({ all = false, inspector = true, layersToo = true, timeline = false } = {}) {
    persist();
    if (all || inspector) renderInspector();
    if (all || layersToo) renderLayers();
    if (all || timeline) renderTimeline();
    updateBar();
    $(".stage-empty").hidden = doc.objects.length > 0;
    clearTimeout(thumbTimer); thumbTimer = setTimeout(renderThumbs, 120);
    draw();
  }

  // ---------- helpers ----------
  const objById = (id) => doc.objects.find(o => o.id === id);
  const stateOf = (id, i = S.cur) => doc.steps[i]?.states[id];
  const ph = () => pageHeight(doc.format);
  const msc = () => S.M ? Math.hypot(S.M.a, S.M.b) : 1;

  function toPage(e) {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
    const p = S.M.inverse().transformPoint(new DOMPoint(x, y));
    return { x: p.x, y: p.y };
  }
  function toLocal(p, s) {
    const a = -(s.r || 0) * Math.PI / 180, dx = p.x - s.x, dy = p.y - s.y, k = s.s || 1;
    return { x: (dx * Math.cos(a) - dy * Math.sin(a)) / k, y: (dx * Math.sin(a) + dy * Math.cos(a)) / k };
  }
  function toPageFromLocal(l, s) {
    const a = (s.r || 0) * Math.PI / 180, k = s.s || 1;
    return { x: s.x + (l.x * Math.cos(a) - l.y * Math.sin(a)) * k, y: s.y + (l.x * Math.sin(a) + l.y * Math.cos(a)) * k };
  }
  const boundsOf = (o, s) => { if (o.type === "photo") return photoBounds(o); ctx.save(); const b = T.objectBounds(ctx, o, s, doc); ctx.restore(); return b; };
  function segDist(p, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L));
    return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy);
  }
  function hitTest(p) {
    const tol = 14 / msc();
    for (let i = doc.objects.length - 1; i >= 0; i--) {
      const o = doc.objects[i], s = stateOf(o.id);
      if (!s || !s.on || (o.type === "photo" && o.locked)) continue;
      if (o.type === "arrow") { if (segDist(p, s, { x: s.x2, y: s.y2 }) < tol + 6) return o.id; continue; }
      const l = toLocal(p, s), b = boundsOf(o, s), pad = tol / (s.s || 1);
      if (l.x >= b.x - pad && l.x <= b.x + b.w + pad && l.y >= b.y - pad && l.y <= b.y + b.h + pad) return o.id;
    }
    return null;
  }
  // the visual centre of an object in page units (its box centre, not its origin)
  function centreOf(o, s) {
    if (o.type === "arrow") return { x: (s.x + s.x2) / 2, y: (s.y + s.y2) / 2 };
    const b = boundsOf(o, s);
    return toPageFromLocal({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, s);
  }
  function centreOn(id, axis) {
    const o = objById(id), s = stateOf(id); if (!o || !s) return;
    snapshot(); const c = centreOf(o, s);
    const dx = axis === "x" ? 500 - c.x : 0, dy = axis === "y" ? ph() / 2 - c.y : 0;
    s.x += dx; s.y += dy; if (s.x2 != null) { s.x2 += dx; s.y2 += dy; }
    changed({ layersToo: false });
  }
  function handlesOf(o, s) {
    if (o.type === "arrow") return { p1: { x: s.x, y: s.y }, p2: { x: s.x2, y: s.y2 } };
    const b = boundsOf(o, s);
    const c = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]].map(([x, y]) => toPageFromLocal({ x, y }, s));
    const top = toPageFromLocal({ x: b.x + b.w / 2, y: b.y }, s), a = (s.r || 0) * Math.PI / 180, off = 46 / msc();
    return { corners: c, scale: c[2], rot: { x: top.x + Math.sin(a) * off, y: top.y - Math.cos(a) * off }, top };
  }

  // ---------- drawing ----------
  function fitCanvas() {
    const { W, H } = sizeOf(doc);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const box = $(".stage-box").getBoundingClientRect();
    const k = Math.min((box.width - 8) / W, (box.height - 8) / H);
    cv.style.width = Math.max(50, W * k) + "px"; cv.style.height = Math.max(50, H * k) + "px";
  }

  function draw() {
    if (!alive) return;
    const { W, H } = sizeOf(doc);
    if (cv.width !== W || cv.height !== H) fitCanvas();
    if (S.playing) {
      const { step, frame } = locate(doc, S.playFrame);
      S.M = renderFrame(ctx, W, H, T, doc, { step, frame, boil: S.boil });
      if (step !== S.playStep) { S.playStep = step; markSteps(); }
      return;
    }
    S.M = renderFrame(ctx, W, H, T, doc, { step: S.cur, boil: S.boil, onion: S.onion });
    drawOverlay();
  }

  function drawOverlay() {
    const k = 1 / msc();
    ctx.save(); ctx.setTransform(S.M);
    const outline = (id, strong) => {
      const o = objById(id), s = stateOf(id);
      if (!o || !s || !s.on) return null;
      const h = handlesOf(o, s);
      ctx.strokeStyle = "#2f45ff"; ctx.lineWidth = (strong ? 2.5 : 1.5) * k;
      ctx.setLineDash(strong ? [] : [6 * k, 5 * k]);
      ctx.beginPath();
      if (o.type === "arrow") { ctx.moveTo(h.p1.x, h.p1.y); ctx.lineTo(h.p2.x, h.p2.y); }
      else { h.corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)); ctx.closePath(); }
      ctx.stroke(); ctx.setLineDash([]);
      return { o, h };
    };
    if (S.guides) {
      ctx.strokeStyle = "#ff3d9a"; ctx.lineWidth = 1.5 * k; ctx.setLineDash([8 * k, 6 * k]);
      ctx.beginPath();
      if (S.guides.x != null) { ctx.moveTo(S.guides.x, 0); ctx.lineTo(S.guides.x, ph()); }
      if (S.guides.y != null) { ctx.moveTo(0, S.guides.y); ctx.lineTo(1000, S.guides.y); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    if (S.hover && S.hover !== S.sel) outline(S.hover, false);
    const r = S.sel && outline(S.sel, true);
    if (r) {
      const dot = (p, fill) => { ctx.beginPath(); ctx.arc(p.x, p.y, 9 * k, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2.5 * k; ctx.strokeStyle = "#1f1d1a"; ctx.stroke(); };
      if (r.o.type === "arrow") { dot(r.h.p1, "#fffdf8"); dot(r.h.p2, "#ffc53d"); }
      else {
        ctx.strokeStyle = "#2f45ff"; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(r.h.top.x, r.h.top.y); ctx.lineTo(r.h.rot.x, r.h.rot.y); ctx.stroke();
        dot(r.h.rot, "#a8e0c2"); dot(r.h.scale, "#ffc53d");
      }
    }
    ctx.restore();
  }

  // ---------- canvas interaction ----------
  cv.addEventListener("pointerdown", (e) => {
    if (S.playing) setPlaying(false);
    cv.focus({ preventScroll: true });
    const p = toPage(e), tol = 16 / msc();
    let drag = null;
    const sel = S.sel && objById(S.sel), ss = sel && stateOf(sel.id);
    if (sel && ss && ss.on) {
      const h = handlesOf(sel, ss), near = q => Math.hypot(p.x - q.x, p.y - q.y) < tol;
      if (sel.type === "arrow") {
        if (near(h.p2)) drag = { mode: "p2" }; else if (near(h.p1)) drag = { mode: "p1" };
      } else if (near(h.scale)) {
        drag = { mode: "scale", d0: Math.hypot(p.x - ss.x, p.y - ss.y) || 1, s0: ss.s || 1 };
      } else if (near(h.rot)) {
        drag = { mode: "rot", a0: Math.atan2(p.y - ss.y, p.x - ss.x), r0: ss.r || 0 };
      }
    }
    if (!drag) {
      const id = hitTest(p);
      if (id !== S.sel) { S.sel = id; renderInspector(); renderLayers(); }
      if (id) drag = { mode: "move", p0: p, st0: clone(stateOf(id)) };
    }
    if (drag) { snapshot(); S.drag = drag; cv.setPointerCapture(e.pointerId); }
    draw();
  });

  cv.addEventListener("pointermove", (e) => {
    if (!S.M) return;
    const p = toPage(e);
    if (!S.drag) {
      const h = hitTest(p);
      if (h !== S.hover) { S.hover = h; draw(); }
      cv.style.cursor = h ? "grab" : "default";
      return;
    }
    const s = stateOf(S.sel), d = S.drag;
    if (!s) return;
    if (d.mode === "move") {
      let dx = p.x - d.p0.x, dy = p.y - d.p0.y;
      S.guides = null;
      if (!e.altKey) {
        // snap the object's visual centre to the page centre lines
        const o = objById(S.sel), c0 = centreOf(o, d.st0);
        const th = 7 * (cv.width / cv.clientWidth) / msc(), cx = 500, cy = ph() / 2;
        const g = {};
        if (Math.abs(c0.x + dx - cx) < th) { dx = cx - c0.x; g.x = cx; }
        if (Math.abs(c0.y + dy - cy) < th) { dy = cy - c0.y; g.y = cy; }
        if (g.x != null || g.y != null) S.guides = g;
      }
      s.x = d.st0.x + dx; s.y = d.st0.y + dy;
      if (d.st0.x2 != null) { s.x2 = d.st0.x2 + dx; s.y2 = d.st0.y2 + dy; }
      cv.style.cursor = "grabbing";
    } else if (d.mode === "p1") { s.x = p.x; s.y = p.y; }
    else if (d.mode === "p2") { s.x2 = p.x; s.y2 = p.y; }
    else if (d.mode === "scale") { s.s = Math.max(.1, Math.min(8, d.s0 * Math.hypot(p.x - s.x, p.y - s.y) / d.d0)); }
    else if (d.mode === "rot") {
      let r = d.r0 + (Math.atan2(p.y - s.y, p.x - s.x) - d.a0) * 180 / Math.PI;
      r = ((r + 540) % 360) - 180;
      if (e.shiftKey) r = Math.round(r / 15) * 15;
      s.r = Math.round(r * 10) / 10;
    }
    draw();
  });

  const endDrag = () => { S.guides = null; if (S.drag) { S.drag = null; changed({ layersToo: false }); } };
  cv.addEventListener("pointerup", endDrag);
  cv.addEventListener("pointercancel", endDrag);
  cv.addEventListener("pointerleave", () => { if (!S.drag && S.hover) { S.hover = null; draw(); } });
  cv.addEventListener("dblclick", () => { const o = S.sel && objById(S.sel); if (o?.type === "text") insp.querySelector('[data-k="o.text"]')?.focus(); });

  $(".stage-empty").addEventListener("click", (e) => { const b = e.target.closest("[data-add]"); if (b) addFromSpec({ add: b.dataset.add }); });

  // drop from the library
  const stageBox = $(".stage-box");
  stageBox.addEventListener("dragover", (e) => { e.preventDefault(); stageBox.classList.add("is-drop"); });
  stageBox.addEventListener("dragleave", () => stageBox.classList.remove("is-drop"));
  stageBox.addEventListener("drop", (e) => {
    e.preventDefault(); stageBox.classList.remove("is-drop");
    const file = [...(e.dataTransfer.files || [])].find(f => /^image\//.test(f.type));
    if (file) return addPhoto(file);
    let spec; try { spec = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
    if (spec?.add) addFromSpec(spec, toPage(e));
  });

  // ---------- objects ----------
  function uniqueName(base) {
    const names = new Set(doc.objects.map(o => o.name));
    if (!names.has(base)) return base;
    let i = 2; while (names.has(`${base} ${i}`)) i++; return `${base} ${i}`;
  }
  function addFromSpec(spec, at) {
    at ||= { x: 500 + (Math.random() - .5) * 120, y: ph() / 2 + (Math.random() - .5) * 120 };
    let proto;
    if (spec.add === "text") proto = T.newText();
    else if (spec.add === "arrow") proto = T.newArrow();
    else {
      const a = T.assets[spec.add]; if (!a) return;
      proto = { type: "shape", asset: spec.add, name: a.name, ...(a.props || {}) };
    }
    snapshot();
    const o = { id: uid(), ...proto, name: uniqueName(proto.name) };
    doc.objects.push(o);
    doc.steps.forEach((st, i) => {
      st.states[o.id] = o.type === "arrow"
        ? { x: at.x - 110, y: at.y, x2: at.x + 110, y2: at.y, on: i === S.cur }
        : { x: at.x, y: at.y, r: 0, s: 1, v: spec.v || 0, on: true };
    });
    S.sel = o.id;
    changed();
    if (o.type === "text") setTimeout(() => { const t = insp.querySelector('[data-k="o.text"]'); t?.focus(); t?.select(); }, 30);
  }
  // ---------- photos ----------
  async function addPhoto(file) {
    let p;
    try { p = await importPhoto(file); } catch (e) { return toast(e.message || "That photo didn't open."); }
    snapshot();
    bank[p.id] = p.src;
    const size = photoFit(p.w, p.h, ph(), "cover");
    const o = { id: uid("p"), type: "photo", name: uniqueName("Photo"), photo: p.id, w: size.w, h: size.h, iw: p.w, ih: p.h, detail: 50, contrast: 0, bright: 0, fade: 0 };
    doc.objects.unshift(o); // at the very back: it's a background
    doc.steps.forEach(st => st.states[o.id] = { x: 500, y: ph() / 2, r: 0, s: 1, v: 0, on: true });
    S.sel = o.id; changed();
    toast(`Photo in, redrawn as “${photoStyleOf(T).name}”. Drag it to move, yellow dot to resize.`);
  }
  async function replacePhoto(o, file) {
    let p;
    try { p = await importPhoto(file); } catch (e) { return toast(e.message || "That photo didn't open."); }
    snapshot();
    bank[p.id] = p.src;
    Object.assign(o, { photo: p.id, iw: p.w, ih: p.h, h: o.w * p.h / p.w });
    changed();
  }
  // resize to cover or fit the page, centred, in the step you're on
  function fitPhoto(o, mode) {
    snapshot();
    const size = photoFit(o.iw || o.w, o.ih || o.h, ph(), mode);
    o.w = size.w; o.h = size.h;
    Object.assign(stateOf(o.id), { x: 500, y: ph() / 2, r: 0, s: 1 });
    changed();
  }
  function photoToBackground(o) {
    snapshot();
    doc.objects = [o, ...doc.objects.filter(x => x !== o)];
    const size = photoFit(o.iw || o.w, o.ih || o.h, ph(), "cover");
    o.w = size.w; o.h = size.h;
    doc.steps.forEach(st => st.states[o.id] = { x: 500, y: ph() / 2, r: 0, s: 1, v: 0, on: true });
    changed();
    toast("Behind everything, filling the page, in every step.");
  }
  function onPaste(e) {
    if (!alive || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector("dialog[open]")) return;
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith("image/"));
    if (item) { e.preventDefault(); addPhoto(item.getAsFile()); }
  }
  window.addEventListener("paste", onPaste);

  function removeObj(id) {
    snapshot(); doc.objects = doc.objects.filter(o => o.id !== id);
    doc.steps.forEach(st => delete st.states[id]);
    if (S.sel === id) S.sel = null; changed();
  }
  function duplicateObj(id) {
    const o = objById(id); if (!o) return;
    snapshot();
    const c = { ...clone(o), id: uid(), name: uniqueName(o.name) };
    doc.objects.splice(doc.objects.indexOf(o) + 1, 0, c);
    doc.steps.forEach(st => {
      const s = clone(st.states[id]); s.x += 30; s.y += 30; if (s.x2 != null) { s.x2 += 30; s.y2 += 30; }
      st.states[c.id] = s;
    });
    S.sel = c.id; changed();
  }
  function restack(id, dir) {
    const i = doc.objects.findIndex(o => o.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= doc.objects.length) return;
    snapshot(); [doc.objects[i], doc.objects[j]] = [doc.objects[j], doc.objects[i]]; changed();
  }
  function sameEverywhere(id) {
    snapshot(); const s = stateOf(id);
    doc.steps.forEach(st => st.states[id] = clone(s)); changed();
    toast("Every step now uses this pose.");
  }
  function toggleShow(id) {
    const s = stateOf(id); if (!s) return;
    snapshot(); s.on = !s.on;
    if (!s.on && S.sel === id) S.sel = null;
    changed();
  }

  // ---------- steps ----------
  function goStep(i) { setPlaying(false); S.cur = Math.max(0, Math.min(doc.steps.length - 1, i)); changed({ timeline: true }); }
  function addStep() {
    snapshot(); doc.steps.splice(S.cur + 1, 0, clone(doc.steps[S.cur])); S.cur++;
    if (doc.kind === "poster" && doc.steps.length > 1) doc.kind = "animation";
    changed({ timeline: true });
    steps.querySelector(".step.is-cur")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }
  function delStep(i) {
    if (doc.steps.length < 2) return toast("A piece needs at least one step.");
    snapshot(); doc.steps.splice(i, 1); S.cur = Math.min(S.cur, doc.steps.length - 1); changed({ timeline: true });
  }
  function moveStep(from, to) {
    if (to < 0 || to >= doc.steps.length || from === to) return;
    snapshot(); const [st] = doc.steps.splice(from, 1); doc.steps.splice(to, 0, st);
    S.cur = to; changed({ timeline: true });
  }

  function setPlaying(on) {
    if (on === S.playing) return;
    S.playing = on;
    if (on) {
      let f = 0; for (let i = 0; i < S.cur; i++) f += doc.steps[i].hold;
      S.playFrame = f; S.playStep = -1; S.hover = null;
    }
    root.querySelectorAll('[data-act="play"]').forEach(b => b.innerHTML = on ? `${icon("pause")}<span>Pause</span>` : `${icon("play")}<span>Play</span>`);
    markSteps(); draw();
  }

  // ---------- library ----------
  function renderLibrary() {
    const groups = {};
    for (const [id, a] of Object.entries(T.assets)) (groups[a.group || "Other"] ||= []).push([id, a]);
    lib.innerHTML = Object.entries(groups).map(([g, items]) => `
      <section class="lib-group"><h4>${esc(g)}</h4><div class="lib-grid">
      ${items.map(([id, a]) => `<button class="tile" draggable="true" data-add="${esc(id)}" title="Add ${esc(a.name)} (or drag it onto the page)"><canvas width="120" height="96" data-prev="${esc(id)}"></canvas><span>${esc(a.name)}</span></button>`).join("")}
      </div></section>`).join("");
    drawLibraryPreviews();
  }
  function drawLibraryPreviews() {
    const mini = { ...doc, settings: { ...doc.settings, wobble: Math.min(doc.settings.wobble, 10) } };
    lib.querySelectorAll("canvas[data-prev]").forEach(c => {
      const g = c.getContext("2d"), id = c.dataset.prev, o = { id, type: "shape", asset: id, ...(T.assets[id].props || {}) };
      const s = { x: 0, y: 0, r: 0, s: 1, v: 0, on: true };
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      const b = T.objectBounds(g, o, s, mini);
      const k = Math.min((c.width - 34) / b.w, (c.height - 34) / b.h, 1);
      g.setTransform(k, 0, 0, k, c.width / 2 - 4 - (b.x + b.w / 2) * k, c.height / 2 - 4 - (b.y + b.h / 2) * k);
      T.drawObject(g, o, s, 0, mini);
    });
  }
  root.querySelector(".side--left").addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]");
    if (tab) {
      root.querySelectorAll(".tab").forEach(t => t.classList.toggle("is-on", t === tab));
      root.querySelectorAll(".tabpane").forEach(p => p.hidden = p.dataset.pane !== tab.dataset.tab);
      return;
    }
    const add = e.target.closest("[data-add]"); if (add) return addFromSpec({ add: add.dataset.add });
    const eye = e.target.closest("[data-eye]"); if (eye) return toggleShow(eye.dataset.eye);
    const row = e.target.closest("[data-layer]"); if (row) { S.sel = row.dataset.layer; changed({ layersToo: true }); }
  });
  root.querySelector(".side--left").addEventListener("change", (e) => {
    if (!e.target.matches("[data-photo-file]")) return;
    const f = e.target.files[0]; e.target.value = "";
    if (f) addPhoto(f);
  });
  root.querySelector(".side--left").addEventListener("dragstart", (e) => {
    const t = e.target.closest("[data-add]"); if (!t) return;
    e.dataTransfer.setData("text/plain", JSON.stringify({ add: t.dataset.add }));
    e.dataTransfer.effectAllowed = "copy";
  });

  // ---------- layers ----------
  function renderLayers() {
    if (!doc.objects.length) { layers.innerHTML = `<li class="empty">Nothing on the page yet. Add something from “Add stuff”.</li>`; return; }
    layers.innerHTML = [...doc.objects].reverse().map(o => {
      const s = stateOf(o.id), on = s?.on;
      const kind = o.type === "text" ? "T" : o.type === "arrow" ? "→" : o.type === "photo" ? (o.locked ? "🔒" : "▣") : "◆";
      return `<li class="layer ${o.id === S.sel ? "is-sel" : ""} ${on ? "" : "is-off"}" data-layer="${esc(o.id)}">
        <button class="eye" data-eye="${esc(o.id)}" title="${on ? "Hide" : "Show"} in this step" aria-label="${on ? "Hide" : "Show"} ${esc(o.name)} in this step">${icon(on ? "eye" : "eyeOff")}</button>
        <span class="layer-kind">${kind}</span><span class="layer-name">${esc(o.name)}</span></li>`;
    }).join("");
  }

  // ---------- inspector ----------
  const num = (k, label, v, min, max, step = 1, unit = "") =>
    `<label class="lbl">${label}<span class="numrow"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><input type="number" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}">${unit ? `<small>${unit}</small>` : ""}</span></label>`;
  const sel = (k, label, v, opts) =>
    `<label class="lbl">${label}<select data-k="${k}">${opts.map(([val, txt]) => `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(txt)}</option>`).join("")}</select></label>`;
  const tog = (k, label, v) => `<label class="switch">${label}<input type="checkbox" data-k="${k}" ${v ? "checked" : ""}></label>`;
  const txt = (k, label, v, hint = "") => `<label class="lbl">${label}${hint ? `<small>${hint}</small>` : ""}<input type="text" data-k="${k}" value="${esc(v)}"></label>`;
  const colorPick = (k, v, withAuto) => {
    const pal = T.palette ? T.palette(doc) : [];
    const known = pal.some(c => c.id === v);
    const custom = v && !known && /^#/.test(v);
    return `<div class="lbl">Colour<div class="swatches">
      ${withAuto ? `<button class="sw sw--auto ${!v ? "is-on" : ""}" data-color="${k}:auto" title="Let the style pick">Auto</button>` : ""}
      ${pal.map(c => `<button class="sw ${v === c.id ? "is-on" : ""}" data-color="${k}:${esc(c.id)}" style="--c:${esc(c.color)}" title="${esc(c.label)}">${esc(c.label)}</button>`).join("")}
      ${T.customColor !== false ? `<label class="sw sw--pick ${custom ? "is-on" : ""}">Own<input type="color" data-k="${k}" value="${custom ? esc(v) : "#2f45ff"}"></label>` : ""}
    </div></div>`;
  };

  let inspFor;
  function renderInspector() {
    const o = S.sel && objById(S.sel);
    if (inspFor !== S.sel) { inspFor = S.sel; root.querySelector(".side--right").scrollTop = 0; }
    if (!o) return renderPagePanel();
    const s = stateOf(o.id) || {};
    const variants = T.variantsOf(o);
    let h = `<div class="insp-head"><span class="chip ${o.type === "text" ? "chip--blush" : o.type === "arrow" ? "chip--sun" : "chip--mint"}">${o.type === "text" ? "Text" : o.type === "arrow" ? "Arrow" : o.type === "photo" ? "Photo" : "Part"}</span>
      <button class="btn btn--icon btn--ghost" data-act="deselect" title="Done (Esc)">${icon("x")}</button></div>
      <input class="field insp-name" data-k="o.name" value="${esc(o.name)}" aria-label="Name">
      ${tog("s.on", `Show in step ${S.cur + 1}`, s.on)}`;

    if (o.type === "text") {
      h += `<label class="lbl">Words<textarea data-k="o.text" rows="3">${esc(o.text)}</textarea></label>
        ${sel("o.font", "Font", o.font, T.fonts.map(f => [f, f]))}
        <div class="row">${sel("o.weight", "Weight", o.weight, [[400, "Regular"], [700, "Bold"], [800, "Extra bold"]])}${sel("o.style", "Style", o.style || "fill", [["fill", "Solid"], ["outline", "Outline"]])}</div>
        ${num("o.size", "Size", o.size, 12, 420)}
        ${num("o.spacing", "Letter spacing", o.spacing || 0, -20, 60)}
        <div class="lbl">Align<div class="seg">${["left", "center", "right"].map(a => `<button class="${(o.align || "center") === a ? "is-on" : ""}" data-align="${a}">${a}</button>`).join("")}</div></div>
        ${colorPick("o.color", o.color)}`;
    } else if (o.type === "photo") {
      const F = photoStyleOf(T);
      h += `<p class="photo-note"><b>${esc(F.name)}</b>${esc(F.about || "The photo, redrawn in this style.")}</p>
        ${tog("o.raw", "Show the original photo", o.raw)}
        ${o.raw ? "" : num("o.detail", "Detail", o.detail ?? 50, 0, 100) + num("o.contrast", "Contrast", o.contrast ?? 0, -50, 50) + num("o.bright", "Brightness", o.bright ?? 0, -50, 50)
          + tog("o.see", "Let the page show through", o.see !== false)}
        ${num("o.fade", "Fade", o.fade ?? 0, 0, 90, 1, "%")}
        ${tog("o.clip", "Keep inside the page", o.clip !== false)}
        ${tog("o.locked", "Lock it (clicks go to things on top)", !!o.locked)}
        <div class="row"><button class="btn" data-act="cover" title="Fill the whole page, centred">Fill page</button><button class="btn" data-act="fit" title="Show the whole photo, centred">Fit inside</button></div>
        <button class="btn" data-act="tobg" title="Send to the back, fill the page, same in every step">Make it the background</button>
        <label class="btn btn--ghost">Replace photo…<input type="file" accept="image/*" hidden data-replace-photo></label>`;
    } else if (o.type === "arrow") {
      h += `${colorPick("o.color", o.color || "accent")}${num("o.weight", "Thickness", o.weight || 7, 2, 16)}
        <button class="btn" data-act="swap">${icon("swap")}Flip direction</button>`;
    } else {
      if (variants.length > 1) h += sel("s.v", "Look", s.v || 0, variants.map((v, i) => [i, v.name]));
      if (o.asset === "caption") h += num("o.lines", "Lines of text", o.lines ?? 6, 1, 14) + txt("o.heading", "Heading", o.heading ?? "");
      else if (o.asset === "leader") h += txt("o.label", "Label", o.label ?? "");
      else {
        if (T.shapeColors) h += colorPick("o.color", o.color, true);
        h += tog("o.fillOn", "Filled", o.fill !== false);
      }
    }

    if (o.type !== "arrow") {
      h += `<details class="pos" ${S.posOpen ? "open" : ""}><summary>Exact position</summary>
        <div class="row">${numBox("s.x", "X", s.x)}${numBox("s.y", "Y", s.y)}</div>
        <div class="row">${numBox("s.r", "Rotate°", s.r)}${numBox("s.pct", "Size %", Math.round((s.s || 1) * 100))}</div></details>`;
    }
    h += `<div class="insp-actions">
      <div class="row"><button class="btn" data-act="cx" title="Centre left to right">↔ Centre</button><button class="btn" data-act="cy" title="Centre top to bottom">↕ Middle</button></div>
      <button class="btn" data-act="everywhere" title="Copy this pose into every step">${icon("pin")}Same in every step</button>
      <div class="row">
        <button class="btn btn--icon" data-act="dup" title="Duplicate (Ctrl/⌘ D)">${icon("copy")}</button>
        <button class="btn btn--icon" data-act="fwd" title="Bring forward">${icon("up")}</button>
        <button class="btn btn--icon" data-act="back" title="Send backward">${icon("down")}</button>
        <button class="btn btn--icon" data-act="del" title="Delete (Del)">${icon("trash")}</button>
      </div></div>`;
    insp.innerHTML = h;
  }
  const numBox = (k, label, v) => `<label class="lbl">${label}<input type="number" data-k="${k}" value="${Math.round((v || 0) * 10) / 10}"></label>`;

  function renderPagePanel() {
    const st = doc.settings;
    let h = `<div class="insp-head"><h3>The page</h3><span class="chip">${doc.steps.length > 1 ? "Animation" : "Poster"}</span></div>
      <p class="hint">Nothing selected. Click something on the page to edit it.</p>
      ${sel("d.format", "Size", doc.format, Object.entries(FORMATS).map(([k, f]) => [k, `${f.label} · ${f.w}×${f.h}`]))}
      ${num("set.fps", "Speed", st.fps, 4, 30, 1, "frames/s")}
      <div class="lbl">Motion between steps<div class="seg">${[["snap", "Snap"], ["smooth", "Smooth"], ["bouncy", "Bouncy"]].map(([m, l]) => `<button class="${(st.motion || "snap") === m ? "is-on" : ""}" data-motion="${m}">${l}</button>`).join("")}</div>
        <small>${(st.motion || "snap") === "snap" ? "Cuts straight to each pose, like stop-motion." : "Glides between poses; things fade in and out."}</small></div>
      ${(st.motion || "snap") !== "snap" ? num("set.tween", "Glide length", st.tween || 6, 1, 24, 1, "frames") : ""}`;
    for (const f of T.settings) {
      if (f.when && !f.when(st)) continue;
      const k = "set." + f.key;
      if (f.type === "color") h += `<label class="lbl lbl--inline">${esc(f.label)}<input type="color" data-k="${k}" value="${esc(st[f.key])}"></label>`;
      else if (f.type === "range") h += num(k, esc(f.label), st[f.key], f.min, f.max, f.step || 1, f.unit || "");
      else if (f.type === "toggle") h += tog(k, esc(f.label), st[f.key]);
      else if (f.type === "text") h += txt(k, esc(f.label), st[f.key]);
      else if (f.type === "select") h += sel(k, esc(f.label), st[f.key], f.options);
    }
    h += `<details class="keys"><summary>Keyboard shortcuts</summary><dl>
      <dt>Space</dt><dd>Play / pause</dd><dt>, and .</dt><dd>Previous / next step</dd>
      <dt>Arrow keys</dt><dd>Nudge (hold ⇧ for more)</dd><dt>Del</dt><dd>Delete</dd>
      <dt>⌘/Ctrl D</dt><dd>Duplicate</dd><dt>⌘/Ctrl Z</dt><dd>Undo</dd><dt>⇧ while rotating</dt><dd>Snap to 15°</dd></dl></details>`;
    insp.innerHTML = h;
  }

  function applyField(k, raw, el) {
    const o = S.sel && objById(S.sel), s = o && stateOf(o.id);
    const n = parseFloat(raw);
    const [scope, key] = k.split(".");
    if (scope === "o" && o) {
      if (key === "fillOn") o.fill = el.checked ? undefined : false;
      else if (key === "color" && raw === "auto") delete o.color;
      else if (el.type === "checkbox") o[key] = el.checked;
      else if (["size", "spacing", "lines", "weight", "detail", "contrast", "bright", "fade"].includes(key)) { if (!isNaN(n)) o[key] = n; }
      else o[key] = raw;
      if (key === "name") renderLayers();
    } else if (scope === "s" && s) {
      if (key === "on") s.on = el.checked;
      else if (key === "pct") { if (!isNaN(n) && n > 0) s.s = n / 100; }
      else if (!isNaN(n)) s[key] = n;
    } else if (scope === "set") {
      const f = T.settings.find(x => x.key === key);
      doc.settings[key] = el.type === "checkbox" ? el.checked : (f?.type === "range" || key === "fps" || key === "tween") ? n : raw;
    } else if (scope === "d") {
      if (key === "format") { changeFormat(doc, raw); fitCanvas(); renderTimeline(); }
      else if (key === "name") doc.name = raw;
    }
  }

  insp.addEventListener("input", (e) => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    if (el.type === "checkbox" || el.tagName === "SELECT") return; // handled on change
    snapshot("insp:" + k + S.sel);
    applyField(k, el.value, el);
    // keep the slider and its number box in step
    insp.querySelectorAll(`[data-k="${k}"]`).forEach(x => { if (x !== el && x.type !== "color") x.value = el.value; });
    persist(); draw();
    clearTimeout(thumbTimer); thumbTimer = setTimeout(renderThumbs, 200);
  });
  insp.addEventListener("change", (e) => {
    if (e.target.matches("[data-replace-photo]")) {
      const f = e.target.files[0], o = S.sel && objById(S.sel); e.target.value = "";
      if (f && o?.type === "photo") replacePhoto(o, f);
      return;
    }
    const el = e.target, k = el.dataset.k; if (!k) return;
    if (el.type === "checkbox" || el.tagName === "SELECT") { snapshot(); applyField(k, el.value, el); }
    if (k.startsWith("o.color")) { /* custom colour picked */ }
    const keepFocus = el.tagName === "TEXTAREA" || el.type === "text" || el.type === "number" || el.type === "range";
    changed({ inspector: !keepFocus, timeline: k === "s.on" });
  });
  insp.addEventListener("click", (e) => {
    const b = e.target.closest("button, [data-color]"); if (!b) return;
    const o = S.sel && objById(S.sel);
    if (b.dataset.color) {
      const [k, v] = b.dataset.color.split(":"); snapshot(); applyField(k, v, b); return changed();
    }
    if (b.dataset.align && o) { snapshot(); o.align = b.dataset.align; return changed(); }
    if (b.dataset.motion) { snapshot(); doc.settings.motion = b.dataset.motion; return changed(); }
    const act = b.dataset.act; if (!act) return;
    if (act === "deselect") { S.sel = null; return changed(); }
    if (!o) return;
    if (act === "del") removeObj(o.id);
    else if (act === "dup") duplicateObj(o.id);
    else if (act === "fwd") restack(o.id, 1);
    else if (act === "back") restack(o.id, -1);
    else if (act === "everywhere") sameEverywhere(o.id);
    else if (act === "cx") centreOn(o.id, "x");
    else if (act === "cy") centreOn(o.id, "y");
    else if (act === "cover" || act === "fit") fitPhoto(o, act === "cover" ? "cover" : "contain");
    else if (act === "tobg") photoToBackground(o);
    else if (act === "swap") { const s = stateOf(o.id); snapshot(); [s.x, s.y, s.x2, s.y2] = [s.x2, s.y2, s.x, s.y]; changed(); }
  });
  insp.addEventListener("toggle", (e) => { if (e.target.classList?.contains("pos")) S.posOpen = e.target.open; }, true);

  // ---------- timeline ----------
  function renderTimeline() {
    steps.innerHTML = doc.steps.map((st, i) => `
      <div class="step ${i === S.cur ? "is-cur" : ""}" draggable="true" data-step="${i}">
        <button class="step-pick" data-go="${i}" aria-label="Edit step ${i + 1}"><canvas class="thumb" data-thumb="${i}"></canvas></button>
        <div class="step-meta">
          <b>${i + 1}</b>
          <label title="How long this pose stays on screen, in frames">hold <input type="number" min="1" max="96" value="${st.hold}" data-hold="${i}"><small data-secs="${i}">${(st.hold / (doc.settings.fps || 12)).toFixed(1)}s</small></label>
        </div>
        <div class="step-tools">
          <button data-dupstep="${i}" title="Duplicate step">${icon("copy")}</button>
          <button data-delstep="${i}" title="Delete step">${icon("trash")}</button>
        </div>
      </div>`).join("") + `<button class="step step--add" data-act="addstep" title="Add a step (copy of the current one)">${icon("plus")}<span>Add step</span></button>`;
    updateInfo(); renderThumbs();
  }
  function markSteps() {
    const on = S.playing ? S.playStep : S.cur;
    steps.querySelectorAll(".step[data-step]").forEach(el => {
      el.classList.toggle("is-cur", +el.dataset.step === S.cur && !S.playing);
      el.classList.toggle("is-playing", S.playing && +el.dataset.step === on);
    });
  }
  function updateInfo() {
    const f = totalFrames(doc), fps = doc.settings.fps || 12;
    steps.querySelectorAll("[data-secs]").forEach(el => { const st = doc.steps[+el.dataset.secs]; if (st) el.textContent = (st.hold / fps).toFixed(1) + "s"; });
    $(".tl-info").textContent = doc.steps.length > 1
      ? `${doc.steps.length} steps · ${f} frames · ${(f / fps).toFixed(1)} s loop`
      : `1 step: that's a poster. Add a step to make it move.`;
  }
  function renderThumbs() {
    if (!alive) return;
    const { W, H } = sizeOf(doc), th = 76, tw = Math.round(th * W / H);
    steps.querySelectorAll("canvas[data-thumb]").forEach(c => {
      const i = +c.dataset.thumb; if (!doc.steps[i]) return;
      c.width = tw * 2; c.height = th * 2; c.style.width = tw + "px"; c.style.height = th + "px";
      renderFrame(c.getContext("2d"), c.width, c.height, T, doc, { step: i, boil: 1 });
    });
    updateInfo();
  }
  steps.addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]"); if (g) return goStep(+g.dataset.go);
    const d = e.target.closest("[data-dupstep]"); if (d) { S.cur = +d.dataset.dupstep; return addStep(); }
    const x = e.target.closest("[data-delstep]"); if (x) return delStep(+x.dataset.delstep);
    if (e.target.closest('[data-act="addstep"]')) addStep();
  });
  steps.addEventListener("change", (e) => {
    const h = e.target.dataset.hold; if (h == null) return;
    snapshot(); doc.steps[+h].hold = Math.max(1, Math.min(96, Math.round(+e.target.value || 1))); e.target.value = doc.steps[+h].hold;
    changed({ inspector: false, layersToo: false });
  });
  steps.addEventListener("dragstart", (e) => { const s = e.target.closest("[data-step]"); if (s) { e.dataTransfer.setData("text/step", s.dataset.step); e.dataTransfer.effectAllowed = "move"; } });
  steps.addEventListener("dragover", (e) => { if (e.dataTransfer.types.includes("text/step")) e.preventDefault(); });
  steps.addEventListener("drop", (e) => {
    const from = e.dataTransfer.getData("text/step"), to = e.target.closest("[data-step]");
    if (from !== "" && to) { e.preventDefault(); moveStep(+from, +to.dataset.step); }
  });

  // ---------- top bar ----------
  function updateBar() {
    const n = $(".bar-name"); if (document.activeElement !== n) n.value = doc.name;
    root.querySelector('[data-act="undo"]').disabled = !undoStack.length;
    root.querySelector('[data-act="redo"]').disabled = !redoStack.length;
  }
  $(".bar-name").addEventListener("input", (e) => { snapshot("name"); doc.name = e.target.value; persist(); });
  studioEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b || insp.contains(b) || steps.contains(b)) return;
    const a = b.dataset.act;
    if (a === "undo") undo();
    else if (a === "redo") redo();
    else if (a === "play") setPlaying(!S.playing);
    else if (a === "export") openExport();
    else if (a === "new") openNew();
    else if (a === "coach-ok") { $(".coach").hidden = true; store.set("typera:coached", "1"); }
    else if (a === "help") { $(".coach").hidden = !$(".coach").hidden; }
  });
  root.querySelector("[data-style]").addEventListener("change", (e) => {
    const id = e.target.value; if (id === T.id) return;
    // same objects and steps; the new style brings its own look and motion
    const keep = { name: doc.name, kind: doc.kind, format: doc.format, objects: doc.objects, steps: doc.steps, photos: packPhotos(doc), settings: {} };
    store.set(`typera:${id}:doc`, JSON.stringify(keep));
    store.set("typera:switched", "1");
    location.hash = `#/t/${id}`;
  });
  root.querySelector('[data-act="onion"]').addEventListener("change", (e) => { S.onion = e.target.checked; draw(); });

  // ---------- dialogs ----------
  function openNew() {
    const d = $(".dlg-new");
    const card = (s) => `<button class="starter" data-starter="${esc(s.id)}"><canvas data-sthumb="${esc(s.id)}"></canvas>
      <span class="starter-name">${esc(s.name)}</span><span class="chip ${s.kind === "poster" ? "chip--blush" : "chip--sun"}">${s.kind === "poster" ? "Poster" : "Animation"}</span></button>`;
    d.innerHTML = `<div class="dlg-head"><h2>Start something new</h2><button class="btn btn--icon btn--ghost" data-close>${icon("x")}</button></div>
      <div class="dlg-body"><p class="hint">Pick a starting point. Whatever you have now can come back with Undo.</p>
      <div class="starters">${T.starters.map(card).join("")}</div>
      <label class="btn btn--ghost file-open">Open a project file…<input type="file" accept=".json,application/json" hidden data-open></label></div>`;
    d.showModal();
    d.querySelectorAll("canvas[data-sthumb]").forEach(c => {
      const s = normalize(T.starters.find(x => x.id === c.dataset.sthumb), T), { W, H } = sizeOf(s);
      const k = Math.min(220 / W, 150 / H); c.width = Math.round(W * k * 2); c.height = Math.round(H * k * 2);
      c.style.width = Math.round(W * k) + "px"; c.style.height = Math.round(H * k) + "px";
      renderFrame(c.getContext("2d"), c.width, c.height, T, s, { step: 0, boil: 2 });
    });
    d.onclick = (e) => {
      if (e.target === d || e.target.closest("[data-close]")) return d.close();
      const s = e.target.closest("[data-starter]");
      if (s) { snapshot(); doc = adopt(fromStarter(s.dataset.starter)); S.cur = 0; S.sel = null; setPlaying(false); fitCanvas(); changed({ all: true }); d.close(); }
    };
    d.querySelector("[data-open]").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const j = await readProject(f); snapshot(); doc = adopt(normalize(j, T)); S.cur = 0; S.sel = null; fitCanvas(); changed({ all: true }); d.close(); }
      catch { toast("That file didn't open. Is it a .typera.json project?"); }
    };
  }

  function openExport() {
    setPlaying(false);
    const d = $(".dlg-export"), f = totalFrames(doc), fps = doc.settings.fps || 12, rec = canRecord();
    const wm = store.get("typera:watermark") !== "0", n = doc.steps.length;
    d.innerHTML = `<div class="dlg-head"><h2>Take it with you</h2><button class="btn btn--icon btn--ghost" data-close>${icon("x")}</button></div>
      <div class="dlg-body">
        <label class="switch ex-wm">Add a small “made with typera” tag<small>It helps other people find the tool. Thank you!</small><input type="checkbox" data-wm ${wm ? "checked" : ""}></label>
        <section class="ex"><div><h3>Picture</h3><p class="hint">Step ${S.cur + 1} as a PNG, ${FORMATS[doc.format].w}×${FORMATS[doc.format].h}.</p></div>
          <button class="btn" data-ex="png">${icon("download")}Save PNG</button></section>
        ${n > 1 ? `<section class="ex"><div><h3>Carousel slides</h3><p class="hint">All ${n} steps as numbered PNGs in one .zip, ready to post as an Instagram or LinkedIn carousel.</p></div>
          <button class="btn" data-ex="carousel">${icon("download")}Save ${n} slides</button></section>` : ""}
        <section class="ex"><div><h3>Video</h3><p class="hint">${rec ? `Recorded live in your browser, so it takes as long as it plays: about ${Math.ceil(f / fps)} s per loop. MP4 where the browser can, WebM otherwise.` : "This browser can't record video. Try Chrome, Edge or Safari."}</p>
          <label class="lbl lbl--inline">Loops <input type="number" min="1" max="30" value="${n > 1 ? 4 : 1}" data-loops></label>
          <div class="meter" hidden><i></i></div></div>
          <button class="btn btn--hot" data-ex="video" ${rec ? "" : "disabled"}>${icon("play")}Record</button></section>
        <section class="ex"><div><h3>Project file</h3><p class="hint">Keeps every step and setting so you can carry on later or share it.</p></div>
          <button class="btn" data-ex="json">${icon("download")}Save .typera.json</button></section>
      </div>`;
    d.showModal();
    d.querySelector("[data-wm]").onchange = (e) => store.set("typera:watermark", e.target.checked ? "1" : "0");
    d.onclick = async (e) => {
      if (e.target === d || e.target.closest("[data-close]")) return d.close();
      const b = e.target.closest("[data-ex]"); if (!b) return;
      const watermark = d.querySelector("[data-wm]").checked;
      if (b.dataset.ex === "png") { await exportPNG(T, doc, S.cur, { watermark }); toast("PNG saved."); }
      if (b.dataset.ex === "carousel") { b.disabled = true; await exportCarousel(T, doc, { watermark }); b.disabled = false; toast("Slides saved."); }
      if (b.dataset.ex === "json") { exportProject(doc); toast("Project file saved."); }
      if (b.dataset.ex === "video") {
        const loops = Math.max(1, Math.min(30, +d.querySelector("[data-loops]").value || 1));
        const m = d.querySelector(".meter"), bar = m.querySelector("i");
        b.disabled = true; m.hidden = false;
        try { const ext = await exportVideo(T, doc, loops, p => bar.style.width = (p * 100).toFixed(1) + "%", { watermark }); toast(`Video saved (${ext.toUpperCase()}).`); }
        catch (err) { toast("Recording failed: " + (err.message || err)); }
        b.disabled = false; m.hidden = true; bar.style.width = "0";
      }
    };
  }

  let toastTimer = 0;
  function toast(msg) {
    let t = root.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); root.appendChild(t); }
    t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("is-on"), 2600);
  }

  // ---------- keyboard ----------
  function onKey(e) {
    if (!alive || document.querySelector("dialog[open]")) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "z") { if (typing && document.activeElement.type !== "range") return; e.preventDefault(); return e.shiftKey ? redo() : undo(); }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); return redo(); }
    if (typing) return;
    if (e.key === " ") { e.preventDefault(); return setPlaying(!S.playing); }
    if (e.key === ",") return goStep(S.cur - 1);
    if (e.key === ".") return goStep(S.cur + 1);
    if (e.key === "Escape") { if (S.sel) { S.sel = null; changed(); } return; }
    if (!S.sel) return;
    if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); return duplicateObj(S.sel); }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return removeObj(S.sel); }
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (mv) {
      e.preventDefault(); const s = stateOf(S.sel), k = e.shiftKey ? 10 : 2;
      snapshot("nudge" + S.sel);
      s.x += mv[0] * k; s.y += mv[1] * k; if (s.x2 != null) { s.x2 += mv[0] * k; s.y2 += mv[1] * k; }
      changed({ layersToo: false });
    }
  }
  window.addEventListener("keydown", onKey);

  // ---------- loop ----------
  let last = 0;
  function loop(t) {
    if (!alive) return;
    if (t - last >= 1000 / (doc.settings.fps || 12)) {
      last = t; S.boil++;
      if (S.playing) S.playFrame++;
      if (!S.drag) draw();
    }
    requestAnimationFrame(loop);
  }

  const ro = new ResizeObserver(() => { fitCanvas(); draw(); });
  ro.observe($(".stage-box"));

  // handy in the browser console: __typera.doc, __typera.state
  window.__typera = { get doc() { return doc; }, state: S, hitTest, toPage };

  // ---------- go ----------
  onPhotoReady(() => { if (!alive) return; draw(); clearTimeout(thumbTimer); thumbTimer = setTimeout(renderThumbs, 150); });
  renderLibrary(); changed({ all: true });
  if (!store.get("typera:coached")) $(".coach").hidden = false;
  if (store.get("typera:switched")) { store.set("typera:switched", ""); setTimeout(() => toast(`Same piece, now in ${T.name}.`), 300); }
  requestAnimationFrame(loop);
  document.fonts?.ready.then(() => Promise.all((T.fonts || []).map(f => document.fonts.load(`40px "${f}"`).catch(() => {}))))
    .then(() => { if (alive) { drawLibraryPreviews(); renderThumbs(); draw(); } });

  return () => { alive = false; ro.disconnect(); window.removeEventListener("keydown", onKey); window.removeEventListener("paste", onPaste); onPhotoReady(null); };
}
