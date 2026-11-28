// Quick-make recipes: a few words in, a finished animated post out.
// Each recipe builds an ordinary document (so it can be opened and tweaked in the studio)
// for any style and any of the social sizes. Text is fitted to the page automatically.

import { pageHeight } from "./doc.js";

// ---------- text fitting ----------
const scratch = document.createElement("canvas").getContext("2d");
const measure = (text, font, weight, size) => { scratch.font = `${weight} ${size}px "${font}"`; return scratch.measureText(text).width; };

function wrapWords(words, font, weight, size, maxW) {
  const lines = []; let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (!line || measure(t, font, weight, size) <= maxW) line = t;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}
function wrap(text, font, weight, size, maxW) {
  return String(text).split("\n").flatMap(p => wrapWords(p.split(/\s+/).filter(Boolean), font, weight, size, maxW));
}
// biggest size where the text fits the box
function fit(text, { font, weight, maxW, maxH, maxSize, minSize, maxLines = 4, lh = .95 }) {
  const W = maxW * .9; // styles add outlines and shadows
  for (let size = maxSize; size >= minSize; size -= 4) {
    const lines = wrap(text, font, weight, size, W);
    if (lines.length <= maxLines && lines.length * size * lh <= maxH && lines.every(l => measure(l, font, weight, size) <= W)) return { size, lines };
  }
  return { size: minSize, lines: wrap(text, font, weight, minSize, W) };
}

// ---------- doc helpers ----------
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const OFF = (x = 500, y = 500) => ({ x, y, r: 0, s: 1, v: 0, on: false });
const AR = (x, y, x2, y2, on = true) => ({ x, y, x2, y2, on });
const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;

function kit(T) {
  const base = T.newText();
  const font = base.font, weight = base.weight || 400, fps = T.defaults.fps || 12;
  const hold = (sec) => Math.max(1, Math.round(sec * fps));
  const text = (id, t, size, extra = {}) => ({ id, type: "text", name: String(t).replace(/\n/g, " ").slice(0, 30) || id, text: t, font, size, weight, align: "center", style: "fill", spacing: 0, ...extra });
  const shape = (id, asset, name, extra = {}) => ({ id, type: "shape", asset, name, ...extra });
  const arrow = (id, name) => ({ id, type: "arrow", name });
  return { font, weight, fps, hold, text, shape, arrow, base };
}
const finish = (objects, steps) => {
  // every object needs a state in every step
  for (const st of steps) for (const o of objects) st.states[o.id] ||= o.type === "arrow" ? AR(0, 0, 1, 1, false) : OFF();
  return { objects, steps };
};

// =====================================================================
// 1. Announce it: launches, sales, events, openings
// =====================================================================
const announce = {
  id: "announce",
  title: "Announce it",
  pitch: "A launch, a sale, an event, an opening. Four lines of text, one animated post, in every size.",
  for: "Cafés, shops, makers, event hosts",
  outputs: ["Reel / Story video", "Feed video", "Poster PNG"],
  style: "pop-art",
  fields: [
    { key: "kicker", label: "Little label on top", value: "NEW", max: 24, hint: "One or two words: NEW, SALE, TONIGHT…" },
    { key: "headline", label: "The big news", value: "Sourdough Saturdays", max: 60 },
    { key: "details", label: "When, where, how much", value: "Every Saturday · 9 to 14h", max: 80, hint: "Keep it to one line if you can." },
    { key: "cta", label: "What should people do?", value: "Come say hej", max: 40 },
    { key: "bean", label: "Bring the bean", type: "toggle", value: true },
  ],
  videoLoops: 2,
  posterStep: (doc) => doc.steps.length - 1,
  build(f, T, format) {
    const K = kit(T), ph = pageHeight(format), sq = format === "1:1";
    const H = fit(f.headline || " ", { font: K.font, weight: K.weight, maxW: 840, maxH: ph * (sq ? .3 : .34), maxSize: 230, minSize: 64, maxLines: 3 });
    const headY = ph * (format === "9:16" ? .4 : sq ? .4 : .42), headH = H.lines.length * H.size * .95;
    const headW = Math.max(...H.lines.map(l => measure(l, K.font, K.weight, H.size)));
    const D = fit(f.details || " ", { font: K.font, weight: K.weight, maxW: 820, maxH: 130, maxSize: 54, minSize: 28, maxLines: 2 });
    const kickerY = headY - headH / 2 - 85, detailsY = headY + headH / 2 + 30 + D.lines.length * D.size * .5;
    const ctaY = ph - (sq ? 150 : 210), ctaSize = sq ? 42 : 50;
    const bs = sq ? .62 : .92, bx = sq ? 860 : 820, by = ph - (sq ? 125 : 150) - 100 * bs;
    const withBean = f.bean !== false;
    const ctaW = measure(f.cta || "", K.font, K.weight, ctaSize);

    const objects = [
      K.shape("spark", "sparkle", "Sparkle"),
      ...(withBean ? [K.shape("bean", "bean", "Bean"), K.shape("hand", "hand", "Hand")] : []),
      K.text("kicker", (f.kicker || "").toUpperCase(), 58, { spacing: 6 }),
      K.text("head", H.lines.join("\n"), H.size),
      K.text("details", D.lines.join("\n"), D.size, { weight: Math.min(K.weight, 700) }),
      K.text("cta", f.cta || "", ctaSize, { align: "left" }),
      ...(withBean ? [K.arrow("arrow", "Arrow")] : []),
    ];
    const sparkAt = (s, r) => S(Math.min(910, 500 + headW / 2 + 30), headY - headH / 2 - 10, r, s);
    const bean = (v) => S(bx, by, 0, bs, { v });
    const hand = (r, v = 0) => S(bx + 110 * bs, by - 120 * bs, r, bs * .9, { v });
    const arrowOn = withBean && 110 + ctaW + 60 < bx - 100 * bs;
    const arrow = (on) => AR(bx - 95 * bs, ctaY - 26, 110 + ctaW + 30, ctaY - 6, on && arrowOn);
    const st = (hold, states) => ({ hold: K.hold(hold), states });
    const steps = [
      st(.5, { kicker: S(500, kickerY, -4), head: OFF(500, headY), details: OFF(500, detailsY), cta: OFF(110, ctaY), spark: OFF(), bean: bean(1), hand: hand(-25), arrow: arrow(false) }),
      st(.5, { kicker: S(500, kickerY, -4), head: S(500, headY, -2, 1.06), details: OFF(500, detailsY), cta: OFF(110, ctaY), spark: sparkAt(.7, 0), bean: bean(2), hand: hand(18), arrow: arrow(false) }),
      st(.6, { kicker: S(500, kickerY, -3), head: S(500, headY), details: S(500, detailsY), cta: OFF(110, ctaY), spark: sparkAt(.8, 15), bean: bean(2), hand: hand(-25), arrow: arrow(false) }),
      st(2.2, { kicker: S(500, kickerY, -3), head: S(500, headY), details: S(500, detailsY), cta: S(110, ctaY, -2), spark: sparkAt(.9, 30), bean: bean(3), hand: hand(0, 3), arrow: arrow(true) }),
    ];
    if (!withBean) steps.forEach(s => { delete s.states.bean; delete s.states.hand; delete s.states.arrow; });
    return { name: f.headline || "Announcement", kind: "animation", format, settings: {}, ...finish(objects, steps) };
  },
};

// =====================================================================
// 2. Explain it in steps: how-to carousels (and the same thing as a reel)
// =====================================================================
const stepsRecipe = {
  id: "steps",
  title: "Explain it in steps",
  pitch: "Type a how-to, one step per line. Get a swipeable carousel and a matching reel. Carousels are what people save.",
  for: "Coaches, cooks, creators, teachers",
  outputs: ["Carousel slides (.zip)", "Reel video"],
  style: "ikea-pop",
  carousel: true,
  fields: [
    { key: "title", label: "What's it about?", value: "Cold brew at home", max: 60 },
    { key: "steps", label: "The steps, one per line", hint: "Up to 9 steps. Short ones read best.", type: "textarea", value: "Grind 100 g coffee, nice and coarse\nAdd 1 litre of cold water and stir\nWait 14 hours. Sleeping helps.\nStrain it, pour over ice, feel smug", max: 600 },
    { key: "cta", label: "Last slide says", value: "Save this for later", max: 40 },
    { key: "handle", label: "Your @handle (optional)", value: "", max: 30, hint: "Goes on the last slide so people can find you." },
  ],
  videoLoops: 1,
  posterStep: () => 0,
  build(f, T, format) {
    const K = kit(T), ph = pageHeight(format), sq = format === "1:1";
    const list = String(f.steps || "").split("\n").map(s => s.trim()).filter(Boolean).slice(0, 9);
    if (!list.length) list.push("Add your first step");
    const n = list.length;
    const C = fit(f.title || " ", { font: K.font, weight: K.weight, maxW: 820, maxH: ph * .34, maxSize: 190, minSize: 64, maxLines: 3 });
    const titleY = ph * .4, titleH = C.lines.length * C.size * .95;
    const E = fit(f.cta || " ", { font: K.font, weight: K.weight, maxW: 820, maxH: ph * .3, maxSize: 170, minSize: 60, maxLines: 3 });
    const endY = ph * .38, endH = E.lines.length * E.size * .95;
    const bs = sq ? .62 : .78, bx = 860, by = ph - (sq ? 120 : 150) - 100 * bs;

    const objects = [
      K.text("title", C.lines.join("\n"), C.size),
      K.text("sub", `in ${n} step${n > 1 ? "s" : ""}`, sq ? 42 : 50, { weight: Math.min(K.weight, 700) }),
      K.text("swipe", "swipe", 36, { align: "right", weight: Math.min(K.weight, 700) }),
      K.arrow("swipeArrow", "Swipe arrow"),
    ];
    const numY = sq ? 250 : 320, numSize = sq ? 200 : 260;
    const textY = sq ? ph * .58 : ph * .56;
    list.forEach((s, i) => {
      const F = fit(s, { font: K.font, weight: K.weight, maxW: 700, maxH: ph * (sq ? .36 : .4), maxSize: 110, minSize: 44, maxLines: 6 });
      objects.push(K.text("n" + i, String(i + 1), numSize, { align: "left" }));
      objects.push(K.text("t" + i, F.lines.join("\n"), F.size, { align: "left" }));
    });
    objects.push(K.text("end", E.lines.join("\n"), E.size));
    if (f.handle) objects.push(K.text("handle", f.handle.startsWith("@") ? f.handle : "@" + f.handle, sq ? 40 : 48, { weight: Math.min(K.weight, 700) }));
    objects.push(K.shape("bean", "bean", "Bean"), K.shape("hand", "hand", "Hand"), K.shape("thumbs", "thumbs", "Thumbs up"));

    const faces = [0, 2, 3, 1, 2], hands = [2, 3, 0, 4, 1];
    const steps = [];
    // cover
    steps.push({ hold: K.hold(1.6), states: {
      title: S(500, titleY, -2), sub: S(500, titleY + titleH / 2 + 55),
      swipe: S(sq ? 610 : 590, ph - (sq ? 140 : 190)), swipeArrow: AR(sq ? 630 : 610, ph - (sq ? 140 : 190), 880, ph - (sq ? 140 : 190)),
      bean: S(sq ? 170 : 210, by, 0, bs, { v: 0 }), hand: S((sq ? 170 : 210) + 120 * bs, by - 120 * bs, 90, bs * .9, { v: 2 }),
    } });
    // one slide per step
    list.forEach((s, i) => {
      steps.push({ hold: K.hold(Math.min(4, 1.1 + words(s) * .28)), states: {
        ["n" + i]: S(110, numY, -3), ["t" + i]: S(110, textY),
        bean: S(bx, by, i % 2 ? 4 : -4, bs, { v: faces[i % faces.length] }),
        hand: S(bx - 115 * bs, by - 125 * bs, i % 2 ? 15 : -15, bs * .9, { v: hands[i % hands.length] }),
      } });
    });
    // end
    steps.push({ hold: K.hold(2.2), states: {
      end: S(500, endY, -2), ...(f.handle ? { handle: S(500, endY + endH / 2 + 70) } : {}),
      bean: S(430, ph - (sq ? 170 : 260) - 40, 0, sq ? .8 : 1.05, { v: 2 }), thumbs: S(sq ? 580 : 620, ph - (sq ? 190 : 300) - 40, 6, sq ? .7 : .9),
    } });
    return { name: f.title || "How-to", kind: "animation", format, settings: { arrowGrow: 3 }, ...finish(objects, steps) };
  },
};

// =====================================================================
// 3. Say it big: quotes, hooks and one-liners as kinetic type
// =====================================================================
const quote = {
  id: "quote",
  title: "Say it big",
  pitch: "A quote, a hook, a hot take. Words pop in one by one. Perfect for Reels and Stories that need to stop the scroll.",
  for: "Writers, speakers, podcasters, anyone with a take",
  outputs: ["Reel / Story video", "Poster PNG"],
  style: "minimal",
  fields: [
    { key: "quote", label: "The words", hint: "Line breaks are kept. Under 25 words pops best.", type: "textarea", value: "Make it wobbly.\nThen make it again.", max: 220 },
    { key: "author", label: "Who said it (optional)", value: "a bean, probably", max: 40 },
    { key: "bean", label: "Bring the bean", type: "toggle", value: true },
  ],
  videoLoops: 1,
  posterStep: (doc) => doc.steps.length - 1,
  build(f, T, format) {
    const K = kit(T), ph = pageHeight(format), sq = format === "1:1";
    const paras = String(f.quote || "Say something").split("\n").map(p => p.trim().split(/\s+/).filter(Boolean)).filter(p => p.length);
    const all = paras.flat().slice(0, 40);
    const maxH = ph * (sq ? .46 : .5), maxW = 820 * .9;
    let size = 56, lines = [];
    for (let s = 180; s >= 56; s -= 6) {
      const ls = paras.flatMap(p => wrapWords(p, K.font, K.weight, s, maxW));
      if (ls.length * s * 1.05 <= maxH && ls.length <= 8 && ls.every(l => measure(l, K.font, K.weight, s) <= maxW)) { size = s; lines = ls; break; }
    }
    if (!lines.length) lines = paras.flatMap(p => wrapWords(p, K.font, K.weight, size, maxW));
    const lh = size * 1.05, y0 = ph * (sq ? .42 : .43) - (lines.length - 1) * lh / 2;
    const space = measure(" ", K.font, K.weight, size);
    const objects = [], placed = [];
    let k = 0;
    lines.forEach((line, li) => {
      const ws = line.split(" "), widths = ws.map(w => measure(w, K.font, K.weight, size));
      const lw = widths.reduce((a, b) => a + b, 0) + space * (ws.length - 1);
      let x = 500 - lw / 2;
      ws.forEach((w, wi) => {
        if (k >= all.length) return;
        const id = "w" + k;
        objects.push(K.text(id, w, size));
        placed.push({ id, x: x + widths[wi] / 2, y: y0 + li * lh });
        x += widths[wi] + space; k++;
      });
    });
    const authorY = y0 + (lines.length - 1) * lh + lh / 2 + 70;
    const withBean = f.bean !== false;
    if (f.author) objects.push(K.text("author", "— " + f.author.replace(/^[—-]\s*/, ""), sq ? 36 : 44, { weight: Math.min(K.weight, 700) }));
    if (withBean) objects.push(K.shape("bean", "bean", "Bean"), K.shape("spark", "sparkle", "Sparkle"));

    const quick = Math.max(1, Math.round(K.fps * .22));
    const steps = placed.map((p, i) => {
      const states = {};
      placed.forEach((q, j) => {
        states[q.id] = j > i ? OFF(q.x, q.y) : j === i ? S(q.x, q.y, i % 2 ? 4 : -4, 1.22) : S(q.x, q.y);
      });
      return { hold: i === placed.length - 1 ? quick * 2 : quick, states };
    });
    const final = { hold: K.hold(2.6), states: {} };
    placed.forEach(q => final.states[q.id] = S(q.x, q.y));
    if (f.author) final.states.author = S(500, authorY, -1);
    if (withBean) {
      final.states.bean = S(sq ? 140 : 170, ph - (sq ? 150 : 230), -8, sq ? .55 : .72, { v: 2 });
      final.states.spark = S(860, Math.max(150, y0 - lh * .8), 20, .7);
    }
    steps.push(final);
    return { name: (f.quote || "Quote").split("\n")[0].slice(0, 40), kind: "animation", format, settings: {}, ...finish(objects, steps) };
  },
};

export const RECIPES = [announce, stepsRecipe, quote];
export const recipeById = (id) => RECIPES.find(r => r.id === id);
export const SIZES = [["4:5", "Feed"], ["9:16", "Story / Reel"], ["1:1", "Square"]];
