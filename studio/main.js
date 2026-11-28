// Tiny hash router: #/ is the shelf of templates, #/t/<id> opens one in the studio,
// #/t/<id>/new/<starter> opens it fresh from a starter.

import { TEMPLATES } from "../templates/index.js";
import { mountEditor } from "./editor.js";
import { normalize } from "./doc.js";
import { renderFrame, sizeOf } from "./render.js";
import { locate } from "./doc.js";
import { mountMake } from "./make.js";
import { RECIPES, recipeById } from "./recipes.js";

// the bean mascot, used as the logo. It boils (see startLogoBoil).
window.TYPERA_LOGO = `<svg viewBox="0 0 60 68" aria-hidden="true"><defs><filter id="boil"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="1"/><feDisplacementMap in="SourceGraphic" scale="3.2"/></filter></defs>
  <g filter="url(#boil)"><path d="M20 8 C 30 0, 46 4, 47 18 C 48 27, 44 31, 50 40 C 56 52, 46 64, 30 63 C 15 62, 9 52, 11 40 C 13 30, 10 15, 20 8 Z" fill="#ffc53d" stroke="#1f1d1a" stroke-width="3.2" stroke-linejoin="round"/>
  <circle cx="21" cy="24" r="2.6" fill="#1f1d1a"/><circle cx="30" cy="23" r="2.6" fill="#1f1d1a"/><path d="M21 32 Q 26 36 31 31" fill="none" stroke="#1f1d1a" stroke-width="2.6" stroke-linecap="round"/></g></svg>`;

(function startLogoBoil() {
  let n = 1;
  setInterval(() => {
    n = (n % 5) + 1;
    document.querySelectorAll("#boil feTurbulence").forEach(t => t.setAttribute("seed", n));
  }, 140);
})();

const app = document.getElementById("app");
let teardown = null;
const cache = {};
async function loadTemplate(id) {
  const entry = TEMPLATES.find(t => t.id === id); if (!entry) return null;
  return cache[id] ||= (await entry.load()).default;
}

async function route() {
  teardown?.(); teardown = null;
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "make" && recipeById(parts[1])) {
    const recipe = recipeById(parts[1]);
    const all = (await Promise.all(TEMPLATES.map(t => loadTemplate(t.id)))).filter(Boolean);
    document.title = `${recipe.title} · typera`;
    document.body.classList.remove("in-studio");
    teardown = mountMake(app, recipe, all);
    return;
  }
  if (parts[0] === "t" && parts[1]) {
    const T = await loadTemplate(parts[1]);
    if (!T) { location.hash = "#/"; return; }
    document.title = `${T.name} · typera`;
    document.body.classList.add("in-studio");
    const starter = parts[2] === "new" ? parts[3] : null;
    const all = (await Promise.all(TEMPLATES.map(t => loadTemplate(t.id)))).filter(Boolean);
    teardown = mountEditor(app, T, { starter, templates: all.map(t => ({ id: t.id, name: t.name })) });
    if (starter) history.replaceState(null, "", `#/t/${T.id}`);
    return;
  }
  document.body.classList.remove("in-studio");
  document.title = "typera — wobbly posters & little loops";
  teardown = await mountHome();
}

async function mountHome() {
  const templates = (await Promise.all(TEMPLATES.map(t => loadTemplate(t.id)))).filter(Boolean);
  app.innerHTML = `
  <div class="home">
    <header class="home-top">
      <a class="logo" href="#/">${window.TYPERA_LOGO}<span>typera</span></a>
      <nav class="home-nav" aria-label="Main">
        <button class="mini" data-scroll=".jobs">Quick makers</button>
        <button class="mini" data-scroll=".shelf">Styles</button>
        <span class="chip chip--sun home-tag">early days, be gentle</span>
      </nav>
    </header>

    <section class="hero">
      <h1>Animated posts, carousels<br>&amp; quotes that look <span class="scribble">hand-made</span>.<br><small>In about a minute.</small></h1>
      <p>Type a few words, pick a style, download a Reel, a Story or a stack of carousel slides. Want to fiddle? Every piece opens in a full studio.</p>
      <div class="hero-cta">
        <a class="btn btn--hot" href="#/make/announce">Make a post now</a>
        <button class="btn" data-scroll=".jobs">See what it makes ↓</button>
      </div>
    </section>

    <section class="jobs" aria-label="What do you need today?">
      <h2 class="jobs-title">What do you need today?</h2>
      <div class="jobs-grid">
        ${RECIPES.map((r, i) => `
          <a class="job panel" href="#/make/${r.id}" style="--tilt:${[-1.2, .8, -.6][i]}deg">
            <div class="job-preview"><canvas data-job="${r.id}"></canvas></div>
            <div class="job-body">
              <h3>${r.title}</h3>
              <p>${r.pitch}</p>
              <p class="job-for">For: ${r.for}</p>
              <div class="job-out">${r.outputs.map(o => `<span class="chip">${o}</span>`).join("")}</div>
              <span class="btn btn--hot job-cta">Make one →</span>
            </div>
          </a>`).join("")}
      </div>
    </section>

    <h2 class="jobs-title">Or start from a style</h2>
    <section class="shelf" aria-label="Templates">
      ${templates.map((T, i) => `
        <article class="tcard panel" style="--tilt:${i % 2 ? 1.2 : -1}deg">
          <a class="tcard-preview" href="#/t/${T.id}" aria-label="Open ${T.name}"><canvas data-live="${T.id}"></canvas></a>
          <div class="tcard-body">
            <div class="row tcard-chips">${T.kinds.map(k => `<span class="chip ${k === "poster" ? "chip--blush" : "chip--mint"}">${k === "poster" ? "Posters" : "Animations"}</span>`).join("")}</div>
            <h2>${T.name}</h2>
            <p>${T.blurb}</p>
            <div class="tcard-starters">
              ${T.starters.filter(s => s.id !== "blank").slice(0, 4).map(s => `<a class="mini" href="#/t/${T.id}/new/${s.id}">${s.name}</a>`).join("")}
            </div>
            <div class="row tcard-cta">
              <a class="btn btn--hot" href="#/t/${T.id}">Open the studio</a>
              <a class="btn btn--ghost" href="#/t/${T.id}/new/blank">Blank page</a>
            </div>
          </div>
        </article>`).join("")}
      <article class="tcard tcard--soon">
        <div class="soon-doodle" aria-hidden="true">+</div>
        <h2>Your next style goes here</h2>
        <p>Templates are folders. Make one in <code>templates/</code>, register it in <code>templates/index.js</code>, and it shows up on this shelf.</p>
      </article>
    </section>

    <footer class="home-foot"><span>typera</span><span>Made by hand, mostly.</span></footer>
  </div>`;

  // live previews: each card plays its first starter
  const previews = [...app.querySelectorAll("canvas[data-live]")].map(c => {
    const T = templates.find(t => t.id === c.dataset.live);
    const doc = normalize(T.starters[0], T), { W, H } = sizeOf(doc);
    const k = 560 / W; c.width = Math.round(W * k); c.height = Math.round(H * k);
    return { c, ctx: c.getContext("2d"), T, doc };
  });
  app.querySelector(".home").addEventListener("click", (e) => {
    const b = e.target.closest("[data-scroll]"); if (b) app.querySelector(b.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // job cards preview each recipe's sample in its suggested style
  for (const c of app.querySelectorAll("canvas[data-job]")) {
    const r = recipeById(c.dataset.job), T = templates.find(t => t.id === r.style) || templates[0];
    const fields = Object.fromEntries(r.fields.map(f => [f.key, f.value]));
    await document.fonts?.load(`80px "${T.newText().font}"`).catch(() => {});
    const doc = normalize(r.build(fields, T, "4:5"), T), { W, H } = sizeOf(doc);
    const k = 420 / W; c.width = Math.round(W * k); c.height = Math.round(H * k);
    previews.push({ c, ctx: c.getContext("2d"), T, doc });
  }
  let alive = true, n = 0, last = 0;
  const tick = (t) => {
    if (!alive) return;
    if (t - last > 1000 / 12) {
      last = t; n++;
      for (const p of previews) {
        const fps = p.doc.settings.fps || 12, f = Math.floor(n * fps / 12);
        const { step, frame } = locate(p.doc, f);
        renderFrame(p.ctx, p.c.width, p.c.height, p.T, p.doc, { step, frame, boil: f });
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => { alive = false; };
}

window.addEventListener("hashchange", route);
route();
