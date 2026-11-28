# typera

Wobbly posters and little looping animations, made in the browser from templates.

Pick a template, drop parts and words on the page, nudge them into poses step by step, press play.
Export a PNG, a video (MP4/WebM) or a project file you can open again later.

## Run it

No build step. It's plain HTML + ES modules, so it needs to be served (not opened as a file):

```sh
npx serve .          # or: python3 -m http.server 8000
```

Then open the printed address. Any static host works for deploying (GitHub Pages, Hostinger, Netlify…).

## How the studio works

- **Add stuff**: click a part to drop it on the page, or drag it where you want it. Text and Arrow are at the top.
- **On the page**: click to select, drag to move. Yellow dot = size, green dot = rotate (hold ⇧ to snap). Arrows have a dot at each end.
- **Steps** (bottom): each step is a pose. *Add step* copies the one you're on; move things into their next position.
  The faint ghost is the previous step. *Hold* is how many frames a step stays on screen.
- **Play**: the animation cuts from step to step. Nothing slides; that's the look.
- **Right panel**: edit whatever is selected, or the page itself when nothing is.
  *Same in every step* copies the current pose of an object into all steps.
- **Motion** (page panel): *Snap* cuts between poses, *Smooth* glides, *Bouncy* overshoots and settles.
- **Style switcher** (top bar): open the same piece in another style.
- One step is a poster, two or more is an animation.
- Work autosaves in the browser. Undo/redo with ⌘/Ctrl Z, ⌘/Ctrl ⇧ Z.

## Layout

```
index.html            app shell
styles/brand.css      the brand: colour, type and component tokens (provisional, swap freely)
styles/studio.css     layout for the home shelf and the studio
studio/               the editor every template shares (routing, canvas, timeline, export)
templates/            one folder per style, plus index.js to register them
  _shared/            parts library (the bean & friends), drawing + text helpers, bean starters
  ikea-pop/           assembly-manual pages: boiling lines, snapping parts, red dashed arrows
  pop-art/            flat loud colour, fat outlines, halftone dots, bouncy motion
  minimal/            solid silhouettes, one accent, hairline arrows, smooth motion
  riso/               two-ink risograph zine: overprint, misregistration, grainy ink
```

Adding a new style is a new folder in `templates/`. See [templates/README.md](templates/README.md).
