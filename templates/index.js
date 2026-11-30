// Every template the app knows about.
// To add one: make a folder next to this file with a template.js (see README.md here),
// then add a line below. That's all — the home page and the studio pick it up.

export const TEMPLATES = [
  { id: "ikea-pop", load: () => import("./ikea-pop/template.js") },
  { id: "pop-art", load: () => import("./pop-art/template.js") },
  { id: "minimal", load: () => import("./minimal/template.js") },
  { id: "riso", load: () => import("./riso/template.js") },
  { id: "blueprint", load: () => import("./blueprint/template.js") },
  { id: "chalkboard", load: () => import("./chalkboard/template.js") },
  { id: "neon", load: () => import("./neon/template.js") },
  { id: "paper-cut", load: () => import("./paper-cut/template.js") },
  { id: "pixel", load: () => import("./pixel/template.js") },
  // { id: "your-template", load: () => import("./your-template/template.js") },
];
