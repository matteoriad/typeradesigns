// Starting points for IKEA Pop.
// Bean scenes come from the shared set; the rest are this style's own (some converted from the first prototype).

import { BEAN_STARTERS } from "../_shared/bean-starters.js";

const LEGACY = {
"Thumbs up (as in video)": (()=>{
  // thumbs-up fist, origin at centre: thumb first so the fist covers its base, cylinder cap on the right
  const fist=[
    {type:"blob",pts:[[-40,-34],[-37,-92],[-26,-104],[-12,-96],[-11,-34]]},
    {type:"rrect",x:-60,y:-50,w:108,h:100,r:30},
    {type:"ellipse",cx:48,cy:0,rx:15,ry:48},
    {type:"line",pts:[[-34,-16],[-14,-14]]}
  ];
  const body={type:"blob", pts:[[-55,-150],[-10,-185],[40,-165],[60,-100],[52,-30],[78,20],[62,85],[0,100],[-50,80],[-62,10],[-60,-80]]};
  // poses: 0 = A (both low, overlapping), 1 = B (hip + dropped), 2 = C (stacked centre), 3 = D (high centre + low left)
  return {
  section:"3.3", pageNo:"6", fps:24, arrowGrow:5,
  label:{from:[570,207],to:[690,207],text:"12"},
  tag:{x:350,y:300,text:"18"},
  caption:{x:640,y:470,lines:7,heading:"8.4"},
  parts:[
    {name:"body", poses:[[500,330,0]], shapes:[body,
      {type:"dot",x:-38,y:-92,r:6},{type:"dot",x:-14,y:-94,r:6},
      {type:"line",pts:[[-36,-64],[-24,-58],[-12,-64]]}]},
    {name:"back",  poses:[[530,405,0],[470,368,-4],[515,365,0],[528,360,-3]], shapes:fist},
    {name:"front", poses:[[440,438,-3],[520,520,0],[500,438,2],[450,515,0]], shapes:fist}
  ],
  arrows:{
    leftLong:[425,253,240,253], rightLong:[565,236,720,236],
    upFront:[372,385,394,318], downR:[585,320,585,372],
    upHip:[380,330,394,300], downRline:[585,316,592,528],
    upLow:[615,545,598,490],
    downLline:[400,324,408,500], upRline:[600,560,606,300],
    upLowL:[355,560,375,500]
  },
  steps:[
    {pose:0, arrows:["leftLong","upFront","downR"], hold:7},
    {pose:1, arrows:["rightLong","upHip","downRline"], hold:6},
    {pose:1, arrows:["rightLong","upLow"], hold:5},
    {pose:2, arrows:["rightLong","downLline","upRline"], hold:4},
    {pose:3, arrows:["leftLong","upRline","upLowL"], hold:9}
  ]};
})(),
"Dancing bean": (()=>{
  // forearm-local coords: forearm points along +y, hand sits around y≈70
  const fist=[{type:"ellipse",cx:0,cy:68,rx:15,ry:14},{type:"line",pts:[[-6,62],[6,62]]}];
  const finger=(deg,len)=>{const a=deg*Math.PI/180,d=[Math.sin(a),Math.cos(a)],n=[d[1],-d[0]],c=[0,70],w=5,L=16+len;
    const p=(s,t)=>[Math.round(c[0]+d[0]*s+n[0]*t),Math.round(c[1]+d[1]*s+n[1]*t)];
    return {type:"blob",pts:[p(4,-w),p(L,-w),p(L+5,0),p(L,w),p(4,w)]};};
  const arm=(h)=>({type:"rrect",x:-9,y:-4,w:18,h:h,r:9});
  const hands=[
    [arm(58),{type:"blob",pts:[[-14,62],[-27,57],[-29,66],[-17,74]]},{type:"blob",pts:[[-13,56],[13,56],[18,72],[10,88],[-10,88],[-18,72]]}], // 0 open
    [arm(58),...fist],                                                                                                              // 1 fist
    [arm(58),{type:"rrect",x:-5,y:66,w:10,h:36,r:5},...fist],                                                                       // 2 point
    [arm(58),finger(-18,14),finger(18,14),...fist],                                                                                 // 3 peace
    [arm(58),finger(-70,4),finger(-35,9),finger(0,11),finger(35,9),finger(70,4),{type:"ellipse",cx:0,cy:70,rx:16,ry:16}]           // 4 jazz
  ];
  // enlarge hand shapes (not the forearm) around the wrist
  const K=1.4,W=[0,62];
  const sp=([x,y])=>[Math.round(W[0]+(x-W[0])*K),Math.round(W[1]+(y-W[1])*K)];
  const big=s=>s.type==="ellipse"?{...s,cx:sp([s.cx,s.cy])[0],cy:sp([s.cx,s.cy])[1],rx:s.rx*K,ry:s.ry*K}
    :s.type==="rrect"?{...s,x:sp([s.x,s.y])[0],y:sp([s.x,s.y])[1],w:s.w*K,h:s.h*K,r:s.r*K}
    :s.pts?{...s,pts:s.pts.map(sp)}:s;
  hands.forEach(h=>{for(let i=1;i<h.length;i++)h[i]=big(h[i]);});
  const upper=[{type:"rrect",x:-10,y:-6,w:20,h:62,r:10}];
  const foot=[{type:"ellipse",cx:0,cy:0,rx:25,ry:11}];
  const faces=[
    [{type:"dot",x:-38,y:-92,r:6},{type:"dot",x:-14,y:-94,r:6},{type:"line",pts:[[-36,-64],[-24,-58],[-12,-64]]}],
    [{type:"dot",x:-38,y:-94,r:6},{type:"dot",x:-14,y:-96,r:6},{type:"ellipse",cx:-25,cy:-62,rx:7,ry:9}],
    [{type:"line",pts:[[-45,-90],[-38,-98],[-31,-90]]},{type:"line",pts:[[-21,-92],[-14,-100],[-7,-92]]},{type:"blob",pts:[[-42,-68],[-8,-70],[-18,-55],[-32,-54]]}],
    [{type:"dot",x:-38,y:-92,r:6},{type:"line",pts:[[-21,-94],[-8,-94]]},{type:"line",pts:[[-38,-66],[-24,-58],[-10,-66]]}]
  ];
  return {
  section:"3.3", pageNo:"6",
  label:{from:[540,150],to:[690,105],text:"12"},
  tag:{x:200,y:620,text:"x8"},
  caption:{x:680,y:500,lines:6,heading:"8.4"},
  parts:[
    {name:"footL", poses:[[475,442,0],[470,428,-15],[475,442,0],[470,445,-10],[462,444,-8],[475,442,0],[475,442,0],[475,442,0]], shapes:foot},
    {name:"footR", poses:[[535,442,0],[535,442,0],[540,428,15],[530,445,10],[540,444,8],[535,442,0],[535,442,0],[535,442,0]], shapes:foot},
    {name:"body", poses:[[500,330,0],[500,330,6],[500,335,-6],[500,305,0],[500,350,0],[500,330,-4],[500,330,-2],[500,330,-5]], shapes:[
      {type:"blob", pts:[[-55,-150],[-10,-185],[40,-165],[60,-100],[52,-30],[78,20],[62,85],[0,100],[-50,80],[-62,10],[-60,-80]]}
    ]},
    {name:"upperR", parent:"body", poses:[[56,-32,-20],[56,-32,-150],[56,-32,-40],[56,-32,-150],[56,-32,-95],[56,-32,-140],[56,-32,-130],[56,-32,-20]], shapes:upper},
    {name:"handR", parent:"upperR", poses:[[0,50,10,0],[0,50,-10,2],[0,50,-40,1],[0,50,-20,4],[0,50,0,1],[0,50,-40,0],[0,50,-10,0],[0,50,10,0]], variants:hands},
    {name:"face", parent:"body", poses:[[0,0,0,0],[0,0,0,2],[0,0,0,0],[0,0,0,1],[0,0,0,2],[0,0,0,3],[0,0,0,3],[0,0,0,3]], variants:faces},
    {name:"upperL", parent:"body", poses:[[-50,-28,20],[-50,-28,40],[-50,-28,40],[-50,-28,150],[-50,-28,95],[-50,-28,25],[-50,-28,25],[-50,-28,70]], shapes:upper},
    {name:"handL", parent:"upperL", poses:[[0,50,-10,0],[0,50,30,1],[0,50,10,2],[0,50,20,4],[0,50,0,1],[0,50,0,0],[0,50,0,0],[0,50,110,3]], variants:hands}
  ],
  arrows:{
    pointUp:[645,235,715,150], pointDown:[350,410,275,480],
    upL:[290,330,290,190], upR:[710,330,710,190],
    outL:[330,300,200,300], outR:[670,300,800,300],
    waveR:[620,150,720,150], waveL:[720,165,620,165]
  },
  steps:[
    {pose:0, arrows:[], hold:3},
    {pose:1, arrows:["pointUp"], hold:4},
    {pose:2, arrows:["pointDown"], hold:4},
    {pose:1, arrows:["pointUp"], hold:3},
    {pose:2, arrows:["pointDown"], hold:3},
    {pose:3, arrows:["upL","upR"], hold:4},
    {pose:4, arrows:["outL","outR"], hold:3},
    {pose:3, arrows:["upL","upR"], hold:3},
    {pose:4, arrows:["outL","outR"], hold:3},
    {pose:5, arrows:["waveR"], hold:2},
    {pose:6, arrows:["waveL"], hold:2},
    {pose:5, arrows:["waveR"], hold:2},
    {pose:6, arrows:["waveL"], hold:2},
    {pose:7, arrows:[], hold:5},
    {pose:0, arrows:[], hold:2}
  ]};
})(),
"Moka pot": {
  section:"2.1", pageNo:"4",
  label:{from:[580,170],to:[720,170],text:"03"},
  tag:{x:330,y:300,text:"07"},
  caption:{x:660,y:480,lines:6,heading:"2.1"},
  parts:[
    {name:"funnel", poses:[[470,400,0],[470,505,0]], shapes:[
      {type:"poly",closed:true,pts:[[-52,-40],[52,-40],[44,0],[-44,0]]},
      {type:"rrect",x:-9,y:0,w:18,h:70,r:6},
      {type:"line",pts:[[-56,-40],[56,-40]]}
    ]},
    {name:"base", poses:[[470,620,0]], shapes:[
      {type:"poly",closed:true,pts:[[-85,0],[85,0],[65,-140],[-65,-140]]},
      {type:"line",pts:[[0,0],[0,-140]]},
      {type:"dot",x:40,y:-80,r:5}
    ]},
    {name:"top", poses:[[470,290,0],[470,480,0],[470,480,0]], shapes:[
      {type:"poly",closed:true,pts:[[-62,0],[62,0],[78,-150],[-78,-150]]},
      {type:"line",pts:[[0,0],[0,-150]]},
      {type:"poly",closed:true,pts:[[-78,-150],[-112,-170],[-70,-176]]},
      {type:"poly",closed:true,pts:[[-84,-180],[84,-180],[78,-150],[-78,-150]]},
      {type:"rrect",x:-14,y:-198,w:28,h:18,r:8},
      {type:"blob",fill:false,pts:[[78,-140],[130,-130],[132,-50],[66,-35]]}
    ]}
  ],
  arrows:{
    funnelDown:[640,330,640,470], topDown:[640,150,640,320],
    sideIn:[300,420,400,450], steam1:[360,270,360,150], twist:[300,330,390,300]
  },
  steps:[
    {pose:{funnel:0,top:0}, arrows:["funnelDown"], hold:5},
    {pose:{funnel:1,top:0}, arrows:["sideIn"], hold:4},
    {pose:{funnel:1,top:0}, arrows:["topDown"], hold:5},
    {pose:{funnel:1,top:1}, arrows:["twist"], hold:4},
    {pose:{funnel:1,top:2}, arrows:["steam1"], hold:6},
    {pose:{funnel:1,top:2}, arrows:[], hold:3}
  ]
},
"Three-leg stool": {
  section:"1.2", pageNo:"2",
  label:{from:[650,300],to:[780,300],text:"A"},
  tag:{x:300,y:250,text:"x3"},
  caption:{x:120,y:500,lines:5,heading:"1.2"},
  parts:[
    {name:"leg1", poses:[[260,430,-35],[430,340,10]], shapes:[{type:"rrect",x:-11,y:0,w:22,h:230,r:10}]},
    {name:"leg2", poses:[[760,420,35],[570,340,-10]], shapes:[{type:"rrect",x:-11,y:0,w:22,h:230,r:10}]},
    {name:"leg3", poses:[[560,600,90],[500,350,0]], shapes:[{type:"rrect",x:-11,y:0,w:22,h:240,r:10}]},
    {name:"seat", poses:[[500,330,0]], shapes:[
      {type:"ellipse",cx:0,cy:12,rx:150,ry:42},
      {type:"ellipse",cx:0,cy:0,rx:150,ry:42},
      {type:"ellipse",cx:0,cy:0,rx:14,ry:5,fill:false}
    ]}
  ],
  arrows:{
    a1:[290,520,390,430], a2:[830,330,680,330], a3:[650,620,560,520], twist:[700,230,600,250]
  },
  steps:[
    {pose:{leg1:0,leg2:0,leg3:0}, arrows:["a1"], hold:4},
    {pose:{leg1:1,leg2:0,leg3:0}, arrows:["a2"], hold:4},
    {pose:{leg1:1,leg2:1,leg3:0}, arrows:["a3"], hold:4},
    {pose:{leg1:1,leg2:1,leg3:1}, arrows:["twist"], hold:5},
    {pose:{leg1:1,leg2:1,leg3:1}, arrows:[], hold:4}
  ]
}
};

// ---------- legacy scene -> editable document ----------
function convertLegacy(p, name, kind = "animation") {
  const objects = [], byName = {};
  p.parts.forEach(pt => byName[pt.name] = pt);
  for (const pt of p.parts) {
    objects.push({
      id: pt.name, type: "shape", name: pt.name[0].toUpperCase() + pt.name.slice(1),
      variants: pt.variants ? pt.variants.map((s, i) => ({ name: "Look " + (i + 1), shapes: s })) : [{ name: "Default", shapes: pt.shapes }],
    });
  }
  if (p.label) objects.push({ id: "label", type: "shape", asset: "leader", name: "Pointer label", label: p.label.text });
  if (p.tag) objects.push({ id: "tag", type: "text", name: "Number", text: p.tag.text, font: "Space Mono", size: 16, weight: 400, color: "ink", align: "left" });
  if (p.caption) objects.push({ id: "caption", type: "shape", asset: "caption", name: "Caption block", heading: p.caption.heading, lines: p.caption.lines });
  for (const a of Object.keys(p.arrows || {})) objects.push({ id: "arrow-" + a, type: "arrow", name: "Arrow " + a, color: "accent" });

  const steps = p.steps.map(step => {
    const poseOf = pt => {
      const i = typeof step.pose === "number" ? step.pose : ((step.pose && step.pose[pt.name] !== undefined) ? step.pose[pt.name] : 0);
      return pt.poses[Math.max(0, Math.min(i, pt.poses.length - 1))];
    };
    const abs = pt => {
      const q = poseOf(pt);
      if (!pt.parent || !byName[pt.parent]) return { x: q[0], y: q[1], r: q[2] || 0 };
      const P = abs(byName[pt.parent]), a = P.r * Math.PI / 180;
      return { x: P.x + q[0] * Math.cos(a) - q[1] * Math.sin(a), y: P.y + q[0] * Math.sin(a) + q[1] * Math.cos(a), r: P.r + (q[2] || 0) };
    };
    const states = {};
    for (const pt of p.parts) { const A = abs(pt); states[pt.name] = { x: A.x, y: A.y, r: A.r, s: 1, v: poseOf(pt)[3] || 0, on: true }; }
    if (p.label) states.label = { x: p.label.from[0], y: p.label.from[1], r: 0, s: 1, on: true };
    if (p.tag) states.tag = { x: p.tag.x, y: p.tag.y, r: 0, s: 1, on: true };
    if (p.caption) states.caption = { x: p.caption.x, y: p.caption.y, r: 0, s: 1, on: true };
    for (const [a, c] of Object.entries(p.arrows || {}))
      states["arrow-" + a] = { x: c[0], y: c[1], x2: c[2], y2: c[3], on: (step.arrows || []).includes(a) };
    return { hold: step.hold || 3, states };
  });
  return {
    name, kind, format: "4:3",
    settings: { fps: p.fps || 12, arrowGrow: p.arrowGrow || 2, section: p.section || "", pageNo: p.pageNo || "" },
    objects, steps,
  };
}

// ---------- typography starters ----------
const txt = (id, text, font, size, extra = {}) => ({ id, type: "text", name: text.replace(/\n/g, " "), text, font, size, weight: 400, color: "ink", align: "center", style: "fill", spacing: 0, ...extra });
const S = (x, y, r = 0, s = 1, extra = {}) => ({ x, y, r, s, v: 0, on: true, ...extra });

const poster = {
  name: "Poster: How to do nothing", kind: "poster", format: "4:5",
  settings: { screenLook: false, section: "1.0", pageNo: "1", fps: 12 },
  objects: [
    txt("howto", "HOW TO", "Archivo Black", 110, { spacing: 8 }),
    txt("nothing", "do\nnothing", "Shantell Sans", 230, { weight: 800, color: "accent" }),
    { id: "bean", type: "shape", asset: "bean", name: "Bean" },
    { id: "arrow1", type: "arrow", name: "Arrow", color: "ink" },
    { id: "caption", type: "shape", asset: "caption", name: "Caption block", heading: "1.1", lines: 5 },
    txt("fig", "fig. 1 — lie down, stay there", "Space Mono", 22, { align: "left" }),
  ],
  steps: [{ hold: 12, states: {
    howto: S(500, 250), nothing: S(500, 560, -3),
    bean: S(330, 960, 74, 1.4, { v: 2 }),
    arrow1: { x: 690, y: 790, x2: 540, y2: 900, on: true },
    caption: S(640, 1010), fig: S(110, 1110),
  } }],
};

const jumpy = {
  name: "Jumpy type", kind: "animation", format: "4:5",
  settings: { fps: 12, arrowGrow: 3, section: "2.4", pageNo: "9" },
  objects: [
    txt("make", "MAKE", "Archivo Black", 150),
    txt("it", "it", "Shantell Sans", 210, { weight: 800, color: "accent" }),
    txt("wobble", "WOBBLE", "Archivo Black", 150, { style: "outline" }),
    { id: "a1", type: "arrow", name: "Arrow 1", color: "accent" },
    { id: "a2", type: "arrow", name: "Arrow 2", color: "accent" },
    { id: "a3", type: "arrow", name: "Arrow 3", color: "accent" },
  ],
  steps: [
    { hold: 5, states: { make: S(500, 380), it: S(500, 600), wobble: S(500, 840), a1: { x: 250, y: 330, x2: 250, y2: 210, on: true }, a2: { x: 780, y: 600, x2: 660, y2: 600, on: false }, a3: { x: 500, y: 1000, x2: 500, y2: 940, on: false } } },
    { hold: 4, states: { make: S(380, 300, -7), it: S(690, 560, 9, 1.3), wobble: S(520, 860, 3), a1: { x: 250, y: 330, x2: 250, y2: 210, on: false }, a2: { x: 820, y: 700, x2: 600, y2: 640, on: true }, a3: { x: 500, y: 1000, x2: 500, y2: 940, on: false } } },
    { hold: 4, states: { make: S(610, 410, 5, 1.1), it: S(320, 620, -12, 1.5), wobble: S(480, 820, -3, 1.05), a1: { x: 250, y: 330, x2: 250, y2: 210, on: false }, a2: { x: 820, y: 700, x2: 600, y2: 640, on: false }, a3: { x: 720, y: 1040, x2: 620, y2: 940, on: true } } },
    { hold: 6, states: { make: S(500, 300), it: S(500, 560, 0, 2), wobble: S(500, 880, 0, 1.12), a1: { x: 180, y: 640, x2: 180, y2: 480, on: true }, a2: { x: 820, y: 480, x2: 820, y2: 640, on: true }, a3: { x: 720, y: 1040, x2: 620, y2: 940, on: false } } },
  ],
};

// the shared bean scenes, with manual-page extras on the thumbs-up one
const clone = (o) => JSON.parse(JSON.stringify(o));
const bean = BEAN_STARTERS.map(clone);
const thumbs = bean.find(b => b.id === "bean-thumbs");
thumbs.objects.push(
  { id: "label", type: "shape", asset: "leader", name: "Pointer label", label: "12" },
  { id: "caption", type: "shape", asset: "caption", name: "Caption block", heading: "8.4", lines: 7 },
  { id: "tag", type: "text", name: "Number", text: "18", font: "Space Mono", size: 16, weight: 400, color: "ink", align: "left" },
);
for (const st of thumbs.steps) Object.assign(st.states, {
  label: { x: 570, y: 207, r: 0, s: 1, on: true },
  caption: { x: 640, y: 470, r: 0, s: 1, on: true },
  tag: { x: 350, y: 300, r: 0, s: 1, on: true },
});
Object.assign(thumbs.settings, { section: "3.3", pageNo: "6" });

export const STARTERS = [
  thumbs,
  ...bean.filter(b => b !== thumbs),
  { id: "jumpy", ...jumpy },
  { id: "poster", ...poster },
  { id: "dance", ...convertLegacy(LEGACY["Dancing bean"], "Dancing bean (jointed)") },
  { id: "moka", ...convertLegacy(LEGACY["Moka pot"], "Moka pot") },
  { id: "stool", ...convertLegacy(LEGACY["Three-leg stool"], "Three-leg stool") },
  { id: "blank", name: "Blank page", kind: "animation", format: "4:5", settings: {}, objects: [], steps: [{ hold: 6, states: {} }] },
];
