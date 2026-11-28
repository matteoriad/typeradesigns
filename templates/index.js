// Every template the app knows about.
// To add one: make a folder next to this file with a template.js (see README.md here),
// then add a line below. That's all — the home page and the studio pick it up.

export const TEMPLATES = [
  { id: "ikea-pop", load: () => import("./ikea-pop/template.js") },
  { id: "pop-art", load: () => import("./pop-art/template.js") },
  { id: "minimal", load: () => import("./minimal/template.js") },
  { id: "riso", load: () => import("./riso/template.js") },
  // { id: "your-template", load: () => import("./your-template/template.js") },
];
