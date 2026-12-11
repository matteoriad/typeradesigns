# Templates

A template is a style: how things look and what parts you can drop on the page.
The studio (`/studio`) does everything else: selecting, dragging, steps, undo, autosave, export.

## Adding a template

1. Make a folder: `templates/my-style/`
2. Put a `template.js` in it that `export default`s an object (shape below).
3. Register it in `templates/index.js`:
   ```js
   { id: "my-style", load: () => import("./my-style/template.js") },
   ```

It now shows up on the home shelf, in the studio's style switcher, and opens at `#/t/my-style`.
The quickest start is to copy one of the existing styles and change the drawing functions.

## What's already here

| Folder | Style | Motion |
| --- | --- | --- |
| `ikea-pop/` | Assembly-manual pages, boiling pencil lines, red dashed arrows | snap |
| `pop-art/` | Flat loud colour, fat outlines, halftone dots, spinning sunburst | bouncy |
| `minimal/` | Solid silhouettes, one accent, hairline arrows, step counter | smooth |
| `riso/` | Two-ink risograph zine, misregistration, grainy ink | snap, 8 fps |
| `blueprint/` | Technical drawing: white hairlines, hatched fills, title block, measuring arrows | smooth |
| `chalkboard/` | Dusty chalk on a green board, scribbled fills, smudges, wooden frame | snap, 10 fps |
| `neon/` | Glowing tubes on a brick wall, hot white cores, the odd flicker | smooth, 24 fps |
| `paper-cut/` | Construction-paper cut-outs, ragged edges, layered shadows, stop-motion nudges | snap |
| `pixel/` | 8-bit game screen: chunky sprites, big pixels, scanlines, score bar | snap, 8 fps |

## Shared pieces (`_shared/`)

- `parts.js`: the parts library every style can offer (bean with 5 faces, hands with 5 gestures, thumbs up,
  basics, kitchen, furniture), plus `shapesFor` / `boundsFor` / `part()` helpers.
- `sketch.js`: geometry and drawing helpers (`tracePath` builds a shape's path, wobbled or clean,
  so each style can ink it its own way; `localOffset` for shadows and misregistration).
- `text.js`: measuring and laying out multi-line text.
- `bean-starters.js`: bean scenes that work in any style (they leave fonts and colours unset).
- `photo-kit.js`: pixel tools for `photo.js` files: auto-levelled luminance, gaussian blur, XDoG ink lines, dilate,
  value noise, warping, palette matching, Bayer matrix, compositing.

Because documents only reference parts by name, a piece made in one style opens in any other.
That's what the studio's style switcher does.

## The contract

```js
export default {
  id: "my-style",                  // same as the folder name
  name: "My Style",                // shown on the shelf and in the studio
  blurb: "One sentence about the look.",
  kinds: ["animation", "poster"],  // chips on the shelf

  defaults: { fps: 12, motion: "snap", tween: 4, arrowGrow: 3, ... },   // starting values for doc.settings
  // motion: "snap" | "smooth" | "bouncy"; tween: glide length in frames (the studio shows both for every style)
  settings: [                                 // builds the "Page" panel
    { key: "paper", label: "Paper", type: "color" },
    { key: "wobble", label: "Wobble", type: "range", min: 0, max: 40, step: 1, unit: "px" },
    { key: "frame", label: "Page frame", type: "toggle" },
    { key: "section", label: "Section", type: "text", when: s => s.frame },  // `when` hides it conditionally
    { key: "mode", label: "Mode", type: "select", options: [["a", "A"], ["b", "B"]] },
  ],

  assets: {                        // the "Add stuff" library
    bean: { name: "Bean", group: "Characters", variants: [{ name: "Smile", shapes: [...] }, ...] },
    // or fully custom drawing:
    caption: { name: "Caption", group: "Page bits", props: { lines: 6 }, draw(ctx, obj, boil, look) {}, bounds(obj) {} },
  },
  starters: [ /* documents, see "Documents" below; the first one is the default */ ],
  palette: (doc) => [{ id: "ink", label: "Ink", color: "#111" }, ...],  // colour swatches in the inspector
  shapeColors: true,               // offer the palette for parts too (not just text and arrows)
  customColor: true,               // allow a free colour picker next to the palette
  fonts: ["Shantell Sans", ...],   // offered for text objects (load them in index.html)

  variantsOf(obj) {},              // list of looks for an object (drives the "Look" dropdown)
  newText() {}, newArrow() {},     // what the Text / Arrow buttons create

  // geometry: everything is drawn in "page units", 1000 wide
  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W, H, doc) {},        // DOMMatrix from page units to canvas pixels

  // drawing, called in this order every frame
  drawBackground(ctx, W, H, doc, boil) {},         // canvas pixels
  drawPage(ctx, doc, boil, pageHeight, { step, steps, frame }) {},  // page units
  drawObject(ctx, obj, state, boil, doc) {},       // already moved/rotated/scaled to the object
  drawArrow(ctx, obj, state, boil, doc, progress) {}, // page units; state has x,y,x2,y2
  drawOverlay(ctx, W, H, doc, boil) {},            // canvas pixels (grain, vignette…)

  objectBounds(ctx, obj, state, doc) {},  // local box {x,y,w,h} used for clicking and handles

  photo,                           // optional: how an uploaded photo is redrawn (see "Photo looks")
};
```

## Photo looks (`photo.js`)

Each style converts uploaded photos its own way. Put a `photo.js` next to `template.js`, import it and add `photo` to
the template object. Without one, the studio falls back to squeezing the photo into the style's `palette`.

```js
import { luma, xdog, blur, canvasImage, over, rgb, det } from "../_shared/photo-kit.js";

export default {
  name: "My look",                     // shown in the photo panel
  about: "One sentence.",
  uses: ["paper", "ink"],              // the doc.settings it reads (so changing others doesn't redo the work)
  frames: (S) => 3,                    // optional: several versions that cycle (boiling lines, drifting ink)
  blend: (P, S) => "multiply",         // optional: how it's laid on the page ("screen", "multiply"…)
  alpha: (boil, S) => 1,               // optional: per-frame opacity (flicker)
  crisp: false,                        // optional: draw without smoothing (pixel art)

  // img = { w, h, data: RGBA bytes, u: pixels per page unit }
  // P   = { detail: 0..100, contrast: -50..50, bright: -50..50, see: page shows through? }
  // S   = doc.settings; frame = 0..frames-1; memo = {} kept across a photo's frames for heavy shared work
  render(img, P, S, frame, memo) { return canvasImage(img.w, img.h); },
};
```

It must be deterministic: no `Math.random()`; use `hash2(x, y, seed)` or `noise(...)` from the kit with fixed seeds.
Leave the paper transparent when `P.see` is true so the page (grid, sunburst, bricks…) shows through.
Work in page units through `img.u` (e.g. a line `1.5 * u` pixels wide) so the look holds at any photo size.

`boil` is a frame counter that keeps ticking even when nothing moves. Use it as a random seed
if your style should shimmer; ignore it if your style is clean.

## Documents

```js
{
  name: "Thumbs up shuffle",
  kind: "animation",            // or "poster" (a single step)
  format: "4:5",                // see FORMATS in studio/doc.js
  settings: { fps: 24 },        // merged over the template's defaults
  objects: [                    // array order = stacking order (last is on top)
    { id: "bean", type: "shape", asset: "bean", name: "Bean" },
    { id: "hi", type: "text", name: "Hi", text: "Hi", font: "Shantell Sans", size: 120, weight: 800, color: "ink" },
    { id: "a1", type: "arrow", name: "Arrow", color: "accent" },
    { id: "bg", type: "photo", name: "Photo", photo: "ph1", w: 1000, h: 1250, detail: 50 },  // see studio/photo.js
  ],
  photos: { ph1: "data:image/jpeg;base64,..." },   // the pictures photo objects use
  steps: [                      // each step is a pose; playback cuts between them
    { hold: 6, states: {
      bean: { x: 500, y: 600, r: 0, s: 1, v: 0, on: true },   // v = which look
      hi:   { x: 500, y: 300, r: -4, s: 1, on: true },
      a1:   { x: 300, y: 500, x2: 420, y2: 560, on: true },
    } },
  ],
}
```

Shapes can also be inline instead of from the library: `{ type: "shape", variants: [{ name, shapes }] }`.
Projects saved from the studio (`.typera.json`) use exactly this format.
