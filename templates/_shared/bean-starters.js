// Bean starters: little scenes starring the bean, usable by every style.
// They only use shared parts (bean, hand, thumbs, ball, star, heart, sparkle), text and arrows,
// and leave fonts/colours unset so each style dresses them its own way.

const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });
const off = (x = 500, y = 500) => ({ x, y, r: 0, s: 1, v: 0, on: false });
const A = (x, y, x2, y2, on = true) => ({ x, y, x2, y2, on });
const shape = (id, asset, name, extra = {}) => ({ id, type: "shape", asset, name, ...extra });
const text = (id, t, size, extra = {}) => ({ id, type: "text", name: t.replace(/\n/g, " "), text: t, size, weight: 800, align: "center", style: "fill", spacing: 0, ...extra });
const arrow = (id, name = "Arrow") => ({ id, type: "arrow", name });

// ---- 1. hej: the bean waves hello ----
const hej = {
  id: "bean-hej", name: "Bean says hej", kind: "animation", format: "4:5",
  settings: {},
  objects: [shape("bean", "bean", "Bean"), shape("hand", "hand", "Hand"), text("hej", "hej!", 210), shape("spark", "sparkle", "Sparkle"), arrow("wR", "Wave right"), arrow("wL", "Wave left")],
  steps: [
    { hold: 4, states: { bean: S(470, 760, 0, 1.6), hand: S(675, 600, -25, 1.6), hej: off(500, 300), spark: off(800, 430), wR: A(690, 430, 790, 400), wL: A(800, 440, 700, 450, false) } },
    { hold: 3, states: { bean: S(470, 760, 3, 1.6, { v: 2 }), hand: S(690, 585, 18, 1.6), hej: S(500, 300, -5, .9), spark: off(800, 430), wR: A(690, 430, 790, 400, false), wL: A(800, 440, 700, 450) } },
    { hold: 3, states: { bean: S(470, 760, -2, 1.6, { v: 2 }), hand: S(675, 600, -25, 1.6), hej: S(500, 300, 3, 1), spark: off(800, 430), wR: A(690, 430, 790, 400), wL: A(800, 440, 700, 450, false) } },
    { hold: 3, states: { bean: S(470, 760, 3, 1.6, { v: 3 }), hand: S(690, 585, 18, 1.6), hej: S(500, 300, -2, 1.1), spark: S(810, 420, 10, .9), wR: A(690, 430, 790, 400, false), wL: A(800, 440, 700, 450) } },
    { hold: 6, states: { bean: S(470, 760, 0, 1.6, { v: 3 }), hand: S(680, 590, 0, 1.6, { v: 3 }), hej: S(500, 300, 0, 1), spark: S(810, 420, 30, 1.1), wR: A(690, 430, 790, 400, false), wL: A(800, 440, 700, 450, false) } },
  ],
};

// ---- 2. thumbs: the two-fists shuffle (the original clip's moves) ----
const thumbs = {
  id: "bean-thumbs", name: "Thumbs up shuffle", kind: "animation", format: "4:3",
  settings: { fps: 24, arrowGrow: 5 },
  objects: [
    shape("bean", "bean", "Bean"), shape("back", "thumbs", "Back fist"), shape("front", "thumbs", "Front fist"),
    ...["leftLong", "rightLong", "upFront", "downR", "upHip", "downRline", "upLow", "downLline", "upRline", "upLowL"].map(a => arrow("arrow-" + a, "Arrow " + a)),
  ],
  steps: (() => {
    const back = [[530, 405, 0], [470, 368, -4], [515, 365, 0], [528, 360, -3]];
    const front = [[440, 438, -3], [520, 520, 0], [500, 438, 2], [450, 515, 0]];
    const arrows = {
      leftLong: [425, 253, 240, 253], rightLong: [565, 236, 720, 236], upFront: [372, 385, 394, 318], downR: [585, 320, 585, 372],
      upHip: [380, 330, 394, 300], downRline: [585, 316, 592, 528], upLow: [615, 545, 598, 490],
      downLline: [400, 324, 408, 500], upRline: [600, 560, 606, 300], upLowL: [355, 560, 375, 500],
    };
    const plan = [
      [0, 7, ["leftLong", "upFront", "downR"]], [1, 6, ["rightLong", "upHip", "downRline"]], [1, 5, ["rightLong", "upLow"]],
      [2, 4, ["rightLong", "downLline", "upRline"]], [3, 9, ["leftLong", "upRline", "upLowL"]],
    ];
    return plan.map(([p, hold, on]) => {
      const states = { bean: S(500, 330), back: S(...back[p]), front: S(...front[p]) };
      for (const [k, c] of Object.entries(arrows)) states["arrow-" + k] = A(...c, on.includes(k));
      return { hold, states };
    });
  })(),
};

// ---- 3. jazz: hands do a little routine ----
const jazz = {
  id: "bean-jazz", name: "Bean jazz hands", kind: "animation", format: "4:5",
  settings: {},
  objects: [
    shape("star1", "star", "Star"), shape("star2", "star", "Star 2"), shape("heart", "heart", "Heart"),
    shape("bean", "bean", "Bean"), shape("handL", "hand", "Left hand"), shape("handR", "hand", "Right hand"),
    arrow("upL", "Up left"), arrow("upR", "Up right"), arrow("diag", "Point"),
  ],
  steps: [
    { hold: 4, states: { star1: S(200, 330, -10, .8), star2: S(810, 290, 12, .65), heart: off(500, 300), bean: S(500, 760, 0, 1.5, { v: 1 }), handL: S(290, 570, -22, 1.5, { v: 4 }), handR: S(710, 570, 22, 1.5, { v: 4 }), upL: A(160, 760, 160, 600), upR: A(840, 760, 840, 600), diag: A(0, 0, 0, 0, false) } },
    { hold: 3, states: { star1: off(200, 330), star2: off(810, 290), heart: off(500, 300), bean: S(500, 790, -4, 1.45, { v: 2 }), handL: S(320, 830, 0, 1.5, { v: 1 }), handR: S(680, 830, 0, 1.5, { v: 1 }), upL: A(160, 760, 160, 600, false), upR: A(840, 760, 840, 600, false), diag: A(0, 0, 0, 0, false) } },
    { hold: 4, states: { star1: off(200, 330), star2: off(810, 290), heart: S(500, 270, -8, 1), bean: S(500, 760, 5, 1.5), handL: S(290, 850, 180, 1.5, { v: 2 }), handR: S(720, 430, 18, 1.5, { v: 2 }), upL: A(160, 760, 160, 600, false), upR: A(160, 760, 160, 600, false), diag: A(820, 520, 880, 380) } },
    { hold: 4, states: { star1: off(200, 330), star2: off(810, 290), heart: S(500, 270, 8, 1.15), bean: S(500, 760, -5, 1.5), handL: S(280, 430, -18, 1.5, { v: 2 }), handR: S(710, 850, 180, 1.5, { v: 2 }), upL: A(160, 760, 160, 600, false), upR: A(840, 760, 840, 600, false), diag: A(180, 520, 120, 380) } },
    { hold: 6, states: { star1: S(200, 330, 10, .9), star2: S(810, 290, -8, .75), heart: off(500, 270), bean: S(500, 760, 0, 1.5, { v: 3 }), handL: S(300, 580, -15, 1.5, { v: 3 }), handR: S(700, 580, 15, 1.5, { v: 3 }), upL: A(160, 760, 160, 600, false), upR: A(840, 760, 840, 600, false), diag: A(0, 0, 0, 0, false) } },
  ],
};

// ---- 4. ball: the bean watches a ball go round ----
const ballPath = [[640, 640], [730, 400], [520, 230], [330, 400], [640, 640]];
const ball = {
  id: "bean-ball", name: "Bean & ball", kind: "animation", format: "4:5",
  settings: {},
  objects: [shape("bean", "bean", "Bean"), shape("ball", "ball", "Ball"), arrow("next", "Next")],
  steps: ballPath.slice(0, 4).map(([x, y], i) => {
    const [nx, ny] = ballPath[i + 1];
    const mx = x + (nx - x) * .25, my = y + (ny - y) * .25, ex = x + (nx - x) * .65, ey = y + (ny - y) * .65;
    return { hold: 5, states: {
      bean: S(430, 860, [6, 2, -3, -6][i], 1.5, { v: [1, 2, 0, 3][i] }),
      ball: S(x, y, i * 40, 1.2),
      next: A(mx, my, ex, ey),
    } };
  }),
};

// ---- 5. poster: bean there ----
const poster = {
  id: "bean-poster", name: "Poster: Bean there", kind: "poster", format: "4:5",
  settings: {},
  objects: [
    text("title", "bean\nthere.", 230), shape("spark1", "sparkle", "Sparkle"), shape("spark2", "sparkle", "Sparkle 2"),
    shape("bean", "bean", "Bean"), shape("thumb", "thumbs", "Thumbs up"), text("sub", "done that, too", 40, { weight: 400 }),
  ],
  steps: [{ hold: 12, states: {
    title: S(500, 330, -3), spark1: S(240, 700, 0, .8), spark2: S(820, 560, 20, 1),
    bean: S(480, 860, -6, 1.7, { v: 2 }), thumb: S(700, 830, 8, 1.3), sub: S(500, 1130),
  } }],
};

export const BEAN_STARTERS = [hej, thumbs, jazz, ball, poster];
