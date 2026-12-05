/* Diorama isométrico de red eléctrica (Three.js, MIT). Obra propia: representación ilustrativa.
   Uso: import { mountGrid3D } from "./grid3d.js"; mountGrid3D(contenedor);
   Requiere un importmap con "three". Ver red-3d.html. */
import {
  Scene, OrthographicCamera, WebGLRenderer, Group, Mesh, InstancedMesh, BoxGeometry, CylinderGeometry,
  SphereGeometry, ConeGeometry, PlaneGeometry, RingGeometry, ExtrudeGeometry, Shape, BufferGeometry,
  BufferAttribute, MeshLambertMaterial, MeshBasicMaterial, LineBasicMaterial, LineSegments, EdgesGeometry,
  HemisphereLight, DirectionalLight, Color, Vector3, Vector2, Matrix4, Quaternion, Object3D, Raycaster,
  CanvasTexture, Box3, SRGBColorSpace, NoToneMapping, PCFSoftShadowMap, TubeGeometry, CatmullRomCurve3
} from "three";

const C = {
  dark: 0x0a1f17, green: 0x123b2c, lime: 0xc6f45a, cream: 0xe6dab9, creamD: 0xd3c49d, roof: 0x1d4a38,
  door: 0x1f5a43, concrete: 0xc9c5b8, steel: 0x76837b, steelD: 0x56635c, white: 0xf1f1ea, insul: 0xe3e6df,
  cable: 0x2a3630, terrain: 0xb4c3a3, side: 0x8ea07f, plinth: 0x0e2a20, panel: 0x2e4757, orange: 0xe58a3a, grid: 0x7f9370
};
const PI = Math.PI;

/* ---------- helpers de geometría ---------- */
const mats = new Map();
const mat = (hex) => { let m = mats.get(hex); if (!m) { m = new MeshLambertMaterial({ color: hex }); mats.set(hex, m); } return m; };
const geos = new Map();
const boxG = (w, h, d) => { const k = "b" + w + "," + h + "," + d; let g = geos.get(k); if (!g) { g = new BoxGeometry(w, h, d); geos.set(k, g); } return g; };
const cylG = (rt, rb, h, s) => { const k = "c" + rt + "," + rb + "," + h + "," + s; let g = geos.get(k); if (!g) { g = new CylinderGeometry(rt, rb, h, s); geos.set(k, g); } return g; };
function box(w, h, d, hex, x = 0, y = 0, z = 0, cast = true) {
  const m = new Mesh(boxG(w, h, d), mat(hex)); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m;
}
function cyl(rt, rb, h, hex, x = 0, y = 0, z = 0, seg = 10) {
  const m = new Mesh(cylG(rt, rb, h, seg), mat(hex)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
/* viga entre dos puntos como caja delgada (para celosías) */
const UP = new Vector3(0, 1, 0);
function beamGeo(a, b, t) {
  const dir = new Vector3().subVectors(b, a); const len = dir.length();
  const g = new BoxGeometry(t, len, t);
  g.applyMatrix4(new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(UP, dir.normalize()), new Vector3(1, 1, 1)));
  return g;
}
function mergeGeos(list) {
  let n = 0; const parts = list.map((g) => { const ng = g.index ? g.toNonIndexed() : g; n += ng.attributes.position.count; return ng; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  parts.forEach((g) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
  const m = new BufferGeometry(); m.setAttribute("position", new BufferAttribute(pos, 3)); m.setAttribute("normal", new BufferAttribute(nor, 3)); return m;
}

/* ---------- piezas ---------- */
function bushing(h, hex = C.insul) {
  const g = new Group(); g.add(cyl(0.09, 0.12, h, hex, 0, h / 2, 0, 8));
  for (let i = 1; i <= 3; i++) g.add(cyl(0.2, 0.2, 0.06, hex, 0, h * (i / 4.2) + 0.1, 0, 8));
  return g;
}
function doorsOn(g, w, d, y0, n, dh = 2.0) {
  for (let i = 0; i < n; i++) {
    const x = (w / (n + 1)) * (i + 1) - w / 2;
    g.add(box(1.15, dh, 0.1, C.door, x, y0 + dh / 2, d / 2 + 0.05));
    g.add(box(1.3, 0.1, 0.12, C.lime, x, y0 + dh + 0.06, d / 2 + 0.05));
    g.add(box(1.5, 0.18, 0.7, C.concrete, x, y0 + 0.09, d / 2 + 0.4));
  }
}
function vent(g, x, y, z, faceX) {
  const grp = new Group(); grp.add(box(0.1, 0.8, 1.1, C.steelD, 0, 0, 0, false));
  for (let i = -1; i <= 1; i++) grp.add(box(0.14, 0.07, 1.0, C.creamD, 0.02, i * 0.22, 0, false));
  if (!faceX) grp.rotation.y = PI / 2; grp.position.set(x, y, z); g.add(grp);
}
function splitAC(g, x, y, z) {
  g.add(box(0.12, 0.36, 1.0, C.white, x, y, z, false)); g.add(box(0.14, 0.05, 0.9, C.concrete, x + 0.01, y - 0.06, z, false));
}
function outdoorAC(g, x, z) {
  g.add(box(0.5, 0.75, 0.95, C.white, x, 0.7, z)); const f = cyl(0.3, 0.3, 0.06, C.steelD, x + 0.27, 0.78, z, 14); f.rotation.z = PI / 2; g.add(f);
}
function eHouse(o) {
  const g = new Group(), { w, d, h } = o, y0 = 0.3;
  g.add(box(w + 0.5, 0.3, d + 0.5, C.concrete, 0, 0.15, 0));
  g.add(box(w, h, d, o.body || C.cream, 0, y0 + h / 2, 0));
  g.add(box(w + 0.05, 0.12, d + 0.05, C.lime, 0, y0 + h - 0.45, 0, false));
  const roof = box(w + 0.5, 0.28, d + 0.5, C.roof, 0, y0 + h + 0.14, 0); roof.rotation.z = -0.025; g.add(roof);
  doorsOn(g, w, d, y0, o.doors || 1);
  vent(g, w / 2 + 0.03, y0 + h - 1.3, -d / 4, true); if (w > 5) vent(g, w / 2 + 0.03, y0 + h - 1.3, d / 4, true);
  if (o.ac) { splitAC(g, w / 2 + 0.07, y0 + h - 0.95, d / 2 - 0.9); outdoorAC(g, w / 2 + 0.7, d / 2 - 1.0); }
  if (w > 5) vent(g, -w / 2 + 1.4, y0 + h - 1.2, d / 2 + 0.03, false);
  g.userData.top = y0 + h + 0.28; g.userData.size = { w, d, h }; return g;
}
function transformer() {
  const g = new Group();
  g.add(box(4.2, 0.3, 3.2, C.concrete, 0, 0.15, 0));
  g.add(box(3.0, 2.0, 2.0, C.steelD, 0, 1.3, 0));
  g.add(box(3.2, 0.2, 2.2, C.steel, 0, 2.4, 0));
  const tank = cyl(0.38, 0.38, 2.6, C.steel, 0, 2.95, -0.2, 12); tank.rotation.z = PI / 2; g.add(tank);
  for (let i = 0; i < 6; i++) g.add(box(0.12, 1.5, 1.4, C.steel, 1.6, 1.25, -1.0 + i * 0.4));
  const hv = [], lv = [];
  [-0.7, 0.7].forEach((x) => { const b = bushing(1.5); b.position.set(x, 2.5, 0.4); g.add(b); hv.push(new Vector3(x, 4.05, 0.4)); });
  [-0.7, 0.7].forEach((x) => { const b = bushing(0.9); b.position.set(x, 2.5, -0.55); g.add(b); lv.push(new Vector3(x, 3.45, -0.55)); });
  g.userData.hv = hv; g.userData.lv = lv; return g;
}
function bess() {
  const g = new Group(), w = 6.6, d = 2.6, h = 2.6, y0 = 0.3;
  g.add(box(w + 0.4, 0.3, d + 0.4, C.concrete, 0, 0.15, 0));
  g.add(box(w, 0.12, d, C.white, 0, y0 + 0.06, 0));
  g.add(box(w, 0.12, d, C.white, 0, y0 + h - 0.06, 0));
  g.add(box(w, h, 0.12, C.white, 0, y0 + h / 2, -d / 2 + 0.06));
  g.add(box(0.12, h, d, C.white, -w / 2 + 0.06, y0 + h / 2, 0));
  g.add(box(0.12, h, d, C.white, w / 2 - 0.06, y0 + h / 2, 0));
  g.add(box(w + 0.02, 0.2, d + 0.02, C.lime, 0, y0 + 0.4, 0, false));
  g.add(box(w - 0.3, h - 0.3, d - 0.5, 0x2b3732, 0, y0 + h / 2, -0.1, false));
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.75 + i * ((w - 1.5) / 5);
    g.add(box(0.8, 2.1, 1.3, C.steelD, x, y0 + 1.35, 0.0));
    g.add(box(0.7, 0.07, 0.06, C.lime, x, y0 + 2.0, 0.68, false));
    g.add(box(0.7, 0.07, 0.06, C.orange, x, y0 + 1.5, 0.68, false));
  }
  [-1, 1].forEach((s) => {
    const pv = new Group(); pv.add(box(w / 2 - 0.1, h - 0.1, 0.1, C.white, -s * (w / 4 - 0.05), 0, 0));
    pv.position.set(s * (w / 2 - 0.05), y0 + h / 2, d / 2); pv.rotation.y = s * 1.7; g.add(pv);
  });
  const b = bushing(0.9); b.position.set(w / 2 - 0.9, y0 + h + 0.0, -0.5); g.add(b);
  g.userData.top = new Vector3(w / 2 - 0.9, y0 + h + 0.9, -0.5); g.userData.size = { w, d, h }; return g;
}
function dataCenter() {
  const g = eHouse({ w: 6.4, d: 4.2, h: 3.0, doors: 2, ac: true });
  [-1.6, 1.6].forEach((x) => { g.add(box(1.5, 0.5, 1.5, C.steel, x, 3.6, 0.2)); const f = cyl(0.5, 0.5, 0.06, C.steelD, x, 3.88, 0.2, 14); g.add(f); });
  const b = bushing(0.8); b.position.set(-2.8, 3.58, -1.2); g.add(b); g.userData.entry = new Vector3(-2.8, 4.38, -1.2); return g;
}
function mainSub() {
  const g = eHouse({ w: 9.4, d: 5.4, h: 3.3, doors: 3, ac: true });
  const lvIn = [], out = [];
  [-0.7, 0.7].forEach((x) => { const b = bushing(0.9); b.position.set(x, 3.58, -1.9); g.add(b); lvIn.push(new Vector3(x, 4.38, -1.9)); });
  [0.2, 1.8].forEach((z) => { const b = bushing(0.9); b.position.set(3.6, 3.58, z); g.add(b); out.push(new Vector3(3.6, 4.38, z)); });
  const bw = bushing(0.8); bw.position.set(-4.2, 3.58, 0.4); g.add(bw);
  g.userData.lvIn = lvIn; g.userData.out = out; g.userData.west = new Vector3(-4.2, 4.38, 0.4); return g;
}
/* pilón sencillo: fuste cónico, 2 brazos y 2 aisladores */
let pylonGeo = null;
function pylonGeometry(H) {
  const parts = [], y1 = H * 0.7, y2 = H * 0.88, h1 = 3.0, h2 = 2.1;
  const mast = new CylinderGeometry(0.26, 0.72, H, 6); mast.translate(0, H / 2, 0); parts.push(mast);
  const cap = new ConeGeometry(0.3, 0.9, 6); cap.translate(0, H + 0.45, 0); parts.push(cap);
  const arm = (y, half) => { const g = new BoxGeometry(half * 2, 0.24, 0.3); g.translate(0, y, 0); return g; };
  parts.push(arm(y1, h1), arm(y2, h2));
  [[y1, h1], [y2, h2]].forEach(([y, hf]) => [-1, 1].forEach((sx) => parts.push(beamGeo(new Vector3(sx * 0.2, y - 1.3, 0), new Vector3(sx * (hf - 0.2), y, 0), 0.13))));
  return { geo: mergeGeos(parts), y1, y2, h1, h2, H };
}
function tower(H, yaw) {
  const g = new Group();
  pylonGeo = pylonGeo && pylonGeo.H === H ? pylonGeo : pylonGeometry(H);
  const pg = pylonGeo, m = new Mesh(pg.geo, mat(C.steel)); m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.add(box(3.4, 0.3, 3.4, C.concrete, 0, 0.15, 0));
  const loc = [new Vector3(-pg.h1, pg.y1 - 0.85, 0), new Vector3(pg.h2, pg.y2 - 0.85, 0)];
  loc.forEach((p) => g.add(cyl(0.1, 0.1, 0.85, C.insul, p.x, p.y + 0.425, 0, 6)));
  g.rotation.y = yaw; g.userData.anchors = loc; return g;
}
function windTurbine() {
  const g = new Group(), H = 10;
  g.add(cyl(0.2, 0.42, H, C.white, 0, H / 2, 0, 10));
  g.add(box(1.4, 0.7, 0.7, C.white, 0, H + 0.2, 0.1));
  const rotor = new Group(); rotor.position.set(0, H + 0.2, 0.75); g.add(rotor);
  rotor.add(new Mesh(new SphereGeometry(0.38, 10, 8), mat(C.lime)));
  for (let i = 0; i < 3; i++) { const bl = new Group(); const b = box(0.28, 4.2, 0.08, C.white, 0, 2.3, 0.0, true); bl.add(b); bl.rotation.z = (i * 2 * PI) / 3; rotor.add(bl); }
  g.userData.rotor = rotor; g.userData.top = new Vector3(0, 2.2, 0); return g;
}
function solarField() {
  const g = new Group();
  g.add(box(9.4, 0.2, 6.2, C.concrete, 0, 0.1, 0, false));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const p = new Group(); p.position.set(-3.5 + c * 2.35, 0.9, -1.5 + r * 3.0);
    const pan = box(2.1, 0.07, 2.2, C.panel, 0, 0, 0); pan.rotation.x = -0.55; p.add(pan);
    const fr = box(2.14, 0.05, 0.06, C.steel, 0, 0.0, 0.0, false); fr.position.set(0, 0.0, 0); p.add(fr);
    p.add(box(0.1, 0.8, 0.1, C.steelD, 0, -0.45, 0.2, false)); g.add(p);
  }
  return g;
}

/* ---------- cables ---------- */
function catenary(a, b, sag, n = 28) {
  const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = Math.max(sag, 0.05), A = (L * L) / (8 * k);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = (t - 0.5) * L;
    const drop = A * (Math.cosh(L / (2 * A)) - Math.cosh(u / A));
    pts.push(new Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - drop, a.z + (b.z - a.z) * t));
  }
  return pts;
}
function makeCable(pts, radius) {
  const geo = new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 5, false);
  const m = new Mesh(geo, mat(C.cable)); m.castShadow = false; m.receiveShadow = false; return m;
}
function tableOf(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
const _p = new Vector3();
function sampleTable(tb, u, out) {
  const d = u * tb.len; let lo = 0, hi = tb.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (tb.cum[mid] < d) lo = mid; else hi = mid; }
  const span = tb.cum[hi] - tb.cum[lo] || 1, f = (d - tb.cum[lo]) / span;
  return out.copy(tb.pts[lo]).lerp(tb.pts[hi], f);
}

/* ---------- montaje ---------- */
export function mountGrid3D(el, opts = {}) {
  const card = opts.card || null;
  const canvasHost = el.querySelector("[data-g3d-canvas]") || el;
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("WebGL no disponible");

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = "grid3d-canvas"; cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", opts.label || "Diorama isométrico de una red eléctrica: generación solar y eólica, tres torres de alta tensión, subestación prefabricada con transformador, almacenamiento BESS, data center, centro de transformación, sala de control y almacén, conectados por cables con flujos de energía animados.");
  cv.style.touchAction = "pan-y";
  canvasHost.appendChild(cv);

  const scene = new Scene();
  const world = new Group(); scene.add(world);
  scene.add(new HemisphereLight(0xffffff, 0xaab59c, 1.15));
  const sun = new DirectionalLight(0xfff3dc, 1.9); sun.position.set(-28, 44, 18); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 34, bottom: -34, near: 5, far: 140 }); scene.add(sun, sun.target);

  /* plataforma */
  const PW = 68, PD = 32;
  function slab(w, d, depth, r, hex, y) {
    const s = new Shape(); const x = -w / 2, yy = -d / 2;
    s.moveTo(x + r, yy); s.lineTo(x + w - r, yy); s.quadraticCurveTo(x + w, yy, x + w, yy + r); s.lineTo(x + w, yy + d - r);
    s.quadraticCurveTo(x + w, yy + d, x + w - r, yy + d); s.lineTo(x + r, yy + d); s.quadraticCurveTo(x, yy + d, x, yy + d - r);
    s.lineTo(x, yy + r); s.quadraticCurveTo(x, yy, x + r, yy);
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-PI / 2); const m = new Mesh(g, mat(hex)); m.position.y = y; m.receiveShadow = true; return m;
  }
  world.add(slab(PW, PD, 0.9, 2.2, C.terrain, -1.0));
  world.add(slab(PW - 1.2, PD - 1.2, 2.0, 1.8, C.plinth, -2.95));
  const gl = []; for (let x = -PW / 2 + 3; x < PW / 2 - 1; x += 3) gl.push(x, 0.02, -PD / 2 + 1.2, x, 0.02, PD / 2 - 1.2);
  for (let z = -PD / 2 + 3; z < PD / 2 - 1; z += 3) gl.push(-PW / 2 + 1.2, 0.02, z, PW / 2 - 1.2, 0.02, z);
  const gg = new BufferGeometry(); gg.setAttribute("position", new BufferAttribute(new Float32Array(gl), 3));
  world.add(new LineSegments(gg, new LineBasicMaterial({ color: C.grid, transparent: true, opacity: 0.35 })));
  const sc = document.createElement("canvas"); sc.width = sc.height = 128; const sx = sc.getContext("2d");
  const grd = sx.createRadialGradient(64, 64, 4, 64, 64, 62); grd.addColorStop(0, "rgba(10,31,23,.38)"); grd.addColorStop(1, "rgba(10,31,23,0)"); sx.fillStyle = grd; sx.fillRect(0, 0, 128, 128);
  const blob = new Mesh(new PlaneGeometry(PW * 1.25, PD * 1.55), new MeshBasicMaterial({ map: new CanvasTexture(sc), transparent: true, depthWrite: false }));
  blob.rotation.x = -PI / 2; blob.position.y = -9; scene.add(blob);

  /* elementos (x largo hacia pantalla-derecha-abajo; z hacia pantalla-izquierda-abajo) */
  const interactive = [], byId = {};
  const reg = (obj, title, text, pos, sc2, id) => {
    if (sc2) obj.scale.setScalar(sc2); obj.position.copy(pos); obj.userData.label = { title, text }; if (id) { obj.userData.id = id; byId[id] = obj; }
    world.add(obj); interactive.push(obj); return obj;
  };
  const wind = reg(windTurbine(), "Aerogenerador", "Fuente de generación renovable que alimenta la línea.", new Vector3(-28, 0, -5.5), 1.2); wind.rotation.y = PI / 4;
  const solar = reg(solarField(), "Planta solar", "Fuente de generación renovable conectada a la misma línea.", new Vector3(-25, 0, 8.5), 1.1);
  const TH = 11.5;
  const T = [[-17, 0], [-8, -8.5], [1.5, -12.5]].map((p) => new Vector3(p[0], 0, p[1]));
  const yaws = T.map((p, i) => { const a = T[Math.max(i - 1, 0)], b = T[Math.min(i + 1, T.length - 1)]; return Math.atan2(b.x - a.x, b.z - a.z); });
  const towers = T.map((p, i) => reg(tower(TH, yaws[i]), "Torre de alta tensión", "Transporta la energía en alta tensión entre generación y subestación.", p));
  const tr = reg(transformer(), "Transformador", "Adapta la tensión entre la línea y la subestación.", new Vector3(6.5, 0, -8), 1.4);
  const main = reg(mainSub(), "Subestación prefabricada", "E-house con celdas, protecciones y control, probada en fábrica antes del montaje.", new Vector3(8.5, 0, 2.5), 1.5, "subestaciones");
  const bessG = reg(bess(), "BESS", "Contenedor de baterías que almacena y devuelve energía a la red.", new Vector3(-8, 0, 9.5), 1.3, "bess");
  const dc = reg(dataCenter(), "Data center", "Módulo eléctrico y sala técnica para ampliar capacidad sin obra civil.", new Vector3(27, 0, -1.5), 1.15, "data-centers");
  const ct = reg(eHouse({ w: 4.0, d: 3.0, h: 2.8, doors: 1, ac: true }), "Centro de transformación", "Caseta prefabricada para media tensión junto al consumo.", new Vector3(19.5, 0, 12.5), 1.4, "salas");
  const ctrl = reg(eHouse({ w: 4.8, d: 3.3, h: 2.9, doors: 1 }), "Control y O&M", "Control y operación de la instalación desde un edificio modular.", new Vector3(30.5, 0, -10), 1.35, "om");
  const wh = reg(eHouse({ w: 6.2, d: 4.0, h: 3.0, doors: 2 }), "Almacén y oficinas", "Módulos ampliables para almacenaje, vestuarios o administración.", new Vector3(31, 0, 11.5), 1.0, "almacenes");
  world.updateMatrixWorld(true);
  const W = (obj, v) => obj.localToWorld(v.clone());

  /* enlaces (cables con catenaria entre bornas/aisladores) */
  const links = [];
  function link(aPts, bPts, o) {
    for (let i = 0; i < aPts.length; i++) {
      const a = aPts[i], b = bPts[i], L = Math.hypot(b.x - a.x, b.z - a.z);
      const pts = catenary(a, b, o.sag != null ? o.sag : Math.min(Math.max(L * 0.045, 0.4), 1.4));
      world.add(makeCable(pts, o.r || 0.08));
      links.push({ tb: tableOf(pts), dir: 1, speed: o.speed || 5, phase: i / aPts.length, gap: o.gap || 9, arrive: o.arrive, last: 0 });
    }
  }
  const sortLat = (arr, from, to) => { const d = new Vector3().subVectors(to, from).setY(0).normalize(); const r = new Vector3(d.z, 0, -d.x); return arr.slice().sort((a, b) => a.dot(r) - b.dot(r)); };
  const anchors = (tw) => tw.userData.anchors.map((v) => W(tw, v));
  const mean = (A) => A.reduce((s, v) => s.add(v), new Vector3()).multiplyScalar(1 / A.length);
  const pair = (A, B) => { const ca = mean(A), cb = mean(B); return [sortLat(A, ca, cb), sortLat(B, ca, cb)]; };
  const at = (obj, v) => W(obj, v);
  let haloCue = 0;
  const windPt = at(wind, new Vector3(0, 5.4, 0)), solarPt = at(solar, new Vector3(3.8, 1.0, -2.4));
  const a0 = anchors(towers[0]);
  const wi = windPt.distanceTo(a0[0]) <= windPt.distanceTo(a0[1]) ? 0 : 1;
  link([windPt], [a0[wi]], { speed: 4.5, r: 0.07, sag: 0.7 });
  link([solarPt], [a0[1 - wi]], { speed: 4.5, r: 0.07, sag: 0.7 });
  for (let i = 0; i < 2; i++) { const [A, B] = pair(anchors(towers[i]), anchors(towers[i + 1])); link(A, B, { speed: 7, r: 0.1, gap: 11 }); }
  { const hv = tr.userData.hv.map((v) => at(tr, v)); const [A, B] = pair(anchors(towers[2]), hv); link(A, B, { speed: 6, r: 0.09, sag: 0.9, gap: 9, arrive: () => { haloCue = 1; } }); }
  link(tr.userData.lv.map((v) => at(tr, v)), main.userData.lvIn.map((v) => at(main, v)), { speed: 4, r: 0.07, sag: 0.5, gap: 6, arrive: () => { haloCue = 1; } });
  link([at(bessG, bessG.userData.top)], [at(main, main.userData.west)], { speed: 4, r: 0.07, sag: 0.8, gap: 7 });
  const outs = main.userData.out.map((v) => at(main, v));
  link([outs[0]], [at(dc, dc.userData.entry)], { speed: 4.5, r: 0.07, sag: 1.0, gap: 8 });
  link([outs[0]], [at(ct, new Vector3(0, 3.1, 0))], { speed: 4.5, r: 0.07, sag: 1.0, gap: 8 });
  link([outs[1]], [at(ctrl, new Vector3(0, 3.3, 0))], { speed: 4.5, r: 0.07, sag: 1.0, gap: 8 });
  link([outs[1]], [at(wh, new Vector3(0, 3.5, 0))], { speed: 4.5, r: 0.07, sag: 1.0, gap: 8 });
  [ct, ctrl, wh].forEach((h) => { const b = bushing(0.7); b.position.set(0, h.userData.top, 0); h.add(b); });
  world.updateMatrixWorld(true);

  /* partículas (instanciadas) */
  let total = 0; links.forEach((l) => { l.n = Math.max(2, Math.round(l.tb.len / l.gap)); total += l.n * 2; });
  const pm = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ color: C.lime }), total);
  pm.frustumCulled = false; world.add(pm);
  const dummy = new Object3D(); const TR = [0.34, 0.22];
  function updateParticles(t) {
    let idx = 0;
    for (const l of links) {
      for (let i = 0; i < l.n; i++) {
        const u0 = l.phase * 0.5 + i / l.n + (l.speed * t) / l.tb.len, cyc = Math.floor(u0);
        if (l.arrive && i === 0 && cyc !== l.last) { if (l.last !== 0 || cyc > 0) l.arrive(); l.last = cyc; }
        for (let k = 0; k < 2; k++) {
          let u = u0 - k * (0.6 / l.tb.len); u -= Math.floor(u);
          sampleTable(l.tb, u, _p); dummy.position.copy(_p); const sc2 = TR[k]; dummy.scale.set(sc2, sc2, sc2); dummy.updateMatrix(); pm.setMatrixAt(idx++, dummy.matrix);
        }
      }
    }
    pm.instanceMatrix.needsUpdate = true;
  }

  /* halos de llegada de energía en la subestación */
  const halos = []; for (let i = 0; i < 3; i++) {
    const r = new Mesh(new RingGeometry(0.93, 1, 64), new MeshBasicMaterial({ color: C.lime, transparent: true, opacity: 0, depthWrite: false }));
    r.rotation.x = -PI / 2; r.position.set(main.position.x, 0.06, main.position.z); r.visible = false; r.userData.p = 1; world.add(r); halos.push(r);
  }
  let haloIdx = 0, haloLast = -9;
  function spawnHalo(t) { if (t - haloLast < 1.6) return; haloLast = t; const h = halos[haloIdx++ % 3]; h.userData.p = 0; h.visible = true; }

  /* resaltado, selección y tooltip */
  const edges = new LineSegments(new EdgesGeometry(new BoxGeometry(1, 1, 1)), new LineBasicMaterial({ color: C.lime })); edges.visible = false; world.add(edges);
  const raycaster = new Raycaster(), ptr = new Vector2(2, 2); let hover = null, hint = null, selected = null, ptrActive = false;
  const tip = el.querySelector("[data-g3d-tip]"), hideTip = () => { if (tip) tip.hidden = true; };
  function showEdges(obj) {
    if (!obj) { edges.visible = false; return; }
    const b = new Box3().setFromObject(obj), c = new Vector3(); b.getCenter(c); world.worldToLocal(c);
    edges.scale.set(b.max.x - b.min.x + 0.3, b.max.y - b.min.y + 0.3, b.max.z - b.min.z + 0.3); edges.position.copy(c); edges.visible = true;
  }
  const refreshEdges = () => showEdges(selected || hint || hover);
  function setTip(obj) {
    if (!tip) return; if (!obj || obj.userData.id) { hideTip(); return; } // las casetas del catálogo llevan etiqueta propia
    tip.textContent = ""; const s1 = document.createElement("strong"); s1.textContent = obj.userData.label.title;
    const p = document.createElement("span"); p.textContent = obj.userData.label.text; tip.append(s1, p);
    tip.hidden = false;
  }
  function pick(cx, cy) {
    const r = cv.getBoundingClientRect(); ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ptr, camera); const hits = raycaster.intersectObjects(interactive, true);
    if (!hits.length) return null; let o = hits[0].object; while (o && !(o.userData && o.userData.label)) o = o.parent; return o || null;
  }

  /* etiquetas flotantes de las casetas del catálogo */
  const NAMES = { subestaciones: "Subestación", salas: "Centro de transformación", bess: "BESS", "data-centers": "Data center", om: "Control y O&M", almacenes: "Almacenes" };
  const labelsEl = document.createElement("div"); labelsEl.className = "g3d-labels"; el.appendChild(labelsEl);
  const labels = [];
  Object.keys(NAMES).forEach((id) => {
    const o = byId[id]; if (!o) return;
    const bb = new Box3().setFromObject(o);
    const b = document.createElement("button"); b.type = "button"; b.className = "g3d-label";
    const num = document.createElement("span"); num.className = "n"; num.textContent = String(Object.keys(NAMES).indexOf(id) + 1);
    const txt = document.createElement("span"); txt.className = "t"; txt.textContent = NAMES[id]; b.append(num, txt);
    b.setAttribute("aria-label", "Ver detalle: " + NAMES[id]); b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-controls", "g3d-card");
    b.addEventListener("click", () => { if (card) card.open(id, b); });
    const h = (obj) => { hint = obj; b.classList.toggle("is-active", !!obj); refreshEdges(); needsDraw = true; start(); };
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") h(o); }); b.addEventListener("pointerleave", () => h(null));
    b.addEventListener("focus", () => h(o)); b.addEventListener("blur", () => h(null));
    labelsEl.appendChild(b);
    labels.push({ id, b, sel: false, anchor: new Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.15, (bb.min.z + bb.max.z) / 2), w: 0, h: 0 });
  });
  const _lv = new Vector3();
  const labelXY = (l, cw, ch) => { _lv.copy(l.anchor).applyMatrix4(world.matrixWorld).project(camera); return [((_lv.x + 1) / 2) * cw - l.w / 2, ((1 - _lv.y) / 2) * ch - l.h - 4]; };
  function setCompact(cw) {
    const compact = cw < 560; // móvil: solo el número (el de la tarjeta de debajo) y el nombre completo en la seleccionada
    if (compact !== labelsEl.classList.contains("is-compact")) labelsEl.classList.toggle("is-compact", compact);
  }
  // los solapes se resuelven una sola vez con la cámara en reposo (desplazamiento vertical fijo por etiqueta): así no saltan con la oscilación
  function layoutLabels() {
    const cw = el.clientWidth, ch = el.clientHeight; if (!cw || !ch) return;
    setCompact(cw); labels.forEach((l) => { l.b.classList.remove("is-selected"); l.sel = false; l.w = l.b.offsetWidth; l.h = l.b.offsetHeight; l.dy = 0; });
    if (!labels[0].w) return;
    const sk = focus.k; focus.k = 0; placeCamera(0); applyFrustum(); world.updateMatrixWorld(true);
    const placed = [];
    for (const l of labels) {
      let [x, y] = labelXY(l, cw, ch); x = Math.min(Math.max(x, 6), cw - l.w - 6); const y0 = y;
      for (let i = 0; i < 8; i++) {
        const c = placed.find((p) => x < p.x + p.w + 4 && x + l.w + 4 > p.x && y < p.y + p.h + 3 && y + l.h + 3 > p.y);
        if (!c) break; y = c.y - l.h - 3;
      }
      l.dy = y - y0; placed.push({ x, y, w: l.w, h: l.h });
    }
    focus.k = sk; placeCamera(yawOff); applyFrustum(); labelsReady = true;
  }
  let labelsReady = false;
  function updateLabels() {
    const cw = el.clientWidth, ch = el.clientHeight; if (!cw || !ch) return;
    if (!labelsReady) layoutLabels();
    if (!labelsReady) return;
    let cardL = Infinity;
    if (selected && sideCard() && card && card.el && !card.el.hidden) cardL = card.el.getBoundingClientRect().left - el.getBoundingClientRect().left - 6;
    for (const l of labels) {
      const isSel = byId[l.id] === selected;
      if (isSel !== l.sel) { l.sel = isSel; l.b.classList.toggle("is-selected", isSel); l.w = l.b.offsetWidth; l.h = l.b.offsetHeight; }
      let [x, y] = labelXY(l, cw, ch); y = Math.max(y + l.dy, 6); x = Math.min(Math.max(x, 6), cw - l.w - 6);
      l.b.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
      l.b.classList.toggle("is-hidden", x + l.w > cardL);
    }
  }

  /* cámara isométrica con balanceo ligero y enfoque en la pieza elegida */
  const camera = new OrthographicCamera(-10, 10, 10, -10, 1, 400);
  const target = new Vector3(0, 2.2, 0), ELEV = Math.atan(1 / Math.SQRT2), AZ = PI / 4;
  let yawOff = 0, yawTarget = 0, yawLock = null, fit = null; const focus = { k: 0, to: 0 };
  function placeCamera(yaw) {
    const a = AZ + yaw, r = 120;
    camera.position.set(target.x + Math.sin(a) * Math.cos(ELEV) * r, target.y + Math.sin(ELEV) * r, target.z + Math.cos(a) * Math.cos(ELEV) * r);
    camera.up.set(0, 1, 0); camera.lookAt(target); camera.updateMatrixWorld(true);
  }
  const ROOM = 0.07; // holgura lateral de la escena en reposo (no cambia con la tarjeta)
  const sideCard = () => !!(card && card.panelSide && card.panelSide());
  const MARGIN_R = 28, MARGIN_L = 12; // px: margen mínimo frente al panel y frente al borde izquierdo del canvas
  function panelPx() { // ancho del panel y borde izquierdo (px de canvas), a partir de la variable CSS --g3d-panel
    const cw = el.clientWidth || 1;
    const pw = parseFloat(getComputedStyle(el.parentElement || el).getPropertyValue("--g3d-panel")) || 400;
    return { pw, left: cw - 16 - pw };
  }
  function computeFit(aspect) {
    const box = new Box3(new Vector3(-PW / 2 - 1, -4.2, -PD / 2 - 1), new Vector3(PW / 2 + 1, 14.5, PD / 2 + 1));
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    const R = [], L = []; // restricciones en coordenadas de vista: {v, e} con e = px extra (mitad del ancho de la etiqueta)
    const keep = interactive.filter((o) => o !== wind); // casetas, torres, transformador y planta solar no deben cortarse
    const boxes = interactive.map((o) => ({ o, b: new Box3().setFromObject(o) }));
    const corners = (bb) => { const out = []; for (let i = 0; i < 8; i++) out.push(new Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)); return out; };
    for (const yaw of [-0.24, -0.17, 0, 0.17, 0.24]) { // incluye el paralaje del ratón (±0,17) más la oscilación (±0,07)
      placeCamera(yaw);
      if (Math.abs(yaw) <= 0.17) for (const v0 of corners(box)) {
        const v = v0.applyMatrix4(camera.matrixWorldInverse);
        minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      }
      for (const { o, b } of boxes) {
        const cs = corners(b).map((c) => c.applyMatrix4(camera.matrixWorldInverse).x);
        if (o.userData.id) R.push({ v: Math.max(...cs), e: 0 });
        if (keep.includes(o)) L.push({ v: Math.min(...cs), e: 0 });
      }
      for (const l of labels) { // la etiqueta va centrada sobre la caseta: media anchura en px a cada lado
        const v = l.anchor.clone().applyMatrix4(camera.matrixWorldInverse).x, hw = (l.fullW || 150) / 2 + 2;
        R.push({ v, e: hw }); L.push({ v, e: -hw });
      }
    }
    const pad = 0.96, w = (maxX - minX) * pad, h = (maxY - minY) * pad, room = sideCard() ? 1 - 2 * ROOM : 1, S = Math.max(w / (aspect * room), h) / 2;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, out = { cx, cy, S, open: { S, cx } };
    if (sideCard()) { // escena con la tarjeta abierta: desvío (y, si hace falta, escala) FIJOS según ancho del canvas y del panel
      const cw = el.clientWidth || 1, pp = panelPx(), limR = pp.left - MARGIN_R;
      for (let So = S; So < S * 2; So *= 1.01) {
        const span = 2 * So * aspect; // ancho de vista visible
        // px(v) = (v - cx + So*asp) / span * cw + e  =>  cx = v + So*asp - (px - e) * span / cw
        let lo = -1e9, hi = 1e9;
        for (const r of R) lo = Math.max(lo, r.v + So * aspect - (limR - r.e) * span / cw);
        for (const l of L) hi = Math.min(hi, l.v + So * aspect - (MARGIN_L - l.e) * span / cw);
        if (lo <= hi) { out.open = { S: So, cx: lo }; break; }
        out.open = { S: So, cx: (lo + hi) / 2 };
      }
    }
    return out;
  }
  function applyFrustum() {
    const w = el.clientWidth || 1, h = el.clientHeight || 1, asp = w / h; const { cy } = fit;
    const k = sideCard() ? focus.k : 0;
    const S = fit.S + (fit.open.S - fit.S) * k, cx = fit.cx + (fit.open.cx - fit.cx) * k;
    camera.left = cx - S * asp; camera.right = cx + S * asp; camera.top = cy + S; camera.bottom = cy - S; camera.updateProjectionMatrix();
  }
  function measureLabels() { const was = labelsEl.classList.contains("is-compact"); labelsEl.classList.remove("is-compact"); labels.forEach((l) => { l.b.classList.remove("is-selected"); l.fullW = l.b.offsetWidth; }); if (was) labelsEl.classList.add("is-compact"); }
  function resize() {
    labelsReady = false; measureLabels();
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    fit = computeFit(w / h); placeCamera(yawOff); applyFrustum(); needsDraw = true;
  }

  function projBox(o) {
    const bb = new Box3().setFromObject(o), r = cv.getBoundingClientRect(); let l = 1e9, rt = -1e9, t = 1e9, b = -1e9;
    for (let i = 0; i < 8; i++) { const v = new Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).project(camera); const x = r.left + ((v.x + 1) / 2) * r.width, y = r.top + ((1 - v.y) / 2) * r.height; l = Math.min(l, x); rt = Math.max(rt, x); t = Math.min(t, y); b = Math.max(b, y); }
    return { left: l, right: rt, top: t, bottom: b };
  }

  /* bucle */
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let t = reduce ? 2.4 : 0, playing = !reduce, running = false, visible = true, raf = 0, last = 0, needsDraw = true, firstDone = false;
  const stats = { frames: 0, t0: 0, fps: 0 }; el.__grid3d = { stats, fitInfo: () => ({ S: fit.S, So: fit.open.S, cx: fit.cx, cxo: fit.open.cx }), box: (id) => projBox(byId[id]), leftmost: () => Math.min(...interactive.filter((o) => o !== wind).map((o) => projBox(o).left)), pick: (x, y) => { const o = pick(x, y); return o && o.userData.id; }, project: (id) => { const o = byId[id]; const c = new Vector3(); new Box3().setFromObject(o).getCenter(c); c.project(camera); const r = cv.getBoundingClientRect(); return { x: r.left + ((c.x + 1) / 2) * r.width, y: r.top + ((1 - c.y) / 2) * r.height }; } };
  const btn = el.querySelector("[data-g3d-toggle]");
  const setBtn = () => { if (btn) { btn.textContent = playing ? "Pausar animación" : "Reanudar animación"; btn.setAttribute("aria-pressed", playing ? "false" : "true"); } };
  setBtn();
  const lerp = (a, b, k) => a + (b - a) * k;
  function frame(now) {
    raf = 0; if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (playing) t += dt;
    if (!stats.t0) stats.t0 = now; stats.frames++; if (now - stats.t0 > 1000) { stats.fps = (stats.frames * 1000) / (now - stats.t0); stats.frames = 0; stats.t0 = now; }
    const sway = playing ? Math.sin(t * 0.18) * 0.07 : 0;
    yawTarget = yawLock !== null ? yawLock : (ptrActive ? ptr.x * 0.17 : 0) + sway; yawOff = lerp(yawOff, yawTarget, 0.06); placeCamera(yawOff);
    focus.k = Math.abs(focus.to - focus.k) < 0.002 ? focus.to : lerp(focus.k, focus.to, reduce ? 1 : 1 - Math.exp(-dt * 6.2)); applyFrustum();
    world.position.y = playing ? Math.sin(t * 0.7) * 0.2 : 0; blob.scale.setScalar(1 - world.position.y * 0.02);
    wind.userData.rotor.rotation.z = -t * 0.9;
    updateParticles(t);
    if (haloCue) { spawnHalo(t); haloCue = 0; }
    for (const h of halos) if (h.visible) { h.userData.p += dt * 0.55; const p = h.userData.p; if (p >= 1) { h.visible = false; continue; } const k = 1 + p * 0.6; h.scale.set(k * 8.4, k * 5.4, 1); h.material.opacity = (1 - p) * 0.7; }
    if (ptrActive) {
      const found = pick(lastX, lastY);
      if (found !== hover) { hover = found; refreshEdges(); setTip(hover); cv.style.cursor = hover && hover.userData.id ? "pointer" : "default"; }
    }
    renderer.render(scene, camera); updateLabels();
    if (!firstDone) { firstDone = true; el.classList.add("is-ready"); }
    const again = playing || needsDraw || ptrActive || focus.k !== focus.to || Math.abs(yawTarget - yawOff) > 0.0005; needsDraw = false;
    if (running && again) raf = requestAnimationFrame(frame); else running = false;
  }
  function start() { if (running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  /* eventos */
  const ro = new ResizeObserver(() => { resize(); start(); }); ro.observe(el);
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) start(); else stop(); }, { threshold: 0.02 }); io.observe(el);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else start(); });
  let lastX = 0, lastY = 0, down = null, tapTimer = 0;
  const place = (e) => { lastX = e.clientX; lastY = e.clientY; const r = cv.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); if (tip && !tip.hidden) { tip.style.left = Math.min(Math.max(e.clientX - r.left + 14, 8), r.width - 250) + "px"; tip.style.top = Math.min(Math.max(e.clientY - r.top + 14, 8), r.height - 110) + "px"; } };
  cv.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; ptrActive = true; place(e); start(); });
  cv.addEventListener("pointerleave", (e) => { if (e.pointerType !== "mouse") return; ptrActive = false; hover = null; refreshEdges(); hideTip(); cv.style.cursor = "default"; needsDraw = true; start(); });
  cv.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
  cv.addEventListener("pointercancel", () => { down = null; });
  cv.addEventListener("pointerup", (e) => {
    const d = down; down = null; if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return; // arrastre o pulsación larga: no es clic
    const obj = pick(e.clientX, e.clientY);
    if (obj && obj.userData.id && card) { hideTip(); card.open(obj.userData.id, (labels.find((l) => l.id === obj.userData.id) || {}).b || cv); return; }
    if (card && card.current) card.close(false);
    if (e.pointerType !== "mouse" && obj) { // toque en pieza sin tarjeta: tooltip breve
      place(e); hover = obj; refreshEdges(); setTip(obj); needsDraw = true; start(); clearTimeout(tapTimer);
      tapTimer = setTimeout(() => { hover = null; refreshEdges(); hideTip(); needsDraw = true; start(); }, 3200);
    }
  });
  if (card) {
    card.onOpen = (id) => { if (yawLock === null) yawLock = yawTarget; selected = byId[id]; hover = null; hideTip(); focus.to = 1; refreshEdges(); needsDraw = true; start(); };
    card.onClose = () => { yawLock = null; selected = null; focus.to = 0; refreshEdges(); needsDraw = true; start(); };
    card.onHint = (id) => { hint = id ? byId[id] : null; refreshEdges(); needsDraw = true; start(); };
  }
  if (btn) btn.addEventListener("click", () => { playing = !playing; setBtn(); needsDraw = true; start(); });

  resize(); start();
  return {
    pause() { playing = false; setBtn(); },
    play() { playing = true; setBtn(); start(); },
    destroy() { stop(); ro.disconnect(); io.disconnect(); renderer.dispose(); cv.remove(); }
  };
}
