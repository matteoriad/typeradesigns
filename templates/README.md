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

It now shows up on the home shelf and opens at `#/t/my-style`.
The quickest start is to copy `manual-motion/` and change the drawing functions.

## The contract

```js
export default {
  id: "my-style",                  // same as the folder name
  name: "My Style",                // shown on the shelf and in the studio
  blurb: "One sentence about the look.",
  kinds: ["animation", "poster"],  // chips on the shelf

  defaults: { fps: 12, arrowGrow: 3, ... },   // starting values for doc.settings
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
  fonts: ["Shantell Sans", ...],   // offered for text objects (load them in index.html)

  variantsOf(obj) {},              // list of looks for an object (drives the "Look" dropdown)
  newText() {}, newArrow() {},     // what the Text / Arrow buttons create

  // geometry: everything is drawn in "page units", 1000 wide
  pageSize(W, H) { return { w: 1000, h: 1000 * H / W }; },
  pageMatrix(W, H, doc) {},        // DOMMatrix from page units to canvas pixels

  // drawing, called in this order every frame
  drawBackground(ctx, W, H, doc, boil) {},         // canvas pixels
  drawPage(ctx, doc, boil, pageHeight) {},         // page units
  drawObject(ctx, obj, state, boil, doc) {},       // already moved/rotated/scaled to the object
  drawArrow(ctx, obj, state, boil, doc, progress) {}, // page units; state has x,y,x2,y2
  drawOverlay(ctx, W, H, doc, boil) {},            // canvas pixels (grain, vignette…)

  objectBounds(ctx, obj, state, doc) {},  // local box {x,y,w,h} used for clicking and handles
};
```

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
  ],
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
