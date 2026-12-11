// Document model shared by every template.
//
// doc = {
//   name, kind: "animation" | "poster", format: "4:5",
//   settings: { fps, ...template settings },
//   objects: [ { id, type: "shape" | "text" | "arrow" | "photo", name, ... } ],   // array order = stacking order
//   photos:  { [photoId]: dataURL },   // pictures used by "photo" objects (see photo.js)
//   steps:   [ { hold: frames, states: { [objectId]: { x, y, r, s, v, on, x2?, y2? } } } ]
// }
// A step is a pose: where every object sits, whether it shows, which look (v) it uses.
// Playback cuts from step to step — nothing tweens. That snap is the point.

export const FORMATS = {
  "4:5": { w: 1080, h: 1350, label: "Post 4:5" },
  "9:16": { w: 1080, h: 1920, label: "Story / Reel 9:16" },
  "1:1": { w: 1080, h: 1080, label: "Square 1:1" },
  "4:3": { w: 1440, h: 1080, label: "Landscape 4:3" },
  "16:9": { w: 1920, h: 1080, label: "Wide 16:9" },
  "A4": { w: 1240, h: 1754, label: "A4 poster" },
};

export const clone = (o) => JSON.parse(JSON.stringify(o));
export const uid = (p = "o") => p + Math.random().toString(36).slice(2, 8);

export function pageHeight(format) {
  const f = FORMATS[format] || FORMATS["4:5"];
  return 1000 * f.h / f.w;
}

export function defaultState(obj, ph) {
  if (obj.type === "arrow") return { x: 380, y: ph / 2, x2: 620, y2: ph / 2, on: true };
  return { x: 500, y: ph / 2, r: 0, s: 1, v: 0, on: true };
}

// fill in anything missing so the editor never trips over an old or hand-written file
export function normalize(input, T) {
  const doc = clone(input);
  doc.name ||= "Untitled";
  doc.kind ||= "animation";
  if (!FORMATS[doc.format]) doc.format = "4:5";
  doc.settings = { ...T.defaults, ...(doc.settings || {}) };
  doc.objects ||= [];
  doc.photos ||= {};
  if (!doc.steps || !doc.steps.length) doc.steps = [{ hold: 6, states: {} }];
  const ph = pageHeight(doc.format);
  for (const o of doc.objects) o.id ||= uid();
  for (const st of doc.steps) {
    st.hold = Math.max(1, Math.round(st.hold || 4));
    st.states ||= {};
    for (const o of doc.objects) {
      const s = st.states[o.id] || { ...defaultState(o, ph), on: false };
      if (o.type !== "arrow") { s.r ??= 0; s.s ??= 1; s.v ??= 0; }
      s.on ??= true;
      st.states[o.id] = s;
    }
  }
  doc.template = T.id;
  return doc;
}

// when the format changes, keep things where they were relative to the page
export function changeFormat(doc, format) {
  const k = pageHeight(format) / pageHeight(doc.format);
  for (const st of doc.steps) for (const s of Object.values(st.states)) {
    s.y *= k; if (s.y2 != null) s.y2 *= k;
  }
  doc.format = format;
}

export const totalFrames = (doc) => doc.steps.reduce((n, s) => n + s.hold, 0);

// global frame number -> { step, frame within step }
export function locate(doc, n) {
  const T = totalFrames(doc); let f = ((n % T) + T) % T, i = 0;
  while (f >= doc.steps[i].hold) { f -= doc.steps[i].hold; i++; }
  return { step: i, frame: f };
}
