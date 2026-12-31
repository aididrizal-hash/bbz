/* Baked by Zatil: 3D cafe management game.
 * Everything in the scene is built from Three.js primitives at runtime.
 *
 *  1. Boot & helpers        5. Pathfinding & movement
 *  2. Geometry builder      6. Simulation (kitchen, guests, staff, Zatil)
 *  3. Dishes & characters   7. Progression (skills, trophies, save)
 *  4. Diorama               8. UI, input and main loop
 */
import { MENU, BY_ID, INGREDIENTS, CATEGORIES, CURRENCY, PLATE, STARTER_MIX, ZATIL_PICKS } from './menuData.js';
import { opener } from './opener.js';
import { TROPHIES as ACH, CARDS, STAR_PAY } from './trophies.js';
import { DECOS, CATS, dress, pendant, jukebox, makeCat } from './decor.js';
import { TIERS, PERKS, PERK_COST, PERK_EVERY, PERK_TIME, LEVELS, VENUES, GRADES, MACHINES, FX_TEXT } from './upgrades.js';

/* ============================== 1. BOOT & HELPERS ============================== */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const money = (n) => {
  const s = Math.abs(n).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < -0.004 ? '−' : ''}${CURRENCY}${CURRENCY.length > 1 ? ' ' : ''}${s}`;
};
const round2 = (n) => Math.round(n * 100) / 100;
const DEV = new URLSearchParams(location.search).has('dev');

if ('serviceWorker' in navigator && !DEV) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

let THREE = null;
for (const url of [
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
  'https://unpkg.com/three@0.160.0/build/three.module.min.js',
]) {
  try { THREE = await import(url); break; } catch (e) { /* try the next CDN */ }
}
if (!THREE) {
  $('#enterBtn').textContent = 'Connect once to finish setup';
  $('#enterNote').textContent = 'The first launch needs internet to download the 3D engine. After that the cafe works offline.';
  throw new Error('Three.js could not be loaded');
}
const V3 = THREE.Vector3;

/* ============================== 2. GEOMETRY BUILDER ============================== */
/* Collects coloured primitives and merges them into one vertex-coloured mesh, so
 * a whole cafe wall or a full plate of food costs a single draw call. */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
let TINT = null; // colour swaps for the current deco, only set while the room is being built
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    const r = o.r || [0, 0, 0];
    _m.compose(new V3(x, y, z), _q.setFromEuler(_e.set(r[0], r[1], r[2])), new V3(...s));
    g.applyMatrix4(_m);
    if (TINT && TINT[color]) color = TINT[color];
    if (!o.smooth) g.computeVertexNormals();
    const col = new THREE.Color(color), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 9) {
      const k = 1 + (o.jit ? rand(-o.jit, o.jit) : 0);
      for (let j = 0; j < 9; j++) { this.p.push(P[i + j]); this.n.push(N[i + j]); }
      for (let j = 0; j < 3; j++) this.c.push(col.r * k, col.g * k, col.b * k);
    }
    return this;
  }
  get empty() { return !this.p.length; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = MAT, cast = true, recv = true) {
    const m = new THREE.Mesh(this.geo(), mat);
    m.castShadow = cast; m.receiveShadow = recv;
    return m;
  }
}
const cyl = (a, b, h, s = 12, ...r) => new THREE.CylinderGeometry(a, b, h, s, 1, ...r);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const sph = (r, w = 12, h = 9, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
const tor = (r, t, a = 6, b = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const lathe = (pts, s = 16) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), s);
const H = Math.PI / 2, PI = Math.PI, TAU = PI * 2;

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
const GLASS = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.34, roughness: 0.1, depthWrite: false });
const GLOW = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#FFDCC4', emissiveIntensity: 0.55 });
const LEAF = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, transparent: true });

/* ============================== 3. DISHES & CHARACTERS ============================== */
const PINK = '#FF7DB2';
function flower(b, x, y, z, s, col, mid = '#FFD65C') {
  for (let i = 0; i < 5; i++) b.add(sph(0.03 * s, 6, 4), col, x + Math.cos(i * TAU / 5) * 0.032 * s, y, z + Math.sin(i * TAU / 5) * 0.032 * s, { s: [1, 0.5, 1] });
  b.add(sph(0.018 * s, 6, 4), mid, x, y + 0.012 * s, z);
}
function berry(b, x, y, z, s = 1, col = '#E8354F') {
  b.add(cone(0.042 * s, 0.075 * s, 7), col, x, y, z, { r: [PI, 0, 0] });
  b.add(sph(0.042 * s, 7, 4, 0, TAU, 0, H), col, x, y + 0.036 * s, z, { s: [1, 0.5, 1] });
  b.add(cone(0.032 * s, 0.022 * s, 5), '#6DB04C', x, y + 0.062 * s, z);
}
function scatter(b, n, rMax, y, geoFn, cols, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + (o.a || 0), r = rMax * Math.sqrt((i + 0.4) / n);
    b.add(geoFn(i), cols[i % cols.length], Math.cos(a) * r, y + (o.dome || 0) * (1 - (r / rMax) ** 2), Math.sin(a) * r, { r: [i, i * 2, i * 3], ...o.opt });
  }
}

/* Each shape receives (solid builder, glass builder, colours). Tops of plates sit at y = 0.06. */
const SHAPES = {
  iced(b, g, [c1, c2, c3, top]) {
    const y0 = 0.02, hs = 0.115;
    [c1, c2, c3].forEach((c, i) => b.add(cyl(0.105 + (i + 1) * 0.012, 0.105 + i * 0.012, hs, 16), c, 0, y0 + hs * (i + 0.5), 0, { smooth: true }));
    [[-0.05, 0.3, 0.4], [0.05, -0.2, 1.1], [0, 0.9, 0.05]].forEach(([x, r, q], i) => b.add(box(0.07, 0.07, 0.07), '#F4FBFF', x, 0.375, i === 2 ? 0.06 : -0.03, { r: [r, q, r] }));
    b.add(cyl(0.017, 0.017, 0.46, 8), PINK, 0.06, 0.4, -0.02, { r: [0.1, 0, -0.18] });
    g.add(lathe([[0.001, 0], [0.112, 0], [0.16, 0.44], [0.166, 0.445]], 18), '#FFFFFF', 0, 0, 0, { smooth: true });
    b.add(tor(0.161, 0.009, 5, 18), '#FFF', 0, 0.445, 0, { r: [H, 0, 0] });
    if (top === 'berry') berry(b, -0.075, 0.45, 0.05, 1.3);
    if (top === 'flower') flower(b, -0.05, 0.44, 0.06, 1.7, '#FFB3CD');
    if (top === 'foam' || top === 'cream') b.add(sph(0.13, 12, 5, 0, TAU, 0, H), '#FFF8EE', 0, 0.37, 0, { s: [1, top === 'cream' ? 1 : 0.5, 1] });
    if (top === 'cream') b.add(ico(0.035), '#D92E4A', -0.02, 0.51, 0.03);
    if (top === 'mint') [0, 1, 2].forEach((i) => b.add(sph(0.05, 6, 4), '#5DAE59', -0.05 + i * 0.03, 0.44 + i * 0.015, 0.05, { s: [1.2, 0.3, 0.6], r: [0, i * 1.3, 0.5] }));
    if (top === 'lemon') { b.add(cyl(0.07, 0.07, 0.018, 12), '#FFD93D', -0.1, 0.45, 0.06, { r: [1.2, 0, 0.5] }); b.add(cyl(0.055, 0.055, 0.022, 12), '#FFF3AE', -0.1, 0.45, 0.06, { r: [1.2, 0, 0.5] }); }
  },
  mug(b, g, [cup, drink, foam, extra]) {
    b.add(cyl(0.22, 0.15, 0.035, 18), PLATE.Beverages, 0, 0.018, 0);
    b.add(lathe([[0.001, 0.035], [0.1, 0.035], [0.145, 0.11], [0.155, 0.27], [0.135, 0.27], [0.13, 0.2]], 18), cup, 0, 0, 0, { smooth: true });
    b.add(tor(0.062, 0.02, 6, 12), cup, 0.19, 0.16, 0);
    b.add(cyl(0.135, 0.135, 0.01, 18), drink, 0, 0.245, 0);
    if (extra === 'marsh') [[-0.05, 0.04], [0.05, 0.03], [0, -0.05], [-0.03, -0.02]].forEach(([x, z], i) => b.add(cyl(0.032, 0.032, 0.045, 8), i % 2 ? '#FFD3E1' : foam, x, 0.27, z, { r: [i * 0.4, 0, 0.3] }));
    else {
      b.add(sph(0.042, 10, 5), foam, -0.032, 0.25, -0.02, { s: [1, 0.25, 1] }); b.add(sph(0.042, 10, 5), foam, 0.032, 0.25, -0.02, { s: [1, 0.25, 1] });
      b.add(cone(0.068, 0.1, 12), foam, 0, 0.25, 0.045, { r: [H, 0, 0], s: [1, 1, 0.18] });
    }
  },
  tea(b, g, [tea, petal]) {
    b.add(cyl(0.23, 0.15, 0.035, 18), PLATE.Beverages, 0, 0.018, 0);
    b.add(cyl(0.145, 0.085, 0.13, 16), tea, 0, 0.11, 0, { smooth: true });
    g.add(lathe([[0.001, 0.036], [0.09, 0.036], [0.165, 0.16], [0.18, 0.23]], 18), '#FFFFFF', 0, 0, 0, { smooth: true });
    b.add(tor(0.18, 0.009, 5, 18), '#FFF', 0, 0.23, 0, { r: [H, 0, 0] });
    b.add(tor(0.05, 0.014, 6, 12), '#FFE3EE', 0.2, 0.15, 0);
    flower(b, -0.03, 0.185, 0.02, 1.6, petal); flower(b, 0.07, 0.182, -0.04, 1, petal);
    b.add(cyl(0.008, 0.008, 0.2, 5), '#E6B95B', 0.02, 0.045, 0.19, { r: [0, 0, H] });
  },
  croissant(b, g, [c, d, dust]) {
    for (let i = -3; i <= 3; i++) { const a = i * 0.36, r = 0.13 - Math.abs(i) * 0.028; b.add(sph(0.1, 8, 6), i % 2 ? d : c, Math.sin(a) * 0.17, 0.06 + r * 0.7, 0.1 - Math.cos(a) * 0.15, { s: [0.62, r / 0.1, r / 0.1], r: [0, -a, 0] }); }
    if (dust) for (let i = 0; i < 8; i++) b.add(box(0.045, 0.01, 0.025), dust, -0.13 + i * 0.037, 0.2 - Math.abs(i - 3.5) * 0.018, -0.04 + (i % 3) * 0.03, { r: [0.3, i, 0.2] });
  },
  danish(b, g, [c, choc]) {
    for (let i = 0; i < 5; i++) b.add(cyl(0.085, 0.085, 0.22, 8), i % 2 ? '#C98338' : c, -0.12 + i * 0.06, 0.135, 0, { r: [H, 0, 0], s: [0.75, 1, 1] });
    b.add(cyl(0.022, 0.022, 0.25, 7), choc, -0.05, 0.14, 0, { r: [H, 0, 0] }); b.add(cyl(0.022, 0.022, 0.25, 7), choc, 0.05, 0.14, 0, { r: [H, 0, 0] });
  },
  tart(b, g, [crust, fill, c1, c2]) {
    b.add(cyl(0.19, 0.14, 0.09, 14), crust, 0, 0.105, 0); b.add(cyl(0.165, 0.165, 0.02, 14), fill, 0, 0.15, 0);
    if (c1 === '#E23A5B') { for (let i = 0; i < 6; i++) i % 2 ? b.add(ico(0.04, 1), c2, Math.cos(i * TAU / 6) * 0.105, 0.185, Math.sin(i * TAU / 6) * 0.105) : berry(b, Math.cos(i * TAU / 6) * 0.105, 0.185, Math.sin(i * TAU / 6) * 0.105, 0.95, c1); berry(b, 0, 0.2, 0, 1.15, c1); }
    else for (let i = 0; i < 7; i++) { const r = i ? 0.105 : 0; b.add(cone(0.05, 0.09, 7), i % 2 ? c1 : c2, Math.cos(i * TAU / 6) * r, 0.2 + (i ? 0 : 0.02), Math.sin(i * TAU / 6) * r); }
  },
  cookies(b, g, [c, nut]) {
    [[-0.08, 0.085, 0.05], [0.09, 0.085, 0.02], [0, 0.135, -0.02], [-0.02, 0.085, -0.12]].forEach(([x, y, z], i) => { b.add(cyl(0.095, 0.105, 0.05, 11), c, x, y, z, { r: [0, i, 0] }); b.add(sph(0.045, 6, 4), nut, x, y + 0.03, z, { s: [1.2, 0.4, 0.7], r: [0, i * 1.2, 0] }); });
  },
  roll(b, g, [c, d, ice]) {
    b.add(cyl(0.18, 0.185, 0.13, 14), c, 0, 0.125, 0);
    [0.155, 0.1, 0.045].forEach((r, i) => b.add(tor(r, 0.027, 6, 16), i % 2 ? d : c, 0, 0.19, 0, { r: [H, 0, 0] }));
    for (let i = 0; i < 5; i++) b.add(cyl(0.02, 0.03, 0.03 + (i % 2) * 0.05, 7), ice, Math.cos(i * 1.3) * 0.14, 0.2 - (i % 2) * 0.01, Math.sin(i * 1.3) * 0.14);
    b.add(cyl(0.11, 0.13, 0.025, 12), ice, 0, 0.215, 0);
  },
  slice(b, g, [cake, cream, top, bit]) {
    const w = (h, c, y, r = 0.36) => b.add(cyl(r, r, h, 5, false, -0.42, 0.84), c, 0, y, -0.18);
    const wedge = (h, c, y, r = 0.36) => { // closed wedge: two side walls plus arc
      w(h, c, y, r);
      [-0.42, 0.42].forEach((a) => b.add(box(0.006, h, r), c, Math.sin(a) * r / 2, y, -0.18 + Math.cos(a) * r / 2, { r: [0, a, 0] }));
    };
    wedge(0.07, cake, 0.095); wedge(0.025, cream, 0.142); wedge(0.07, cake, 0.19); wedge(0.03, top, 0.24);
    if (bit === '#E8354F') { berry(b, 0, 0.29, 0.07, 1.3); } else b.add(ico(0.045, 1), bit, 0, 0.275, 0.08);
    b.add(sph(0.045, 7, 5), '#FFF9F0', -0.17, 0.09, 0.1); b.add(sph(0.03, 7, 5), '#FFF9F0', -0.17, 0.125, 0.1);
  },
  cupcake(b, g, [wrap, frost, top]) {
    b.add(cyl(0.135, 0.095, 0.14, 12), wrap, 0, 0.13, 0);
    [[0.135, 0.22], [0.105, 0.27], [0.07, 0.315]].forEach(([r, y]) => b.add(sph(r, 10, 6), frost, 0, y, 0, { s: [1, 0.45, 1] }));
    berry(b, 0, 0.37, 0, 1.1, top);
  },
  muffin(b, g, [wrap, cake, dot]) {
    b.add(cyl(0.135, 0.1, 0.15, 12), wrap, 0, 0.135, 0); b.add(ico(0.165, 2), cake, 0, 0.225, 0, { s: [1, 0.62, 1] });
    scatter(b, 7, 0.12, 0.27, () => ico(0.026), [dot], { dome: 0.055 });
  },
  donut(b, g, [d, ice]) {
    b.add(tor(0.125, 0.072, 8, 16), d, 0, 0.125, 0, { r: [H, 0, 0] }); b.add(tor(0.125, 0.069, 8, 16), ice, 0, 0.15, 0, { r: [H, 0, 0], s: [1, 1, 0.8] });
    const cs = ['#FFFFFF', '#FFE05C', '#8FD0F5', '#7A3E24', '#B9E58F'];
    for (let i = 0; i < 16; i++) { const a = i * 0.785 + 0.2, r = 0.09 + (i % 3) * 0.033; b.add(box(0.034, 0.012, 0.012), cs[i % 5], Math.cos(a) * r, 0.206 - Math.abs(r - 0.125) * 0.35, Math.sin(a) * r, { r: [0, i * 1.7, 0] }); }
  },
  brownie(b, g, [c, d, nut]) {
    b.add(box(0.2, 0.1, 0.2), c, -0.05, 0.11, 0.03, { r: [0, 0.3, 0] }); b.add(box(0.2, 0.02, 0.2), d, -0.05, 0.165, 0.03, { r: [0, 0.3, 0] });
    b.add(box(0.18, 0.09, 0.18), c, 0.05, 0.215, -0.03, { r: [0, -0.35, 0.05] }); b.add(box(0.18, 0.02, 0.18), d, 0.05, 0.266, -0.03, { r: [0, -0.35, 0.05] });
    [[0, 0.02], [0.08, -0.04], [0.04, -0.09]].forEach(([x, z], i) => b.add(ico(0.026), nut, x, 0.285, z, { r: [i, i, 0] }));
  },
  macaron(b, g, cs) {
    [[-0.1, 0.06, 0.06], [0.1, 0.06, 0.04], [0, 0.06, -0.11]].forEach(([x, y, z], i) => { const c = cs[i]; b.add(sph(0.095, 12, 5, 0, TAU, 0, H), c, x, y + 0.03, z, { s: [1, -0.4, 1] }); b.add(cyl(0.085, 0.085, 0.03, 12), '#FFF6EC', x, y + 0.045, z); b.add(cyl(0.095, 0.095, 0.02, 12), c, x, y + 0.065, z); b.add(sph(0.095, 12, 5, 0, TAU, 0, H), c, x, y + 0.075, z, { s: [1, 0.5, 1] }); });
  },
  eclair(b, g, [c, choc, line]) {
    b.add(new THREE.CapsuleGeometry(0.085, 0.24, 4, 10), c, 0, 0.13, 0, { r: [0, 0, H] }); b.add(new THREE.CapsuleGeometry(0.075, 0.23, 4, 10), choc, 0, 0.165, 0, { r: [0, 0, H], s: [0.75, 1, 0.95] });
    for (let i = 0; i < 6; i++) b.add(box(0.012, 0.014, 0.1), line, -0.13 + i * 0.052, 0.222, 0, { r: [0, i % 2 ? 0.5 : -0.5, 0] });
  },
  pops(b, g, cs) {
    cs.forEach((c, i) => { const x = (i - 1) * 0.12, z = i === 1 ? -0.07 : 0.04; b.add(cyl(0.01, 0.01, 0.18, 6), '#FFF', x, 0.14, z); b.add(ico(0.078, 2), c, x, 0.27, z); b.add(tor(0.06, 0.009, 5, 12), cs[(i + 2) % 3], x, 0.3, z, { r: [H, 0, 0] }); });
  },
  rice(b, g, [rice, main, side, green]) {
    b.add(sph(0.12, 12, 6, 0, TAU, 0, H), rice, -0.07, 0.06, -0.05, { s: [1, 0.95, 1] }); b.add(ico(0.022), '#7A3E1E', -0.07, 0.18, -0.05);
    [[0.08, 0.02, 0.07], [0.13, 0.05, -0.02], [0.05, 0.1, 0.05], [0.12, 0.1, 0.055]].forEach(([x, z, r], i) => b.add(ico(r * 0.95), main, x, 0.095, z, { r: [i, i, i], s: [1, 0.8, 1] }));
    b.add(cyl(0.055, 0.055, 0.02, 10), side, 0.09, 0.07, -0.11);
    [0, 1, 2].forEach((i) => b.add(cyl(0.045, 0.045, 0.014, 10), i === 1 ? '#D9EDB0' : green, -0.12 + i * 0.045, 0.075 + i * 0.012, 0.12, { r: [0.3, 0, 0] }));
  },
  curry(b, g, [rice, curry, cracker, green]) {
    b.add(sph(0.11, 12, 6, 0, TAU, 0, H), rice, 0.04, 0.06, 0.07); b.add(ico(0.02), '#7A3E1E', 0.04, 0.17, 0.07);
    b.add(cyl(0.1, 0.07, 0.09, 14), '#FFFFFF', 0.02, 0.105, -0.11); b.add(cyl(0.085, 0.085, 0.012, 14), curry, 0.02, 0.15, -0.11);
    [[0, 0], [0.04, 0.03], [-0.03, 0.03]].forEach(([x, z]) => b.add(ico(0.028), '#7C3F17', 0.02 + x, 0.16, -0.11 + z));
    b.add(box(0.12, 0.012, 0.11), cracker, -0.14, 0.1, 0.0, { r: [0.25, 0.3, 0.3] }); b.add(box(0.12, 0.012, 0.11), cracker, -0.13, 0.12, 0.05, { r: [0.1, 0.8, 0.35] });
    scatter(b, 5, 0.05, 0.075, () => ico(0.024), [green, '#FFFFFF']); b.add(ico(0.03), green, 0.17, 0.08, 0.02);
  },
  noodles(b, g, [noodle, bit, green, sauce]) {
    [[0.15, 0.08], [0.12, 0.11], [0.085, 0.145], [0.045, 0.17]].forEach(([r, y], i) => { b.add(tor(r, 0.03, 5, 14), noodle, 0, y, 0, { r: [H + 0.12, 0, i * 1.7] }); b.add(tor(r * 0.8, 0.022, 5, 12), noodle, 0.01, y + 0.02, 0.01, { r: [H - 0.2, 0.15, i] }); });
    if (sauce) { b.add(ico(0.1, 1), bit, 0, 0.18, 0, { s: [1.1, 0.5, 1.1], jit: 0.15 }); scatter(b, 6, 0.09, 0.2, () => ico(0.026), [bit, '#B84A2B'], { dome: 0.03 }); }
    else scatter(b, 7, 0.12, 0.15, (i) => (bit === '#FF8A5C' ? tor(0.028, 0.014, 5, 8, 4) : bit === '#FFFFFF' ? tor(0.03, 0.012, 5, 9) : box(0.05, 0.035, 0.04)), [bit], { dome: 0.06 });
    scatter(b, 5, 0.08, 0.17, () => box(0.03, 0.012, 0.012), [green], { dome: 0.05, a: 1 });
    if (!sauce) [0, 1].forEach((i) => b.add(cyl(0.05, 0.05, 0.014, 10), i ? '#D9EDB0' : '#6DAE4C', -0.17, 0.1 + i * 0.015, 0.05 + i * 0.05, { r: [0, 0, 0.7] }));
  },
  frenchtoast(b, g, [bread, cream, fruit]) {
    b.add(box(0.24, 0.08, 0.22), bread, -0.02, 0.1, 0.01, { r: [0, 0.2, 0] }); b.add(box(0.22, 0.08, 0.2), '#EDB966', 0.02, 0.18, -0.01, { r: [0.05, -0.25, 0] });
    b.add(sph(0.06, 9, 6), cream, 0.0, 0.245, 0, { s: [1, 0.7, 1] }); berry(b, 0.02, 0.3, 0.01, 1.1, fruit); berry(b, 0.15, 0.1, 0.12, 0.9, fruit); b.add(ico(0.03, 1), '#4F53A8', -0.16, 0.085, 0.12); b.add(ico(0.03, 1), '#4F53A8', -0.11, 0.085, 0.16);
    b.add(cyl(0.1, 0.1, 0.01, 12), '#C9782B', 0.05, 0.222, 0.04);
  },
  toast(b, g, [bread, avo, white, yolk]) {
    [[-0.08, 0.04, 0.3], [0.09, -0.04, 0.1]].forEach(([x, z, r], i) => { b.add(box(0.17, 0.045, 0.24), bread, x, 0.085 + i * 0.02, z, { r: [0, r, 0] }); b.add(box(0.14, 0.035, 0.2), avo, x, 0.12 + i * 0.02, z, { r: [0, r, 0] }); });
    b.add(cyl(0.068, 0.075, 0.018, 10), white, 0.09, 0.168, -0.04); b.add(sph(0.034, 8, 5), yolk, 0.09, 0.178, -0.04, { s: [1, 0.7, 1] });
    [[-0.09, 0.0], [-0.06, 0.07], [-0.11, 0.1]].forEach(([x, z]) => b.add(ico(0.026, 1), '#E8443A', x, 0.15, z));
  },
  brunch(b) {
    b.add(cyl(0.08, 0.085, 0.016, 10), '#FFFFFF', -0.09, 0.072, -0.07); b.add(sph(0.036, 8, 5), '#FFB52A', -0.09, 0.085, -0.07, { s: [1, 0.7, 1] });
    [0, 1].forEach((i) => b.add(new THREE.CapsuleGeometry(0.028, 0.11, 3, 8), '#A5512F', 0.1, 0.09, -0.1 + i * 0.065, { r: [0, 0, H + 0.1] }));
    b.add(box(0.12, 0.13, 0.04), '#DDA04F', 0.13, 0.12, 0.07, { r: [-0.35, -0.7, 0] }); b.add(box(0.12, 0.13, 0.04), '#E9B768', 0.08, 0.12, 0.11, { r: [-0.35, -0.7, 0] });
    b.add(cyl(0.055, 0.045, 0.05, 10), '#FFF', -0.05, 0.085, 0.12); b.add(cyl(0.047, 0.047, 0.01, 10), '#C9501F', -0.05, 0.112, 0.12);
    b.add(sph(0.045, 8, 5, 0, TAU, 0, H), '#E8443A', -0.17, 0.06, 0.05); scatter(b, 4, 0.04, 0.075, () => ico(0.024), ['#7DB35C']);
  },
  friedrice(b, g, [rice, white, yolk, green]) {
    b.add(ico(0.16, 1), rice, -0.01, 0.07, 0, { s: [1.1, 0.75, 1.1], jit: 0.2 }); scatter(b, 14, 0.15, 0.1, () => ico(0.02), ['#F0A85A', green, '#E8443A', '#C9672A'], { dome: 0.08 });
    b.add(cyl(0.095, 0.11, 0.018, 9), white, 0.0, 0.2, 0, { r: [0.12, 0, 0] }); b.add(sph(0.042, 8, 5), yolk, 0, 0.215, 0, { s: [1, 0.7, 1] });
    [0, 1, 2].forEach((i) => b.add(cyl(0.045, 0.045, 0.012, 10), i % 2 ? '#D9EDB0' : green, 0.18, 0.08 + i * 0.012, -0.06 + i * 0.045, { r: [0, 0, -0.4] }));
  },
  waffle(b, g, [c, cream, fruit]) {
    b.add(box(0.3, 0.045, 0.3), c, 0, 0.085, 0, { r: [0, 0.3, 0] });
    const q = new Build(); for (let i = -2; i <= 2; i++) { q.add(box(0.3, 0.03, 0.022), '#EBB05F', 0, 0.12, i * 0.066); q.add(box(0.022, 0.03, 0.3), '#EBB05F', i * 0.066, 0.12, 0); }
    b.add(q.geo(), '#EBB05F', 0, 0, 0, { r: [0, 0.3, 0] });
    b.add(sph(0.065, 9, 6), cream, 0, 0.165, 0); b.add(sph(0.04, 8, 5), cream, 0, 0.225, 0); berry(b, 0.09, 0.17, 0.05, 1.1, fruit); berry(b, -0.08, 0.17, 0.07, 1, fruit); b.add(ico(0.03, 1), '#4F53A8', 0.03, 0.155, -0.09);
  },
  pancakes(b, g, [c, edge, butter]) {
    for (let i = 0; i < 4; i++) { b.add(cyl(0.15, 0.15, 0.05, 16), edge, (i % 2) * 0.012, 0.088 + i * 0.058, 0); b.add(cyl(0.142, 0.15, 0.012, 16), c, (i % 2) * 0.012, 0.117 + i * 0.058, 0); }
    b.add(cyl(0.09, 0.1, 0.01, 12), '#B9691F', 0, 0.302, 0); b.add(box(0.03, 0.1, 0.03), '#B9691F', 0.12, 0.26, 0.07); b.add(box(0.075, 0.035, 0.075), butter, 0, 0.322, 0, { r: [0, 0.5, 0] });
  },
  benedict(b, g, [bun, ham, sauce]) {
    [[-0.09, 0.05], [0.09, -0.04]].forEach(([x, z]) => { b.add(cyl(0.088, 0.088, 0.045, 12), bun, x, 0.085, z); b.add(cyl(0.095, 0.095, 0.018, 9), ham, x, 0.115, z); b.add(sph(0.075, 10, 6), '#FFFFFF', x, 0.15, z, { s: [1, 0.65, 1] }); b.add(sph(0.062, 9, 6), sauce, x, 0.175, z, { s: [1, 0.55, 1] }); b.add(box(0.02, 0.012, 0.035), '#6DAE4C', x, 0.212, z); });
    [0, 1, 2].forEach((i) => b.add(cyl(0.012, 0.012, 0.17, 6), '#76B352', 0.05 + i * 0.03, 0.075, 0.12, { r: [H, 0, 0.4] }));
  },
  bagel(b, g, [bun, cheese, fish, green]) {
    b.add(tor(0.105, 0.06, 7, 14), bun, 0, 0.09, 0, { r: [H, 0, 0], s: [1, 1, 0.6] }); b.add(cyl(0.15, 0.15, 0.03, 12), cheese, 0, 0.13, 0); b.add(cyl(0.165, 0.16, 0.022, 7), fish, 0.01, 0.155, 0.01, { r: [0.05, 0.4, 0] }); b.add(cyl(0.16, 0.165, 0.014, 6), green, 0, 0.172, 0);
    b.add(tor(0.105, 0.06, 7, 14), bun, 0.02, 0.205, 0, { r: [H, 0.1, 0], s: [1, 1, 0.7] }); for (let i = 0; i < 9; i++) b.add(ico(0.01), '#FFF3D6', 0.02 + Math.cos(i * 0.7) * 0.1, 0.25, Math.sin(i * 0.7) * 0.1);
  },
  burger(b, g, [bun, meat, green, tom]) {
    b.add(cyl(0.135, 0.12, 0.045, 14), bun, -0.05, 0.085, 0); b.add(ico(0.14, 1), meat, -0.05, 0.13, 0, { s: [1.08, 0.3, 1.08] }); b.add(cyl(0.15, 0.15, 0.016, 7), green, -0.05, 0.165, 0); b.add(cyl(0.12, 0.12, 0.02, 12), tom, -0.05, 0.182, 0); b.add(sph(0.14, 12, 6, 0, TAU, 0, H), bun, -0.05, 0.19, 0, { s: [1, 0.75, 1] });
    scatter(b, 6, 0.08, 0.27, () => ico(0.01), ['#FFF3D6'], { dome: 0.02 }); for (let i = 0; i < 6; i++) b.add(box(0.024, 0.12, 0.024), '#FFCB4A', 0.14 + (i % 2) * 0.03, 0.1, -0.08 + i * 0.03, { r: [i % 2 ? 0.6 : -0.5, 0, 0.9] });
  },
  omelette(b, g, [egg, mush, green]) {
    b.add(sph(0.18, 12, 7), egg, 0, 0.09, 0, { s: [1, 0.4, 0.6], r: [0, 0.3, 0] }); [[-0.08, 0.05], [0, 0.02], [0.08, -0.02]].forEach(([x, z], i) => { b.add(sph(0.036, 8, 4, 0, TAU, 0, H), mush, x, 0.17 - Math.abs(i - 1) * 0.018, z); b.add(cyl(0.014, 0.014, 0.03, 6), '#EAD8C2', x, 0.16 - Math.abs(i - 1) * 0.018, z); });
    scatter(b, 6, 0.06, 0.08, () => ico(0.028), [green, '#A6D86F', '#E8443A'], { opt: {} }); [[0.1, 0.13], [0.15, 0.09], [0.06, 0.16]].forEach(([x, z], i) => b.add(ico(0.034), i % 2 ? '#A6D86F' : green, x, 0.085, z));
  },
  bowl(b, g, [fill, c1, c2, c3]) {
    b.add(lathe([[0.001, 0.055], [0.1, 0.055], [0.19, 0.15], [0.205, 0.2], [0.185, 0.2], [0.17, 0.15]], 16), PLATE.Food, 0, 0, 0); b.add(cyl(0.18, 0.18, 0.012, 16), fill, 0, 0.18, 0);
    scatter(b, 12, 0.14, 0.19, (i) => (i % 3 ? ico(0.034) : tor(0.026, 0.013, 5, 8, 4.5)), [c1, fill, c2, c3], { dome: 0.045 });
  },
};

/* Ingredient models, rendered into the icon atlas for the prep board. */
const FOODS = {
  mugful: (b, c, d) => { b.add(cyl(0.16, 0.12, 0.22, 16), c, 0, 0.11, 0); b.add(cyl(0.135, 0.135, 0.02, 16), d, 0, 0.22, 0); b.add(tor(0.07, 0.022, 6, 12), c, 0.18, 0.12, 0); },
  carton: (b, c, d) => { b.add(box(0.2, 0.28, 0.2), c, 0, 0.14, 0, { r: [0, 0.2, 0] }); b.add(box(0.205, 0.1, 0.205), d, 0, 0.12, 0, { r: [0, 0.2, 0] }); b.add(cyl(0.02, 0.15, 0.1, 4), d, 0, 0.33, 0, { r: [0, 0.2 + PI / 4, 0] }); b.add(box(0.2, 0.05, 0.02), c, 0, 0.39, 0, { r: [0, 0.2, 0] }); },
  bowl: (b, c, d) => { b.add(cyl(0.21, 0.12, 0.13, 16), d, 0, 0.065, 0); b.add(sph(0.185, 14, 6, 0, TAU, 0, H), c, 0, 0.12, 0, { s: [1, 0.65, 1], jit: 0.05 }); },
  strawberry: (b) => { berry(b, -0.08, 0.13, 0.02, 3); berry(b, 0.13, 0.09, 0.06, 2.2); },
  tin: (b, c, d) => { b.add(cyl(0.15, 0.15, 0.3, 16), d, 0, 0.15, 0); b.add(cyl(0.153, 0.153, 0.13, 16), '#FFF6EA', 0, 0.15, 0); b.add(cyl(0.135, 0.135, 0.02, 16), c, 0, 0.3, 0); b.add(tor(0.145, 0.014, 5, 18), '#D9D3DA', 0, 0.3, 0, { r: [H, 0, 0] }); },
  block: (b, c) => { b.add(box(0.34, 0.14, 0.22), c, -0.02, 0.07, 0, { r: [0, 0.3, 0] }); b.add(box(0.06, 0.13, 0.22), c, 0.2, 0.05, 0.1, { r: [0, 0.3, -0.5] }); },
  bottle: (b, c, d) => { b.add(cyl(0.11, 0.12, 0.26, 14), c, 0, 0.13, 0); b.add(cyl(0.04, 0.11, 0.09, 14), c, 0, 0.3, 0); b.add(cyl(0.045, 0.045, 0.08, 10), d, 0, 0.38, 0); b.add(cyl(0.123, 0.123, 0.1, 14), '#FFFFFF', 0, 0.13, 0); b.add(ico(0.035), d, 0.08, 0.13, 0.09); },
  bar: (b, c) => { b.add(box(0.36, 0.05, 0.26), c, 0, 0.1, 0, { r: [0.25, 0.3, 0] }); const q = new Build(); for (let i = -1; i < 2; i++) for (let j = -1; j < 1; j++) q.add(box(0.1, 0.035, 0.105), '#7A432B', i * 0.115, 0.03, 0.06 + j * 0.12); b.add(q.geo(), '#7A432B', 0, 0.1, 0, { r: [0.25, 0.3, 0] }); },
  fruit: (b, c, d) => { b.add(sph(0.17, 14, 10), c, 0, 0.16, 0, { s: [1.2, 0.95, 0.9], r: [0, 0.4, 0.25], smooth: true }); b.add(sph(0.1, 10, 7), d, 0.12, 0.2, 0.04, { s: [1, 1, 1] }); b.add(sph(0.07, 6, 4), '#5DAE59', 0.02, 0.33, 0, { s: [1.5, 0.3, 0.7], r: [0, 0, 0.4] }); },
  half: (b, c, d) => { b.add(sph(0.15, 14, 9), c, -0.1, 0.14, -0.06, { s: [1, 1, 1] }); b.add(sph(0.16, 14, 6, 0, TAU, 0, H), c, 0.08, 0.13, 0.08, { r: [-2.2, 0.0, -0.4] }); b.add(cyl(0.135, 0.135, 0.02, 16), d, 0.085, 0.138, 0.088, { r: [0.94, 0, -0.4] }); c === '#4E7A36' ? b.add(sph(0.055, 9, 6), '#7A4A2C', 0.09, 0.15, 0.1) : c === '#7A3A6B' && scatter(b, 6, 0.06, 0.155, () => ico(0.016), ['#3A1F2C'], { opt: {} }); },
  flowers: (b, c, d) => { flower(b, -0.09, 0.06, 0.04, 4.2, c, d); flower(b, 0.12, 0.07, -0.05, 3.6, c, d); flower(b, 0.07, 0.05, 0.15, 2.8, c, d); },
  berries: (b, c, d) => [[-0.1, 0.09, 0.05], [0.09, 0.09, 0.08], [0.01, 0.09, -0.1], [0, 0.2, 0.01]].forEach(([x, y, z], i) => { b.add(ico(0.1, 1), i % 2 ? d : c, x, y, z); b.add(ico(0.03), i % 2 ? c : d, x, y + 0.085, z); }),
  cubes: (b, c) => [[-0.09, 0.08, 0.04, 0.3], [0.11, 0.08, 0, 0.9], [0.0, 0.22, 0.01, 0.1]].forEach(([x, y, z, r]) => b.add(box(0.16, 0.15, 0.16), c, x, y, z, { r: [0, r, 0], jit: 0.04 })),
  jar: (b, c, d) => { b.add(cyl(0.14, 0.15, 0.24, 14), c, 0, 0.12, 0); b.add(cyl(0.15, 0.15, 0.06, 14), d, 0, 0.27, 0); b.add(box(0.14, 0.1, 0.02), '#FFFFFF', 0.09, 0.12, 0.115, { r: [0, 0.7, 0] }); },
  sprigs: (b, c) => [-0.1, 0, 0.1].forEach((x, i) => { b.add(cyl(0.01, 0.01, 0.3, 5), '#6FA36A', x * 0.6, 0.13, 0, { r: [0, 0, -x * 2.4] }); for (let k = 0; k < 5; k++) b.add(ico(0.036 - k * 0.003), c, x * (0.9 + k * 0.17), 0.2 + k * 0.045 + (i === 1 ? 0.03 : 0), 0, { jit: 0.1 }); }),
  sack: (b, c, d) => { b.add(ico(0.2, 1), c, 0, 0.16, 0, { s: [0.95, 0.95, 0.8], jit: 0.03 }); b.add(cyl(0.11, 0.07, 0.09, 10), c, 0, 0.36, 0); b.add(tor(0.075, 0.018, 5, 12), d, 0, 0.32, 0, { r: [H, 0, 0] }); b.add(cyl(0.07, 0.07, 0.02, 12), d, 0.09, 0.17, 0.13, { r: [H, 0, -0.6] }); },
  egg: (b, c) => { [[-0.08, 0.02, c], [0.11, 0.07, '#FFF3E6']].forEach(([x, z, k]) => b.add(sph(0.13, 14, 10), k, x, 0.15, z, { s: [0.9, 1.2, 0.9], smooth: true })); },
  swirl: (b, c, d) => { b.add(cyl(0.2, 0.12, 0.12, 16), d, 0, 0.06, 0); [[0.16, 0.14], [0.12, 0.21], [0.07, 0.27]].forEach(([r, y]) => b.add(sph(r, 12, 6), c, 0, y, 0, { s: [1, 0.45, 1] })); b.add(cone(0.035, 0.08, 8), c, 0, 0.33, 0); },
  nuts: (b, c) => [[-0.1, 0.05, 0.3], [0.09, 0.09, 1.2], [0.0, -0.09, 2.2]].forEach(([x, z, r], i) => b.add(sph(0.11, 8, 6), i === 1 ? '#DDA468' : c, x, 0.07, z, { s: [1.25, 0.6, 0.75], r: [0, r, 0] })),
  wedge: (b, c) => { b.add(cyl(0.34, 0.34, 0.17, 1, false, 0, 0.01), c, 0, 0.1, 0); b.add(cyl(0.2, 0.2, 0.18, 3), c, 0, 0.1, 0, { s: [1.15, 1, 0.8] }); [[0.05, 0.13, 0.1], [-0.06, 0.07, 0.11], [0.12, 0.07, 0.03]].forEach(([x, y, z]) => b.add(sph(0.032, 7, 5), '#E39A1F', x, y, z)); },
  sticks: (b, c) => [[-0.05, 0.05, 0.4], [0.05, 0.05, 0.5], [0, 0.13, 0.35]].forEach(([x, y, r]) => { b.add(cyl(0.045, 0.045, 0.4, 9), c, x, y, x, { r: [H, 0, r] }); b.add(cyl(0.022, 0.022, 0.405, 7), '#6B3A1A', x, y, x, { r: [H, 0, r] }); }),
  leaves: (b, c) => [-0.5, 0.15, 0.7].forEach((r, i) => { b.add(sph(0.17, 8, 6), i === 1 ? '#97CC6E' : c, Math.sin(r) * 0.12, 0.17, i * 0.04 - 0.04, { s: [0.5, 1.15, 0.16], r: [0, 0.6, -r] }); b.add(cyl(0.012, 0.012, 0.3, 5), '#D9EDB0', Math.sin(r) * 0.12 + 0.02, 0.17, i * 0.04, { r: [0, 0, -r] }); }),
  sprinkles: (b) => { b.add(cyl(0.2, 0.13, 0.12, 16), '#9FD3F2', 0, 0.06, 0); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt(i / 30); b.add(box(0.065, 0.022, 0.022), ['#FF7DB2', '#FFE05C', '#8FD0F5', '#B9E58F', '#FFFFFF'][i % 5], Math.cos(a) * r, 0.14 + (0.17 - r) * 0.4, Math.sin(a) * r, { r: [0, i * 1.7, 0.2] }); } },
  drumstick: (b, c) => { b.add(ico(0.16, 1), c, -0.06, 0.15, 0, { s: [1.15, 0.9, 0.9], jit: 0.08 }); b.add(cyl(0.032, 0.045, 0.22, 8), '#FFF3E0', 0.16, 0.18, 0, { r: [0, 0, -H + 0.25] }); [-0.03, 0.03].forEach((z) => b.add(sph(0.04, 7, 5), '#FFF3E0', 0.27, 0.21, z)); },
  chop: (b, c) => { b.add(cyl(0.16, 0.16, 0.08, 12), c, -0.06, 0.12, 0, { s: [1.1, 1, 0.85], r: [0.5, 0, 0] }); b.add(tor(0.155, 0.024, 5, 16), '#FFE3D3', -0.06, 0.13, 0, { r: [H + 0.5, 0, 0], s: [1.1, 0.85, 1] }); b.add(cyl(0.026, 0.03, 0.26, 7), '#FFF3E0', 0.18, 0.13, 0, { r: [0, 0, H] }); },
  steak: (b, c) => { b.add(cyl(0.21, 0.21, 0.08, 9), c, 0, 0.13, 0, { s: [1.1, 1, 0.75], r: [0.6, 0.3, 0] }); [-0.09, 0, 0.09].forEach((x) => b.add(box(0.02, 0.014, 0.22), '#FFE6E0', x, 0.18, 0.03, { r: [0.6, 0.3, 0] })); },
  chili: (b, c) => { [[0, 0], [0.12, 0.7]].forEach(([z, r]) => { b.add(cone(0.05, 0.36, 8), c, 0, 0.07, z, { r: [0, r, H + 0.12] }); b.add(cyl(0.018, 0.03, 0.08, 6), '#5DAE59', 0.2 * Math.cos(r), 0.09, z - 0.2 * Math.sin(r), { r: [0, r, H] }); }); },
  nest: (b, c) => [[0.17, 0.05], [0.14, 0.1], [0.1, 0.15], [0.05, 0.19]].forEach(([r, y], i) => { b.add(tor(r, 0.036, 5, 16), c, 0, y, 0, { r: [H + 0.12, 0, i], jit: 0.06 }); b.add(tor(r * 0.8, 0.026, 5, 14), '#FFFFFF', 0.01, y + 0.02, 0, { r: [H - 0.2, 0.15, i] }); }),
  prawn: (b, c) => { for (let i = 0; i < 7; i++) { const a = -0.6 + i * 0.52; b.add(sph(0.075 - i * 0.006, 8, 6), i % 2 ? '#FFB391' : c, Math.cos(a) * 0.13, 0.17 + Math.sin(a) * 0.13, 0); } b.add(cone(0.07, 0.09, 4), c, 0.13, 0.01, 0, { s: [1, 1, 0.4] }); },
  squid: (b, c) => { b.add(cone(0.12, 0.26, 10), c, 0, 0.3, 0); b.add(box(0.26, 0.05, 0.03), c, 0, 0.36, 0, { r: [0, 0.3, 0.0] }); [-0.045, 0.045].forEach((x) => b.add(sph(0.022, 7, 5), '#2B1A22', x + 0.04, 0.2, 0.1)); b.add(sph(0.085, 9, 6), c, 0, 0.17, 0); for (let i = 0; i < 6; i++) b.add(cyl(0.018, 0.012, 0.16, 6), '#EBC7D6', Math.cos(i) * 0.07, 0.07, Math.sin(i) * 0.07, { r: [Math.sin(i) * 0.4, 0, -Math.cos(i) * 0.4] }); },
  bread: (b, c, d) => [-0.07, 0.07].forEach((z, i) => { b.add(box(0.27, 0.2, 0.08), c, i * 0.05, 0.11, z, { r: [-0.15, 0.25, 0] }); b.add(cyl(0.085, 0.085, 0.08, 10), c, -0.06 + i * 0.05, 0.22, z, { r: [H - 0.15, 0, -0.25] }); b.add(cyl(0.085, 0.085, 0.08, 10), c, 0.06 + i * 0.05, 0.22, z - 0.03, { r: [H - 0.15, 0, -0.25] }); if (i) b.add(box(0.21, 0.2, 0.02), d, 0.06, 0.13, z + 0.042, { r: [-0.15, 0.25, 0] }); }),
  tomato: (b, c) => { b.add(sph(0.18, 14, 9), c, 0, 0.15, 0, { s: [1, 0.82, 1], smooth: true }); for (let i = 0; i < 5; i++) b.add(sph(0.05, 5, 4), '#5DAE59', Math.cos(i * 1.257) * 0.05, 0.3, Math.sin(i * 1.257) * 0.05, { s: [1.3, 0.3, 0.6], r: [0, -i * 1.257, 0] }); },
  mushroom: (b, c) => [[-0.07, 0, 1], [0.13, 0.08, 0.7]].forEach(([x, z, k]) => { b.add(cyl(0.05 * k, 0.06 * k, 0.17 * k, 9), '#FFF3E0', x, 0.085 * k, z); b.add(sph(0.16 * k, 12, 6, 0, TAU, 0, H), c, x, 0.16 * k, z, { s: [1, 0.85, 1] }); [[0.05, 0.05], [-0.06, 0.03], [0.02, -0.07]].forEach(([p, q]) => b.add(sph(0.022 * k, 6, 4), '#F2DCC6', x + p * k, (0.16 + 0.115) * k, z + q * k)); }),
  sausage: (b, c) => [-0.07, 0.07].forEach((z) => { b.add(new THREE.CapsuleGeometry(0.065, 0.24, 4, 10), c, 0, 0.07, z, { r: [0, 0.35, H] }); [-0.07, 0, 0.07].forEach((x) => b.add(box(0.014, 0.012, 0.08), '#7A2F1A', x, 0.136, z - x * 0.3, { r: [0, 0.9, 0] })); }),
};
function makeIngredient(id) { const [, shape, ...cols] = INGREDIENTS[id], b = new Build(); FOODS[shape](b, ...cols); return b.mesh(MAT, false, false); }

const dishCache = new Map();
function dishGeos(id) {
  if (!dishCache.has(id)) {
    const it = BY_ID[id], b = new Build(), g = new Build(), [shape, ...cols] = it.art;
    if (it.category === 'Food') { b.add(cyl(0.28, 0.18, 0.05, 22), it.plateColor, 0, 0.025, 0); b.add(cyl(0.225, 0.225, 0.012, 22), '#C4E6FA', 0, 0.052, 0); }
    if (it.category === 'Baked') { b.add(cyl(0.27, 0.2, 0.05, 8), it.plateColor, 0, 0.025, 0); b.add(cyl(0.22, 0.22, 0.012, 8), '#CBC5DE', 0, 0.052, 0); }
    SHAPES[shape](b, g, cols);
    dishCache.set(id, { solid: b.geo(), glass: g.empty ? null : g.geo() });
  }
  return dishCache.get(id);
}
function makeDish(id) {
  const { solid, glass } = dishGeos(id), o = new THREE.Group(), m = new THREE.Mesh(solid, MAT);
  m.castShadow = true; o.add(m);
  if (glass) { const k = new THREE.Mesh(glass, GLASS); k.renderOrder = 2; o.add(k); }
  return o;
}
const dirtyGeo = {};
function makeDirty(cat) {
  if (!dirtyGeo[cat]) {
    const b = new Build();
    if (cat === 'Beverages') { b.add(cyl(0.14, 0.1, 0.24, 12, true), '#FFE3EE', 0, 0.12, 0); b.add(cyl(0.11, 0.1, 0.05, 12), '#B98256', 0, 0.03, 0); b.add(cyl(0.015, 0.015, 0.3, 6), PINK, 0.03, 0.2, 0, { r: [0, 0, -0.35] }); }
    else { const s = cat === 'Food' ? 22 : 8; b.add(cyl(0.27, 0.18, 0.05, s), PLATE[cat], 0, 0.025, 0); b.add(cyl(0.22, 0.22, 0.012, s), cat === 'Food' ? '#C4E6FA' : '#CBC5DE', 0, 0.052, 0); scatter(b, 7, 0.14, 0.065, () => ico(0.02), ['#C98B4A', '#8A5630', '#E9C48D']); b.add(box(0.28, 0.012, 0.024), '#E8E2EA', 0.02, 0.075, 0.05, { r: [0, 0.6, 0] }); }
    dirtyGeo[cat] = b.geo();
  }
  const m = new THREE.Mesh(dirtyGeo[cat], MAT); m.castShadow = true; return m;
}

/* ---- People ---- Origin at the feet, facing +z, about 1.5 units tall. */
function makePerson(o) {
  const root = new THREE.Group(), body = new Build(), head = new Build(), legL = new Build(), legR = new Build(), armL = new Build(), armR = new Build();
  const skin = o.skin, top = o.top, bottom = o.bottom || top, shoe = o.shoe || '#5A3A44';
  // torso
  body.add(cyl(0.13, 0.165, 0.42, 10), top, 0, 0.68, 0, { s: [1.1, 1, 0.82] });
  body.add(cyl(0.05, 0.06, 0.1, 8), o.hijab || skin, 0, 0.92, 0);
  if (o.skirt) body.add(cyl(0.155, 0.3, 0.42, 12), bottom, 0, 0.45, 0, { s: [1.05, 1, 0.9] });
  else body.add(cyl(0.165, 0.15, 0.12, 10), bottom, 0, 0.46, 0, { s: [1.1, 1, 0.85] });
  if (o.floral) for (let i = 0; i < 34; i++) {
    const a = i * 2.399, y = 0.28 + (i / 34) * 0.56, r = y < 0.64 ? lerp(0.292, 0.165, (y - 0.25) / 0.4) : lerp(0.165, 0.14, (y - 0.64) / 0.25);
    body.add(ico(0.021), i % 4 === 3 ? '#6FA36A' : '#E0607E', Math.sin(a) * r * 1.06, y, Math.cos(a) * r * 0.9);
  }
  if (o.apron) {
    const arc = (rt, rb, h, y, c, t = 1.9) => body.add(cyl(rt, rb, h, 8, true, -t / 2, t), c, 0, y, 0, { s: [1.08, 1, 0.9] });
    if (!o.half) arc(0.15, 0.178, 0.2, 0.72, o.apron, 1.4); arc(o.skirt ? 0.18 : 0.185, o.skirt ? 0.295 : 0.21, 0.32, 0.47, o.apron, 2.3); arc(0.186, 0.193, 0.05, 0.62, o.trim, 6.28);
    body.add(box(0.13, 0.08, 0.012), o.trim, 0, 0.5, o.skirt ? 0.232 : 0.185, { r: [o.skirt ? -0.32 : -0.05, 0, 0] });
    if (!o.half) [-1, 1].forEach((s) => { body.add(box(0.03, 0.2, 0.012), o.trim, s * 0.07, 0.84, 0.115, { r: [-0.25, 0, 0] }); body.add(ico(0.06), o.trim, s * 0.06, 0.62, -0.17, { s: [1.1, 0.7, 0.5] }); });
  }
  if (o.collar) { [-1, 1].forEach((s) => body.add(box(0.075, 0.035, 0.02), '#FFFFFF', s * 0.045, 0.875, 0.105, { r: [-0.5, 0, s * 0.55] })); [0.8, 0.73, 0.66].forEach((y) => body.add(ico(0.012), '#FFFFFF', 0, y, 0.122 + (0.8 - y) * 0.07)); }
  // head
  head.add(sph(0.255, 16, 12), skin, 0, 0, 0, { smooth: true, s: [1, 0.98, 0.95] });
  [-1, 1].forEach((s) => {
    head.add(sph(0.034, 8, 6), '#2B1A22', s * 0.092, 0.0, 0.224, { s: [0.85, 1.25, 0.5], smooth: true });
    if (o.eye) head.add(sph(0.02, 7, 5), o.eye, s * 0.092, -0.008, 0.236, { s: [0.9, 1.1, 0.5], smooth: true });
    head.add(sph(0.01, 5, 4), '#FFFFFF', s * 0.092 + 0.01, 0.016, 0.244);
    head.add(sph(0.036, 8, 5), o.blush || '#F59AA6', s * 0.152, -0.066, 0.186, { s: [1, 0.6, 0.4], r: [0, s * 0.6, 0] });
    head.add(box(0.06, 0.012, 0.012), o.brow || o.hair || '#3A2620', s * 0.095, 0.068, 0.228, { r: [0, s * 0.35, s * -0.08] });
  });
  head.add(sph(0.026, 8, 4), o.lip || '#D9707C', 0, -0.09, 0.222, { s: [1.2, 0.5, 0.5] });
  const hc = o.hair || '#3A2620';
  if (o.hijab) {
    head.add(sph(0.285, 14, 10, 0, TAU, 0, PI * 0.62), o.hijab, 0, 0.012, -0.035, { r: [-0.55, 0, 0] });
    head.add(sph(0.2, 12, 8), o.hijab, 0, -0.2, 0.0, { s: [1.1, 0.75, 1] }); head.add(cone(0.24, 0.3, 10), o.hijab, 0, -0.3, -0.02, { s: [1, 1, 0.85] });
    [-1, 1].forEach((s) => head.add(sph(0.1, 8, 6), o.hijab, s * 0.195, -0.08, 0.04, { s: [0.7, 1.7, 1.2] }));
  } else {
    head.add(sph(0.288, 14, 10, 0, TAU, 0, PI * 0.56), hc, 0, 0.022, -0.03, { r: [-0.5, 0, 0], jit: 0.04 });
    if (o.style === 'long') {
      [-1, 1].forEach((s) => {
        head.add(sph(0.13, 9, 7), hc, s * 0.1, 0.19, 0.12, { s: [1.15, 0.6, 0.9], r: [0, 0, s * -0.5] });
        const lock = (pts, r, c) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(s * p[0], p[1], p[2]))); head.add(new THREE.TubeGeometry(cv, 16, r, 7), c, 0, 0, 0, { jit: 0.04 }); const e = cv.getPoint(1); head.add(ico(r, 1), c, e.x, e.y, e.z, { s: [0.9, 1.5, 0.9] }); };
        lock([[0.12, 0.2, 0.12], [0.225, 0.08, 0.1], [0.24, -0.08, 0.08], [0.2, -0.22, 0.13], [0.165, -0.34, 0.17], [0.2, -0.45, 0.17], [0.16, -0.55, 0.17]], 0.075, hc);
        lock([[0.2, 0.12, 0.02], [0.265, -0.06, 0.0], [0.25, -0.2, 0.03], [0.2, -0.33, 0.09], [0.225, -0.44, 0.1], [0.18, -0.54, 0.11]], 0.07, o.hair2);
      });
      [[0, -0.05, -0.15, 0.225], [0, -0.2, -0.16, 0.21], [0.025, -0.34, -0.17, 0.185], [-0.025, -0.47, -0.17, 0.15], [0.02, -0.57, -0.17, 0.1]].forEach(([x, y, z, r], i) => head.add(ico(r, 1), i % 2 ? o.hair2 : hc, x, y, z, { s: [1.15, 0.85, 0.65], jit: 0.05 }));
    }
    if (o.style === 'bob') { [-1, 1].forEach((s) => head.add(sph(0.11, 8, 6), hc, s * 0.21, -0.07, 0.02, { s: [0.7, 1.6, 1.3] })); head.add(sph(0.22, 10, 7), hc, 0, -0.07, -0.13, { s: [1.1, 1, 0.8] }); head.add(box(0.36, 0.07, 0.06), hc, 0, 0.145, 0.19, { r: [-0.4, 0, 0] }); }
    if (o.style === 'bun') { head.add(ico(0.13, 1), hc, 0, 0.3, -0.12); head.add(sph(0.12, 8, 6), hc, 0.1, 0.16, 0.14, { s: [1.4, 0.5, 0.8], r: [0, 0, -0.4] }); }
    if (o.style === 'pony') { [[0.1, -0.26, 0.11], [-0.03, -0.34, 0.12], [-0.17, -0.35, 0.1], [-0.29, -0.31, 0.07]].forEach(([y, z, r]) => head.add(ico(r, 1), hc, 0, y, z)); head.add(sph(0.12, 8, 6), hc, -0.1, 0.16, 0.14, { s: [1.4, 0.5, 0.8], r: [0, 0, 0.4] }); }
    if (o.style === 'neat') { head.add(box(0.34, 0.09, 0.16), hc, -0.02, 0.2, 0.1, { r: [-0.35, 0, 0.12] }); [-1, 1].forEach((s) => head.add(sph(0.06, 7, 5), hc, s * 0.235, 0.03, 0, { s: [0.5, 1.5, 1] })); }
    if (o.style === 'curly') for (let i = 0; i < 46; i++) { const a = i * 2.399, y = 0.27 - (i / 46) * 0.62, r = Math.sqrt(Math.max(0.03, 0.1 - y * y * 0.55)) + 0.02, x = Math.sin(a) * r, z = Math.cos(a) * r - 0.05; if (z > 0.05 && y < 0.15) continue; head.add(ico(0.088, 1), i % 3 ? hc : o.hair2, x * 1.08, y, z, { jit: 0.05 }); }
    if (o.style === 'short') { head.add(sph(0.14, 8, 6), hc, 0.03, 0.2, 0.12, { s: [1.7, 0.6, 0.9] }); [-1, 1].forEach((s) => head.add(sph(0.06, 7, 5), hc, s * 0.235, 0.02, 0.0, { s: [0.5, 1.4, 1] })); }
  }
  if (o.visor) { head.add(cyl(0.292, 0.298, 0.07, 16, true), o.visor, 0, 0.13, -0.02, { r: [-0.12, 0, 0] }); head.add(cyl(0.25, 0.25, 0.025, 12, false, -1.1, 2.2), o.visor, 0, 0.13, 0.13, { r: [0.18, 0, 0], s: [0.95, 1, 1] }); }
  if (o.glasses) [-1, 1].forEach((s) => head.add(tor(o.thick ? 0.07 : 0.062, o.glasses === true ? 0.009 : o.thick ? 0.02 : 0.013, 5, 14), o.glasses === true ? '#4A2F3A' : o.glasses, s * 0.094, 0, 0.245)); if (o.glasses) head.add(box(0.05, 0.012, 0.012), o.glasses === true ? '#4A2F3A' : o.glasses, 0, 0.01, 0.25);
  if (o.beard) { // full beard along the jaw, plus a moustache
    for (let i = 0; i < 15; i++) { const a = -1.5 + i * 0.214, y = -0.05 - Math.cos(a) * 0.135; head.add(ico(0.046, 1), hc, Math.sin(a) * 0.226, y, Math.cos(a) * 0.17, { jit: 0.06 }); if (i > 2 && i < 12) head.add(ico(0.06, 1), hc, Math.sin(a) * 0.16, y - 0.045, Math.cos(a) * 0.135, { jit: 0.06 }); }
    [-1, 1].forEach((s) => head.add(sph(0.036, 7, 5), hc, s * 0.034, -0.068, 0.234, { s: [1.1, 0.34, 0.5], r: [0, 0, s * -0.25] }));
  }
  if (o.crown) { head.add(cyl(0.17, 0.15, 0.08, 12, true), '#F2BE3A', 0, 0.3, -0.03); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; head.add(cone(0.045, 0.1, 5), '#F2BE3A', Math.sin(a) * 0.16, 0.38, Math.cos(a) * 0.16 - 0.03); head.add(ico(0.02), '#FF5F8F', Math.sin(a) * 0.165, 0.305, Math.cos(a) * 0.165 - 0.03); } }
  if (o.flower) flower(head, 0.2, 0.2, 0.12, 2.2, '#FFC3D8');
  if (o.necklace) body.add(tor(0.08, 0.009, 5, 14), '#E8B84A', 0, 0.9, 0.02, { r: [H - 0.3, 0, 0] });
  // legs (pivot at hip) and arms (pivot at shoulder)
  [legL, legR].forEach((l) => { l.add(cyl(0.062, 0.05, 0.4, 8), o.skirt ? skin : bottom, 0, -0.2, 0); l.add(box(0.105, 0.07, 0.18), shoe, 0, -0.415, 0.03); });
  [armL, armR].forEach((a, i) => {
    a.add(sph(0.075, 8, 6), top, 0, -0.03, 0, { s: o.puff ? [1.25, 1.35, 1.25] : [1, 1.1, 1] }); a.add(cyl(0.05, 0.045, 0.16, 7), o.longSleeve ? top : (o.puff ? top : skin), 0, -0.13, 0);
    a.add(cyl(0.04, 0.036, 0.2, 7), o.longSleeve ? top : skin, 0, -0.26, 0); a.add(sph(0.045, 7, 6), skin, 0, -0.38, 0);
    if (o.gold) a.add(tor(0.043, 0.013, 5, 10), '#E8B84A', 0, -0.32, 0, { r: [H, 0, 0] });
  });
  const P = { root, inner: new THREE.Group() };
  root.add(P.inner);
  P.body = body.mesh(); P.head = head.mesh(); P.legL = legL.mesh(); P.legR = legR.mesh(); P.armL = armL.mesh(); P.armR = armR.mesh();
  P.head.position.set(0, 1.16, 0.01); P.legL.position.set(-0.085, 0.45, 0); P.legR.position.set(0.085, 0.45, 0); P.armL.position.set(-0.2, 0.86, 0); P.armR.position.set(0.2, 0.86, 0);
  P.inner.add(P.body, P.head, P.legL, P.legR, P.armL, P.armR);
  if (o.wide) { const w = o.wide; P.body.scale.set(w, 1, w); P.head.scale.set(1.1, 1.02, 1.04); [P.armL, P.armR].forEach((a) => { a.position.x *= w * 0.96; a.scale.set(1.2, 1, 1.2); }); [P.legL, P.legR].forEach((l) => { l.position.x *= 1.15; l.scale.set(1.25, 1, 1.15); }); }
  P.scale = o.scale || 1.12; P.inner.scale.setScalar(P.scale);
  { const b = new Build(); b.add(box(0.14, 0.24, 0.026), '#3B3550', 0, 0, 0); b.add(box(0.115, 0.2, 0.006), '#A6ECFF', 0, 0, 0.015); b.add(box(0.05, 0.05, 0.006), '#FF7DB2', 0.035, 0.07, -0.015); P.phone = b.mesh(); P.phone.position.set(0.03, -0.47, 0.05); P.phone.rotation.x = 0.35; P.phone.visible = !!o.phone; P.armL.add(P.phone); }
  return P;
}
const LOOKS = {
  zatil: { skin: '#FFDCC8', hair: '#8A4B2C', hair2: '#A3613A', brow: '#5A3222', eye: '#7C93CC', lip: '#E0687A', top: '#FFF9F4', skirt: true, puff: true, floral: true, gold: true, necklace: true, apron: '#FF9CC2', trim: '#FFF1DC', shoe: '#7A4632', style: 'long', scale: 1.22, flower: true },
  anis: { skin: '#FFDCC4', hijab: '#F9A9C6', brow: '#5A3A34', lip: '#E0687A', blush: '#FF9DB0', top: '#CDB5EE', bottom: '#9C83C9', longSleeve: true, skirt: true, apron: '#FFF6EE', trim: '#F9A9C6', half: true, wide: 1.32, scale: 1.08 },
  haikal: { skin: '#EBBE96', hair: '#2B2024', top: '#FFC4D6', bottom: '#5E5A78', longSleeve: true, collar: true, glasses: '#2B2430', apron: '#FFF6EE', trim: '#F29BB8', half: true, style: 'neat', scale: 1.16 },
  daniel: { skin: '#F3C9A6', hair: '#4A2E22', top: '#A9D3F5', bottom: '#6C7FA6', collar: true, apron: '#FFF6EE', trim: '#79B4E6', half: true, style: 'short', phone: true, scale: 0.92 },
  anggun: { skin: '#F6CFAE', hair: '#5A3426', hair2: '#74462F', lip: '#E0687A', top: '#FFC9DA', bottom: '#FFF1F5', skirt: true, puff: true, apron: '#FFF6EE', trim: '#F48FB4', half: true, style: 'curly', flower: true, scale: 0.93 },
  critic: { skin: '#F5CBA7', hair: '#4A2E22', top: '#4A3A6E', bottom: '#2F2848', longSleeve: true, collar: true, glasses: '#2B2430', style: 'neat', gold: true, crown: true, scale: 1.18 },
  aidid: { skin: '#E9B98F', hair: '#241A1C', top: '#BFE3C6', bottom: '#4E5A70', longSleeve: true, collar: true, glasses: '#17131A', lip: '#C8747C', thick: true, beard: true, apron: '#FFF6EE', trim: '#5FA77A', half: true, style: 'neat', scale: 1.2 },
};
const SKINS = ['#FFDFC8', '#F5CBA7', '#E3AE84', '#C98D62', '#96613F'], TOPS = ['#FFD1A8', '#B8E0D2', '#F9B4C6', '#C7CEEA', '#FFF1C9', '#A8D8EA', '#F2A799', '#D5C6E0', '#FFFFFF'], BOTS = ['#6E7FA8', '#8C6A5E', '#E9D8C4', '#58506B', '#C98B9B', '#7A9A8C'], HAIRS = ['#2A1C1C', '#4A2E22', '#7A4A2C', '#C08A4E', '#5B3A4A'];
function randomGuest() {
  const look = { skin: pick(SKINS), hair: pick(HAIRS), top: pick(TOPS), bottom: pick(BOTS), style: pick(['bob', 'bun', 'pony', 'short', 'short']), longSleeve: Math.random() < 0.4, glasses: Math.random() < 0.2, scale: rand(1.04, 1.16) };
  look.skirt = look.style !== 'short' && Math.random() < 0.45;
  if (Math.random() < 0.3) { look.hijab = pick(['#F7C6D4', '#C9B8E8', '#B9DCE8', '#F6E0C2', '#C7DDBE', '#8E6B7C']); look.longSleeve = true; look.skirt = true; }
  return makePerson(look);
}

/* ============================== 4. DIORAMA ============================== */
/* The room grows with each renovation: a wing to the right, then a terrace in front. The grid
 * always covers the largest size; cells outside the current floor are simply blocked. */
const X0 = -6, Z0 = -5.5, ZI = 5.5, CELL = 0.5, GW = 30, GD = 29; // ZI is where the indoor floor ends
let X1 = 6, Z1 = 5.5;
const COUNTER = { x0: -5, x1: 1.6, z0: -4.3, z1: -3.4, h: 1.0 };
const SINK = { x0: 3.0, x1: 5.6, z0: -5.4, z1: -4.5 };
const TREE = { x: 0.9, z: 0.9, r: 0.85 };
const DOOR_Z = 2.75;
const ALL_TABLES = [[-4.4, -0.9], [-2.2, 1.35], [4.1, -2.0], [4.2, 0.6], [4.2, 3.2], [0.9, 4.0], [-2.3, 4.1], [7.5, -2.0], [7.5, 0.6], [7.5, 3.2], [-3.9, 7.4], [-0.4, 7.4], [3.1, 7.4], [6.6, 7.4]].map(([x, z], i) => ({ i, x, z, party: null, dirty: null, claimed: null }));
const TABLES = []; // the tables in use at the current level
const HEDGES = [[-5.7, -4.3], [-2.0, -0.4], [2.1, 3.6], [6.0, 8.8]];
const STATIONS = { Beverages: { x: -4.1 }, Baked: { x: -1.7 }, Food: { x: 0.7 } };

const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
const hemi = new THREE.HemisphereLight('#FFF4F4', '#E8B4BE', 2.0);
const sun = new THREE.DirectionalLight('#FFE3BE', 2.3);
sun.position.set(8, 13, 4.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(hemi, sun, sun.target);
const lamps = [[-2.2, 1.35], [4.2, 1.6]].map(([x, z]) => { const l = new THREE.PointLight('#FFC79A', 3, 7, 1.6); l.position.set(x, 2.5, z); scene.add(l); return l; });

const cafe = new THREE.Group(); scene.add(cafe);
const clouds = [], petals = { n: 54, d: [] };
let foliage, counterCase, doorMat;

const deco = () => DECOS.find((d) => d.id === S.deco) || DECOS[0];
const dyed = (c) => (TINT && TINT[c]) || c;
function floorTexture() { // herringbone planks, 4:1, periodic every 8 cells
  const N = 16, px = 64, c = document.createElement('canvas'), F = deco().floor; c.width = c.height = N * px;
  const x = c.getContext('2d'), tones = F.tones;
  if (F.kind === 'check') for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const s = 1024 / 6; x.fillStyle = (i + j) % 2 ? F.a : F.b; x.fillRect(i * s, j * s, s + 1, s + 1); x.strokeStyle = 'rgba(130,130,150,.35)'; x.lineWidth = 3; x.strokeRect(i * s, j * s, s, s); }
  if (F.kind === 'chevron') for (let i = 0; i < 8; i++) for (let j = -2; j < 18; j++) { const u = i % 2 ? 64 : 0, v = 64 - u; x.beginPath(); x.moveTo(i * 128, j * 64 + u); x.lineTo(i * 128 + 128, j * 64 + v); x.lineTo(i * 128 + 128, j * 64 + v + 64); x.lineTo(i * 128, j * 64 + u + 64); x.closePath(); x.fillStyle = tones[(((j + 16) % 16) * 3 + i) % tones.length]; x.fill(); x.strokeStyle = 'rgba(120,80,50,.45)'; x.lineWidth = 3; x.stroke(); }
  const plank = (i, j, w, h) => {
    const s = ((((i % N) + N) % N) * 7 + (((j % N) + N) % N) * 13) % tones.length;
    x.fillStyle = tones[s]; x.fillRect(i * px, j * px, w * px, h * px);
    x.strokeStyle = 'rgba(150,92,62,.55)'; x.lineWidth = 3; x.strokeRect(i * px + 1, j * px + 1, w * px - 2, h * px - 2);
    x.strokeStyle = 'rgba(170,110,75,.18)'; x.lineWidth = 2;
    for (let k = 1; k < 3; k++) { x.beginPath(); if (w > h) { x.moveTo((i + 0.15) * px, (j + k / 3) * px); x.lineTo((i + w - 0.2 * k) * px, (j + k / 3) * px); } else { x.moveTo((i + k / 3) * px, (j + 0.15) * px); x.lineTo((i + k / 3) * px, (j + h - 0.2 * k) * px); } x.stroke(); }
  };
  if (F.kind === 'plank') for (let i = -8; i < N + 8; i++) for (let j = -8; j < N + 8; j++) { const d = (((i - j) % 8) + 8) % 8; if (d === 0) plank(i, j, 4, 1); if (d === 7) plank(i, j, 1, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function marbleTexture() { // polished tiles with soft veins
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.save(); x.beginPath(); x.rect(i * 128, j * 128, 128, 128); x.clip(); x.fillStyle = (i + j) % 2 ? '#FBF3EE' : dyed('#EFD9DA'); x.fillRect(i * 128, j * 128, 128, 128); x.strokeStyle = (i + j) % 2 ? S.deco === 'pink' ? 'rgba(205,170,165,.45)' : 'rgba(170,160,150,.4)' : 'rgba(255,255,255,.7)'; x.lineWidth = 2; for (let k = 0; k < 3; k++) { x.beginPath(); x.moveTo(i * 128 + rand(128), j * 128); x.bezierCurveTo(i * 128 + rand(128), j * 128 + 40, i * 128 + rand(128), j * 128 + 90, i * 128 + rand(128), j * 128 + 128); x.stroke(); } x.restore(); x.strokeStyle = 'rgba(232,184,74,.55)'; x.lineWidth = 2; x.strokeRect(i * 128, j * 128, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const decoKit = (L) => ({ THREE, Build, MAT, GLOW, box, cyl, sph, ico, tor, cone, H, PI, TAU, X0, X1, Z0, ZI, L, cafe, put: (b, x, z, ry = 0, s = 1) => { const m = b.mesh(); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s); cafe.add(m); } });
function buildDiorama() {
  const b = new Build(), W = X1 - X0, D = ZI - Z0, mx = (X0 + X1) / 2, FD = Z1 - Z0, mz = (Z0 + Z1) / 2, L = S.level, gold = '#E8B84A', K = decoKit(L);
  TINT = deco().tint; clouds.length = 0; petals.d = [];
  // slab layers
  b.add(box(W + 0.7, 0.2, FD + 0.7), '#FFF3E6', mx - 0.05, -0.13, mz - 0.05); b.add(box(W + 0.9, 0.34, FD + 0.9), L > 1 ? '#FFF6EA' : '#F9B9CE', mx - 0.05, -0.4, mz - 0.05); b.add(box(W + 0.5, 0.26, FD + 0.5), L > 1 ? gold : '#F093B4', mx - 0.05, -0.7, mz - 0.05);
  for (let i = 0; i < W; i++) b.add(sph(0.3, 8, 5, 0, TAU, 0, H), '#FF7DB2', X0 + 0.55 + i * 0.99, -0.54, Z1 + 0.36, { r: [PI, 0, 0], s: [1.5, 0.9, 0.36] });
  for (let i = 0; i < FD * 1.09; i++) b.add(sph(0.3, 8, 5, 0, TAU, 0, H), '#FF7DB2', X1 + 0.36, -0.54, Z0 + 0.4 + i * 0.93, { r: [PI, 0, 0], s: [0.36, 0.9, 1.4] });
  // floor
  const ft = L > 1 && deco().floor.kind !== 'check' ? marbleTexture() : floorTexture(); ft.repeat.set(W / 5, D / 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: ft, roughness: L > 1 ? 0.35 : 0.75, color: ['#FFFFFF', '#FFF3DE', '#FFFFFF'][L] }));
  floor.rotation.x = -H; floor.position.set(mx, 0.002, 0); floor.receiveShadow = true; cafe.add(floor);
  // walls
  const WH = 3.1, blush = ['#FBCBD8', '#FBD3BF', '#E7B4CB'][L], wains = ['#FFEDEF', '#FFF4E6', '#FFF8F2'][L], trim = L > 1 ? gold : '#FFFFFF';
  b.add(box(W + 0.35, WH, 0.3), blush, mx - 0.17, WH / 2, Z0 - 0.15);
  const dz0 = DOOR_Z - 0.75, dz1 = DOOR_Z + 0.75;
  b.add(box(0.3, WH, dz0 - Z0), blush, X0 - 0.15, WH / 2, (dz0 + Z0) / 2); b.add(box(0.3, WH, ZI - dz1), blush, X0 - 0.15, WH / 2, (ZI + dz1) / 2); b.add(box(0.3, WH - 2.15, 1.5), blush, X0 - 0.15, 2.15 + (WH - 2.15) / 2, DOOR_Z);
  b.add(box(W + 0.5, 0.12, 0.42), trim, mx - 0.2, WH + 0.06, Z0 - 0.15); b.add(box(0.42, 0.12, D + 0.35), trim, X0 - 0.15, WH + 0.06, -0.02);
  // wainscot panels
  b.add(box(W, 1.05, 0.05), wains, mx, 0.525, Z0 + 0.025); b.add(box(W, 0.08, 0.1), trim, mx, 1.08, Z0 + 0.05); b.add(box(W, 0.12, 0.09), trim, mx, 0.06, Z0 + 0.045);
  for (let i = 0; i < W / 0.75; i++) b.add(box(0.5, 0.72, 0.03), '#FBD8E1', X0 + 0.4 + i * 0.75, 0.58, Z0 + 0.06);
  [[Z0, dz0], [dz1, ZI]].forEach(([a, c]) => {
    const L = c - a, m = (a + c) / 2; b.add(box(0.05, 1.05, L), wains, X0 + 0.025, 0.525, m); b.add(box(0.1, 0.08, L), trim, X0 + 0.05, 1.08, m); b.add(box(0.09, 0.12, L), trim, X0 + 0.045, 0.06, m);
    const n = Math.max(1, Math.round(L / 0.75)); for (let i = 0; i < n; i++) b.add(box(0.03, 0.72, L / n - 0.24), '#FBD8E1', X0 + 0.06, 0.58, a + (i + 0.5) * L / n);
  });
  // door
  b.add(box(1.5, 0.2, 1.9), '#FFF3E6', X0 - 0.95, -0.13, DOOR_Z); b.add(box(1.6, 0.3, 2.0), '#F9B9CE', X0 - 0.95, -0.38, DOOR_Z);
  [dz0, dz1].forEach((z) => b.add(box(0.4, 2.2, 0.1), '#FFFFFF', X0 - 0.13, 1.1, z)); b.add(box(0.4, 0.1, 1.6), '#FFFFFF', X0 - 0.13, 2.2, DOOR_Z);
  for (let i = 0; i < 7; i++) b.add(box(0.75, 0.07, 0.235), i % 2 ? '#FFFFFF' : '#FF8DB8', X0 + 0.32, 2.42, dz0 - 0.06 + i * 0.27, { r: [0, 0, -0.45] });
  if (L < 2) b.add(cyl(0.5, 0.5, 0.02, 20), '#FFB9D0', X0 + 0.75, 0.012, DOOR_Z, { s: [0.9, 1, 1.4] });
  // windows on the left wall
  [-3.2, 0.2].forEach((z) => {
    b.add(box(0.1, 1.5, 1.5), '#FFFFFF', X0 + 0.02, 2.0, z); b.add(box(0.1, 1.3, 0.6), '#CDEBFB', X0 + 0.04, 2.0, z - 0.34); b.add(box(0.1, 1.3, 0.6), '#DDF3FD', X0 + 0.04, 2.0, z + 0.34);
    b.add(box(0.28, 0.07, 1.7), '#FFFFFF', X0 + 0.12, 1.24, z);
    [-0.45, 0, 0.45].forEach((d, i) => { b.add(cyl(0.09, 0.07, 0.13, 8), ['#FF9CC2', '#A9DEC9', '#FFD6A5'][i], X0 + 0.16, 1.34, z + d); b.add(ico(0.12, 1), '#7DBB74', X0 + 0.16, 1.47, z + d, { jit: 0.12 }); if (i !== 1) flower(b, X0 + 0.22, 1.58, z + d, 1.5, '#FFC3D8'); });
  });
  // bunting along the back wall
  const fl = L > 1 ? 0 : Math.round(W * 1.25); for (let i = 0; i < fl; i++) { const t = i / (fl - 1), x = X0 + 0.4 + t * (W - 0.8), y = 2.88 - Math.sin(t * PI * 3 % PI) * 0.16; if (S.deco === 'pink' || x < 2.9 || x > 5.7) b.add(cone(0.19, 0.3, 3), ['#FF7DB2', '#FFF8EA', '#9FD3F2', '#B7ABDD'][i % 4], x, y - 0.12, Z0 + 0.06, { r: [PI, PI, 0], s: [1, 1, 0.2] }); }
  // back bar with shelves and equipment
  b.add(box(6.4, 0.95, 0.5), '#FFF7F0', -1.75, 0.475, -5.24); b.add(box(6.5, 0.07, 0.56), '#F0C79C', -1.75, 0.98, -5.22);
  for (let i = 0; i < 8; i++) b.add(box(0.68, 0.72, 0.03), '#FFDCE6', -4.55 + i * 0.8, 0.46, -4.98);
  [1.72, 2.2].forEach((y, k) => { b.add(box(2.1, 0.06, 0.3), '#F0C79C', -4.3, y, -5.33); for (let i = 0; i < 8; i++) k ? b.add(cyl(0.075, 0.06, 0.2, 9), ['#FFC1D6', '#CDE5F6', '#FFF1D9', '#D5C6EE'][i % 4], -5.2 + i * 0.26, y + 0.13, -5.32) : b.add(cyl(0.085, 0.085, 0.2 + (i % 3) * 0.04, 9), ['#7A4A2C', '#8DB867', '#F6DFA9', '#C97B8E'][i % 4], -5.2 + i * 0.26, y + 0.14, -5.32); });
  // espresso machine
  b.add(box(0.95, 0.5, 0.42), '#FF8DB8', -4.1, 1.27, -5.22); b.add(box(1.0, 0.08, 0.46), '#FFFFFF', -4.1, 1.55, -5.22); b.add(box(0.85, 0.2, 0.05), '#4A3640', -4.1, 1.28, -5.0); [-0.22, 0.22].forEach((d) => { b.add(cyl(0.05, 0.05, 0.1, 8), '#D9D3DA', -4.1 + d, 1.22, -4.95); b.add(cyl(0.05, 0.04, 0.09, 8), '#FFF', -4.1 + d, 1.06, -4.95); });
  b.add(cyl(0.1, 0.07, 0.3, 8), '#8DB867', -3.35, 1.17, -5.2); b.add(cyl(0.12, 0.12, 0.14, 8), '#FFFFFF', -3.35, 1.35, -5.2);
  // pastry oven
  b.add(box(1.15, 0.95, 0.5), '#A9DEC9', -1.7, 1.48, -5.22); b.add(box(0.85, 0.5, 0.04), '#5A3640', -1.7, 1.42, -4.96); b.add(box(0.74, 0.38, 0.045), '#FFB861', -1.7, 1.42, -4.955); b.add(cyl(0.02, 0.02, 0.85, 6), '#FFF', -1.7, 1.74, -4.92, { r: [0, 0, H] }); [-0.35, 0, 0.35].forEach((d) => b.add(cyl(0.045, 0.045, 0.05, 8), '#FFF3DC', -1.7 + d, 1.86, -4.96, { r: [H, 0, 0] }));
  // brunch stove and hood
  b.add(box(1.15, 0.08, 0.48), '#4A3640', 0.7, 1.05, -5.22); [-0.28, 0.28].forEach((d) => b.add(cyl(0.16, 0.16, 0.03, 12), '#FF8A66', 0.7 + d, 1.1, -5.2)); b.add(cyl(0.2, 0.15, 0.09, 12), '#FF9CC2', 0.42, 1.16, -5.2); b.add(box(0.3, 0.03, 0.05), '#7A4632', 0.42, 1.19, -4.95, { r: [0, H, 0] }); b.add(cyl(0.15, 0.15, 0.2, 12), '#9FD3F2', 0.98, 1.21, -5.2); b.add(cyl(0.16, 0.16, 0.03, 12), '#FFF', 0.98, 1.32, -5.2);
  b.add(cyl(0.3, 0.62, 0.42, 4), '#FFF3E6', 0.7, 2.25, -5.25, { r: [0, PI / 4, 0], s: [1.1, 1, 0.6] }); b.add(box(0.42, 0.6, 0.3), '#FFF3E6', 0.7, 2.75, -5.3);
  // service counter
  const cw = COUNTER.x1 - COUNTER.x0, cx = (COUNTER.x0 + COUNTER.x1) / 2, cz = (COUNTER.z0 + COUNTER.z1) / 2;
  b.add(box(cw - 0.1, 0.92, 0.75), '#FFA9C6', cx, 0.46, cz); b.add(box(cw - 0.1, 0.12, 0.8), '#FFFFFF', cx, 0.06, cz);
  for (let i = 0; i < 26; i++) b.add(cyl(0.12, 0.12, 0.76, 6), i % 2 ? '#FFB9D0' : '#FFC6D9', COUNTER.x0 + 0.17 + i * 0.25, 0.5, COUNTER.z1 - 0.1);
  b.add(box(cw + 0.06, 0.09, 0.95), '#FFF6EE', cx, 0.965, cz); b.add(box(cw + 0.06, 0.03, 0.97), '#F0C79C', cx, 0.915, cz);
  // dish return station
  const sx = (SINK.x0 + SINK.x1) / 2, sz = (SINK.z0 + SINK.z1) / 2;
  b.add(box(2.6, 0.9, 0.85), '#BFE3DA', sx, 0.45, sz); b.add(box(2.7, 0.08, 0.95), '#FFFFFF', sx, 0.94, sz); b.add(box(0.95, 0.06, 0.6), '#9FC7D6', sx + 0.65, 0.965, sz); [[0.4, 0.05], [0.65, -0.1], [0.9, 0.08], [0.72, 0.14], [0.5, -0.15]].forEach(([x, z], i) => b.add(sph(0.09 + (i % 2) * 0.04, 8, 6), '#FFFFFF', sx + x, 0.99, sz + z));
  b.add(tor(0.16, 0.03, 6, 10, PI), '#E8B84A', sx + 0.65, 1.22, sz - 0.28, { r: [0, H, 0] }); b.add(cyl(0.03, 0.03, 0.28, 6), '#E8B84A', sx + 0.65, 1.1, sz - 0.44);
  for (let i = 0; i < 5; i++) b.add(cyl(0.21, 0.16, 0.035, 14), i % 2 ? PLATE.Baked : PLATE.Food, sx - 0.95, 1.0 + i * 0.045, sz - 0.15); b.add(box(0.62, 0.12, 0.5), '#FF9CC2', sx - 0.35, 1.02, sz + 0.05); b.add(box(0.54, 0.04, 0.42), '#D9648E', sx - 0.35, 1.07, sz + 0.05);
  b.add(box(2.75, 0.07, 0.44), '#F0C79C', sx, 1.52, -5.28); [-1.2, 0, 1.2].forEach((d) => b.add(box(0.05, 0.2, 0.36), '#FFFFFF', sx + d, 1.4, -5.3)); // shelf for bought machines
  if (L) buildExtras(b, L, gold);
  // tables and chairs
  TABLES.forEach((t) => {
    const top = new Build(); b.add(cyl(0.3, 0.34, 0.06, 10), '#3A2C34', t.x, 0.03, t.z); b.add(cyl(0.055, 0.055, 0.62, 8), '#3A2C34', t.x, 0.35, t.z);
    b.add(box(1.0, 0.09, 1.0), '#FFF8F2', t.x, 0.69, t.z); b.add(box(0.94, 0.03, 0.94), '#F0C79C', t.x, 0.635, t.z);
    for (let i = 0; i < 26; i++) { const q = i * 2.399, r = 0.6 * Math.sqrt((i + 0.5) / 26), px = clamp(Math.cos(q) * r, -0.45, 0.45), pz = clamp(Math.sin(q) * r, -0.45, 0.45); b.add(cyl(0.03 + (i % 3) * 0.012, 0.03 + (i % 3) * 0.012, 0.006, 5), ['#F59AB8', '#C98B6A', '#A9BFC9', '#F6C46A'][i % 4], t.x + px, 0.737, t.z + pz, { r: [0, i, 0] }); }
    // spindle chair (left) and fluted velvet armchair (right)
    const lx = t.x - 0.92, K = '#2F252C'; b.add(box(0.46, 0.05, 0.46), K, lx, 0.44, t.z); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([i, j]) => b.add(cyl(0.022, 0.018, 0.44, 5), K, lx + i * 0.19, 0.22, t.z + j * 0.19));
    for (let i = 0; i < 5; i++) b.add(cyl(0.014, 0.014, 0.48, 5), K, lx - 0.21, 0.7, t.z - 0.18 + i * 0.09); b.add(box(0.05, 0.07, 0.48), K, lx - 0.21, 0.95, t.z);
    const rx = t.x + 0.94, vel = t.i % 2 ? '#FFB48F' : '#FF9CB9', vel2 = t.i % 2 ? '#FFC5A6' : '#FFB3CA'; b.add(cyl(0.3, 0.27, 0.22, 14), vel, rx, 0.34, t.z); b.add(cyl(0.27, 0.27, 0.06, 14), vel2, rx, 0.47, t.z);
    for (let i = 0; i < 9; i++) { const a = -1.7 + i * 0.425; b.add(cyl(0.072, 0.072, i > 1 && i < 7 ? 0.56 : 0.36, 7), i % 2 ? vel : vel2, rx + Math.cos(a) * 0.29, i > 1 && i < 7 ? 0.6 : 0.5, t.z + Math.sin(a) * 0.3); }
    [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]].forEach(([i, j]) => b.add(cyl(0.025, 0.02, 0.24, 5), '#E8B84A', rx + i, 0.12, t.z + j));
  });
  // blossom tree: planter, trunk, branches
  const { x: tx, z: tz } = TREE; b.add(cyl(0.85, 0.72, 0.42, 14), '#FFF6EE', tx, 0.21, tz); b.add(tor(0.84, 0.05, 6, 20), '#F0C79C', tx, 0.42, tz, { r: [H, 0, 0] }); b.add(cyl(0.77, 0.77, 0.05, 14), '#8A5B45', tx, 0.42, tz); scatterAt(b, tx, tz, 12, 0.65);
  b.add(cyl(0.13, 0.22, 0.9, 7), '#8C5C48', tx, 0.85, tz, { r: [0.05, 0, 0.08] }); b.add(cyl(0.1, 0.14, 0.8, 7), '#9A6852', tx - 0.02, 1.6, tz + 0.02, { r: [0, 0, -0.12] });
  [[0.35, 2.1, 0.1, -0.9, 0], [-0.35, 2.0, -0.05, 0.9, 0], [0, 2.1, 0.35, 0, 0.9], [0.05, 2.1, -0.3, 0, -0.8]].forEach(([x, y, z, rz, rx]) => b.add(cyl(0.045, 0.085, 0.85, 6), '#9A6852', tx + x, y - 0.05, tz + z, { r: [rx, 0, rz] }));
  // extra greenery, a-frame menu board
  [[5.5, 5.0, 1, S.deco !== 'pink'], [-5.5, 4.95, 0.95, S.deco !== 'pink'], [2.35, -5.0, 0.9, S.jukebox]].forEach(([x, z, s, taken]) => { if (taken) return; b.add(cyl(0.25 * s, 0.18 * s, 0.4 * s, 10), '#FF9CC2', x, 0.2 * s, z); for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(sph(0.2 * s, 6, 5), i % 2 ? '#7DBB74' : '#97CC86', x + Math.cos(a) * 0.17 * s, (0.6 + i * 0.075) * s, z + Math.sin(a) * 0.17 * s, { s: [0.55, 1.6, 0.3], r: [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5] }); } });
  if (S.jukebox) { const g = new Build(); jukebox(K, b, g, 2.35, -5.14); cafe.add(g.mesh(GLOW, false, false)); }
  cafe.add(b.mesh());
  if (L > 1) buildTerrace(gold);

  // foliage (separate so it can fade when Zatil walks behind it)
  const f = new Build(), cols = ['#FFC2B0', '#FFD3C4', '#FFF1EA', '#FFFFFF', '#FFB3A6', '#FFDDE4'];
  [[0, 2.75, 0, 0.72], [0.62, 2.5, 0.1, 0.5], [-0.62, 2.45, -0.05, 0.52], [0.08, 2.45, 0.64, 0.5], [0, 2.55, -0.58, 0.48], [0.4, 2.95, -0.35, 0.44], [-0.4, 3.0, 0.32, 0.46], [0.42, 2.9, 0.44, 0.38], [-0.45, 2.9, -0.4, 0.4], [0.02, 3.3, 0.02, 0.44], [0.85, 2.3, -0.35, 0.28], [-0.8, 2.2, 0.45, 0.3], [0.5, 2.2, 0.75, 0.26]].forEach(([x, y, z, r], i) => f.add(ico(r, 1), cols[i % 6], x, y, z, { jit: 0.06, r: [i, i * 2, i] }));
  for (let i = 0; i < 42; i++) { const a = i * 2.399, u = -0.5 + 1.4 * (i / 42), r = Math.sqrt(Math.max(0.05, 1 - u * u)); flower(f, Math.cos(a) * r * 1.02, 2.68 + u * 0.8, Math.sin(a) * r * 1.02, 2.6, i % 3 ? '#FFFFFF' : '#FF9E93', '#FFCF5C'); }
  foliage = f.mesh(LEAF); foliage.position.set(tx, 0, tz); cafe.add(foliage);

  // cloud pendants
  [[-2.2, 1.35, 3.0], [4.2, 1.9, 3.1], [-4.2, -1.6, 3.15], [1.9, -3.6, 3.25], [3.6, -2.4, 3.2], [-1.0, 4.2, 3.0], ...(L ? [[7.5, 1.9, 3.1], [7.4, -2.6, 3.2]] : [])].forEach(([x, z, y], i) => {
    const g = new THREE.Group(), p = new Build(), k = new Build();
    if (!pendant(S.deco, K, p, k, i)) [[0, 0, 0, 0.26], [0.24, -0.03, 0.05, 0.19], [-0.24, -0.03, -0.03, 0.2], [0.07, 0.02, 0.2, 0.17], [-0.08, 0.02, -0.19, 0.17], [0.08, 0.13, -0.02, 0.19]].forEach(([a, c, d, r]) => p.add(ico(r, 1), i % 2 ? '#FFF6EE' : '#FFECEF', a, c, d));
    k.add(cyl(0.012, 0.012, 1.3, 5), '#D9A0AE', 0, 0.9, 0); k.add(cyl(0.09, 0.09, 0.04, 10), '#E8B84A', 0, 1.55, 0); if (L > 1 && S.deco !== 'paris') { k.add(tor(0.5, 0.025, 6, 26), gold, 0, 0.05, 0, { r: [H, 0, 0] }); for (let q = 0; q < 8; q++) k.add(ico(0.045, 0), '#FFF6D8', Math.cos(q * TAU / 8) * 0.5, -0.03, Math.sin(q * TAU / 8) * 0.5); }
    g.add(p.mesh(GLOW, false, false), k.mesh(MAT, false, false)); g.position.set(x, y, z); g.userData = { y, ph: i * 1.3 }; cafe.add(g); clouds.push(g);
  });

  // brand sign: the logo on a pink disc
  const sign = new Build(); sign.add(cyl(0.82, 0.82, 0.09, 32), '#FF66C4', 0, 0, 0, { r: [H, 0, 0] }); const sm = sign.mesh(); sm.position.set(-2.62, 2.22, Z0 + 0.1); sm.scale.setScalar(0.84); cafe.add(sm);
  new THREE.TextureLoader().load('./assets/logo.png', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.CircleGeometry(0.78, 40), new THREE.MeshBasicMaterial({ map: t })); m.position.z = 0.05; sm.add(m); });

  // glass pastry case on the counter end, filled with today's stock
  const gc = new Build(); gc.add(box(1.25, 0.6, 0.62), '#EAF7FF', 0, 0.3, 0); const gm = new THREE.Mesh(gc.geo(), GLASS); gm.renderOrder = 3; const fr = new Build(); [0, 0.31, 0.62].forEach((y) => fr.add(box(1.3, 0.03, y === 0.62 ? 0.5 : 0.64), y ? '#F6D9E2' : '#F0C79C', 0, y + 0.01, y === 0.62 ? -0.06 : 0));
  const cc = new THREE.Group(); cc.add(gm, fr.mesh()); cc.position.set(0.88, 1.01, -3.85); cafe.add(cc); counterCase = new THREE.Group(); cc.add(counterCase);

  // drifting petals
  const pg = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 5), new THREE.MeshStandardMaterial({ color: '#FFFFFF', side: THREE.DoubleSide, roughness: 1 }), petals.n);
  for (let i = 0; i < petals.n; i++) { petals.d.push({ x: 0, y: -1, z: 0, r: rand(6), s: rand(0.4, 1), v: rand(0.25, 0.5), t: rand(10) }); pg.setColorAt(i, new THREE.Color(dyed(pick(['#FFB3A6', '#FFFFFF', '#FFC9D6'])))); resetPetal(petals.d[i], true); }
  pg.frustumCulled = false; petals.mesh = pg; cafe.add(pg);

  TINT = null; dress(S.deco, K); // the deco's own props; the surroundings live in buildVenue
}
function scatterAt(b, x, z, n, r) { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n); if (q > 0.28) i % 2 ? flower(b, x + Math.cos(a) * q, 0.47, z + Math.sin(a) * q, 1.8, '#FFC3D8') : b.add(ico(0.09, 0), '#8CC47E', x + Math.cos(a) * q, 0.46, z + Math.sin(a) * q); } }
function resetPetal(p, any) { const a = rand(TAU), r = rand(0.2, 1.4); p.x = TREE.x + Math.cos(a) * r; p.z = TREE.z + Math.sin(a) * r; p.y = any ? rand(0.1, 3) : rand(2.2, 3.1); }

/* ---- What the renovations add ---- */
const PIANO = [7.7, -3.95];
function buildExtras(b, L, gold) {
  // bread wall in the new wing
  b.add(box(2.6, 0.9, 0.5), '#FFF4E6', 7.55, 0.45, -5.22); b.add(box(2.7, 0.07, 0.56), '#D9A066', 7.55, 0.93, -5.2); for (let i = 0; i < 4; i++) b.add(box(0.52, 0.62, 0.03), '#F6CDA8', 6.62 + i * 0.62, 0.45, -4.96);
  b.add(box(2.6, 1.55, 0.08), '#D9A066', 7.55, 1.75, -5.42); [1.42, 1.95].forEach((y) => b.add(box(2.6, 0.06, 0.36), '#C98A50', 7.55, y, -5.28));
  for (let i = 0; i < 6; i++) { const x = 6.5 + i * 0.42;
    b.add(sph(0.16, 9, 7), ['#D9984B', '#C67F35', '#E8B26A'][i % 3], x, 1.06, -5.18, { s: [1.15, 0.75, 0.85] }); [-0.06, 0.03].forEach((d) => b.add(box(0.02, 0.015, 0.16), '#F9E3BE', x + d, 1.18, -5.17, { r: [0, 0.4, 0] })); // loaves
    b.add(cyl(0.055, 0.055, 0.42, 8), i % 2 ? '#D08E46' : '#E0A65C', x, 1.66, -5.25, { r: [0.25, 0, 0.12] }); // baguettes
    b.add(tor(0.09, 0.045, 6, 12), i % 2 ? '#C67F35' : '#DB9A4C', x, 2.1, -5.2, { r: [0.35, 0, 0] }); }
  for (let i = 0; i < 9; i++) b.add(box(0.3, 0.07, 0.62), i % 2 ? '#FFFFFF' : L > 1 ? gold : '#F2A65A', 6.35 + i * 0.3, 2.62, -5.18, { r: [0.5, 0, 0] });
  if (L < 2) return;
  // red carpet, grand piano, wall columns
  b.add(box(3.4, 0.012, 1.1), '#C93A5C', X0 + 1.9, 0.012, DOOR_Z); [-0.5, 0.5].forEach((d) => b.add(box(3.4, 0.014, 0.06), gold, X0 + 1.9, 0.013, DOOR_Z + d));
  const [px, pz] = PIANO; b.add(box(1.5, 0.26, 0.5), '#2B2028', px, 0.72, pz + 0.12); b.add(cyl(0.62, 0.62, 0.26, 18, false, H, PI), '#2B2028', px, 0.72, pz - 0.1, { s: [1.2, 1, 0.75] }); b.add(box(1.36, 0.03, 0.2), '#FFFFFF', px, 0.8, pz + 0.42); for (let i = 0; i < 12; i++) b.add(box(0.045, 0.04, 0.11), '#2B2028', px - 0.6 + i * 0.11, 0.82, pz + 0.38); b.add(box(1.3, 0.04, 0.75), '#3A2C36', px + 0.05, 1.16, pz - 0.22, { r: [0.75, 0, 0] });
  [[-0.6, 0.2], [0.6, 0.2], [0, -0.45]].forEach(([x, z]) => b.add(cyl(0.05, 0.035, 0.6, 8), gold, px + x, 0.3, pz + z));
  [-5.75, 1.85, 5.9].forEach((x) => { b.add(cyl(0.13, 0.13, 2.9, 12), '#FFF9F2', x, 1.5, Z0 + 0.1); b.add(box(0.36, 0.14, 0.3), gold, x, 2.98, Z0 + 0.12); b.add(box(0.36, 0.14, 0.3), gold, x, 0.1, Z0 + 0.12); });
}
function buildTerrace(gold) {
  const b = new Build(), W = X1 - X0, n = Math.round(W), g = new Build(), p = new Build();
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) b.add(box(0.97, 0.03, 0.845), (i + j) % 2 ? '#F1E4E0' : '#E3D3D6', X0 + 0.5 + i, -0.008, ZI + 0.44 + j * 0.875);
  HEDGES.forEach(([a, c]) => { const w = c - a, x = (a + c) / 2; b.add(box(w, 0.3, 0.34), '#FFF6EE', x, 0.15, ZI); b.add(box(w + 0.04, 0.05, 0.38), gold, x, 0.31, ZI); for (let i = 0; i < w / 0.24; i++) { b.add(ico(0.18, 1), i % 2 ? '#7DBB74' : '#93CB86', a + 0.13 + i * 0.24, 0.46, ZI, { jit: 0.1 }); if (i % 2) flower(b, a + 0.13 + i * 0.24, 0.64, ZI + 0.05, 1.7, '#FFFFFF'); } });
  // string lights between slim posts
  const posts = [[X0 + 0.3, 8.7], [8.7, 8.7]]; posts.forEach(([x, z]) => { b.add(cyl(0.05, 0.06, 2.7, 8), gold, x, 1.35, z); b.add(ico(0.1, 1), gold, x, 2.75, z); });
  for (let i = 1; i < 26; i++) { const t = i / 26, x = lerp(X0 + 0.3, 8.7, t), y = 2.62 - Math.sin((t * 3 % 1) * PI) * 0.35; g.add(ico(0.085, 1), '#FFE9A0', x, y, 8.7); b.add(box(0.58, 0.014, 0.014), '#7A5566', x, y + 0.07, 8.7); }
  ALL_TABLES.slice(10).forEach((t, i) => { b.add(cyl(0.03, 0.03, 1.9, 7), '#FFFFFF', t.x, 1.6, t.z); for (let k = 0; k < 8; k++) p.add(new THREE.ConeGeometry(1.15, 0.42, 1, 1, true, k * TAU / 8, TAU / 8), k % 2 ? '#FFFFFF' : i % 2 ? '#F7A8C4' : '#F2C46A', t.x, 2.5, t.z); });
  const pm = p.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.62, side: THREE.DoubleSide }), false, false); pm.renderOrder = 4;
  cafe.add(b.mesh(), g.mesh(GLOW, false, false), pm);
}

/* ---- Machines ---- one small model per machine, with trim in the colour of its grade */
const MACHINE_AT = [[-2.98, 1.015], [-2.53, 1.015], [-0.9, 1.015], [-0.47, 1.015], [-0.04, 1.015], [3.2, 1.555], [3.75, 1.555], [4.3, 1.555], [4.85, 1.555], [5.4, 1.555]], machineG = new THREE.Group(); scene.add(machineG);
const MODELS = {
  coldbrew(b, c) { [-0.13, 0.13].forEach((x) => b.add(cyl(0.014, 0.014, 0.46, 6), '#C98A50', x, 0.27, 0)); [0.16, 0.32, 0.48].forEach((y) => b.add(box(0.32, 0.02, 0.2), '#D9A066', 0, y, 0)); b.add(sph(0.075, 10, 7), '#CFEFFF', 0, 0.55, 0); b.add(cyl(0.05, 0.05, 0.12, 9), '#5A3020', 0, 0.39, 0); b.add(cyl(0.05, 0.085, 0.11, 10), '#3A1F16', 0, 0.1, 0); b.add(cyl(0.06, 0.06, 0.03, 10), c, 0, 0.46, 0); },
  pourover(b, c) { b.add(box(0.36, 0.025, 0.12), '#D9A066', 0, 0.33, 0); [-0.17, 0.17].forEach((x) => b.add(box(0.02, 0.32, 0.12), '#D9A066', x, 0.18, 0)); [-0.085, 0.085].forEach((x) => { b.add(cyl(0.07, 0.025, 0.09, 10), '#FFFFFF', x, 0.4, 0); b.add(cyl(0.06, 0.06, 0.012, 10), '#5A3020', x, 0.445, 0); b.add(cyl(0.045, 0.065, 0.12, 10), '#7A4A2C', x, 0.1, 0); b.add(tor(0.05, 0.01, 5, 12), c, x, 0.165, 0, { r: [H, 0, 0] }); }); },
  boba(b, c) { b.add(box(0.24, 0.3, 0.22), '#9CC97A', -0.06, 0.19, 0); b.add(box(0.25, 0.04, 0.23), c, -0.06, 0.35, 0); b.add(cyl(0.07, 0.05, 0.12, 10), '#CFEFC0', -0.06, 0.43, 0); b.add(cyl(0.06, 0.045, 0.17, 10), '#D9B08C', 0.14, 0.13, 0.05); for (let i = 0; i < 7; i++) b.add(ico(0.017, 0), '#2F1A14', 0.14 + Math.cos(i * 2.4) * 0.045, 0.065 + (i % 2) * 0.02, 0.05 + Math.sin(i * 2.4) * 0.045); b.add(cyl(0.012, 0.012, 0.2, 6), PINK, 0.15, 0.26, 0.05, { r: [0, 0, -0.2] }); },
  softserve(b, c) { b.add(box(0.28, 0.42, 0.24), '#FFFFFF', 0, 0.25, -0.03); b.add(box(0.29, 0.07, 0.25), c, 0, 0.45, -0.03); b.add(cyl(0.03, 0.02, 0.06, 8), '#B9B3C0', 0, 0.36, 0.12); b.add(cone(0.05, 0.13, 8), '#E0A65C', 0, 0.13, 0.13, { r: [PI, 0, 0] }); [[0.062, 0.2], [0.048, 0.24], [0.03, 0.275]].forEach(([q, y]) => b.add(sph(q, 8, 6), '#FFD6E6', 0, y, 0.13, { s: [1, 0.6, 1] })); },
  crepe(b, c) { b.add(cyl(0.19, 0.2, 0.09, 16), '#4A3640', 0, 0.09, 0); b.add(cyl(0.18, 0.18, 0.02, 18), '#2B2028', 0, 0.145, 0); b.add(cyl(0.155, 0.155, 0.012, 18), '#F3D08C', 0, 0.16, 0); b.add(tor(0.19, 0.014, 5, 20), c, 0, 0.13, 0, { r: [H, 0, 0] }); b.add(cyl(0.01, 0.01, 0.2, 6), '#D9A066', 0.05, 0.25, 0, { r: [0, 0, -0.4] }); b.add(box(0.12, 0.012, 0.02), '#D9A066', 0.01, 0.17, 0); },
  donut(b, c) { b.add(box(0.38, 0.2, 0.26), '#D9D3DA', 0, 0.13, 0); b.add(box(0.33, 0.02, 0.21), '#F2B33D', 0, 0.235, 0); b.add(box(0.4, 0.035, 0.28), c, 0, 0.2, 0); [[-0.09, 0.03], [0.07, -0.03]].forEach(([x, z]) => b.add(tor(0.05, 0.026, 6, 12), '#C67F35', x, 0.25, z, { r: [H, 0, 0] })); b.add(tor(0.07, 0.034, 6, 14), '#FF8DB8', 0.1, 0.38, -0.07, { r: [0.2, 0, 0] }); b.add(cyl(0.01, 0.01, 0.18, 5), '#B9B3C0', 0.1, 0.28, -0.1); },
  bagel(b, c) { b.add(box(0.36, 0.22, 0.2), '#FFD9C2', 0, 0.15, 0); b.add(box(0.37, 0.035, 0.21), c, 0, 0.055, 0); [-0.045, 0.045].forEach((z) => { b.add(box(0.27, 0.012, 0.03), '#5A3640', 0, 0.262, z); b.add(tor(0.07, 0.034, 6, 12, PI), '#CF8D45', z * 1.2, 0.265, z); }); b.add(box(0.03, 0.06, 0.03), '#4A3640', 0.195, 0.18, 0); },
  juice(b, c) { b.add(cyl(0.12, 0.14, 0.2, 12), '#FFFFFF', -0.05, 0.13, 0); b.add(cyl(0.13, 0.13, 0.035, 12), c, -0.05, 0.24, 0); b.add(cyl(0.1, 0.05, 0.12, 12), '#D5F0FF', -0.05, 0.31, 0); b.add(sph(0.065, 9, 7), '#FF9A3D', -0.05, 0.41, 0); b.add(cyl(0.045, 0.04, 0.13, 9), '#FFB52A', 0.14, 0.09, 0.05); b.add(sph(0.05, 8, 6), '#FFD93D', 0.13, 0.07, -0.08); },
  cream(b, c) { b.add(cyl(0.08, 0.08, 0.28, 12), '#FFD0E2', -0.08, 0.17, 0); b.add(sph(0.08, 10, 6, 0, TAU, 0, H), c, -0.08, 0.31, 0); b.add(cyl(0.015, 0.025, 0.1, 7), '#FFFFFF', -0.08, 0.42, 0.03, { r: [0.5, 0, 0] }); b.add(cyl(0.075, 0.055, 0.08, 10), '#9FD3F2', 0.11, 0.07, 0.03); [[0.07, 0.13], [0.05, 0.18], [0.028, 0.22]].forEach(([q, y]) => b.add(sph(q, 8, 6), '#FFFAF2', 0.11, y, 0.03, { s: [1, 0.65, 1] })); b.add(sph(0.022, 7, 5), '#E8354F', 0.11, 0.25, 0.03); },
  soda(b, c) { b.add(box(0.38, 0.13, 0.2), '#BFE6FA', 0, 0.35, -0.02); b.add(box(0.39, 0.03, 0.21), c, 0, 0.42, -0.02); b.add(box(0.36, 0.3, 0.06), '#EAF7FF', 0, 0.17, -0.09); ['#F0447C', '#FFC043', '#7FC1EC'].forEach((k, i) => { b.add(cyl(0.018, 0.012, 0.06, 7), '#B9B3C0', -0.11 + i * 0.11, 0.26, 0.03); b.add(cyl(0.035, 0.028, 0.1, 8), k, -0.11 + i * 0.11, 0.08, 0.04); }); },
};
function makeMachine(id, grade) { const b = new Build(), c = GRADES[grade].color; b.add(box(0.42, 0.03, 0.32), c, 0, 0.015, 0); MODELS[id](b, c); if (grade === 2) b.add(new THREE.OctahedronGeometry(0.035), '#FFD65C', 0.17, 0.06, 0.15); return b.mesh(); }
function buildMachines() {
  machineG.children.forEach((m) => m.geometry.dispose()); machineG.clear();
  MACHINES.forEach((m, i) => { if (!S.machines[m.id]) return; const o = makeMachine(m.id, S.machines[m.id] - 1), [x, y] = MACHINE_AT[i]; o.position.set(x, y, i < 5 ? -5.18 : -5.27); o.scale.setScalar(i < 5 ? 1.05 : 1.15); machineG.add(o); });
}

/* ---- Venues ---- the world around the cafe, rebuilt when it moves */
const env = new THREE.Group(); scene.add(env);
const GY = -0.86; // ground level around the diorama
function block(b, x, z, w, h, d, col, o = {}) { // a building with windows on the two sides the camera sees
  const y0 = o.y ?? GY, win = o.win || '#CDEBFB', fx = Math.max(1, Math.round(w / 1.25)), fz = Math.max(1, Math.round(d / 1.25)), n = Math.max(1, Math.floor((h - (o.shop ? 2.2 : 0.4)) / 1.35)), y1 = y0 + (o.shop ? 2.3 : 0.5);
  b.add(box(w, h, d), col, x, y0 + h / 2, z); b.add(box(w + 0.25, 0.22, d + 0.25), o.roof || '#FFFFFF', x, y0 + h + 0.1, z);
  for (let k = 0; k < n; k++) { for (let i = 0; i < fx; i++) b.add(box(0.62, 0.8, 0.06), (i + k) % 3 ? win : o.win2 || '#FFF1C9', x - w / 2 + (i + 0.5) * w / fx, y1 + 0.5 + k * 1.35, z + d / 2 + 0.02); for (let i = 0; i < fz; i++) b.add(box(0.06, 0.8, 0.62), (i + k) % 2 ? win : o.win2 || '#FFF1C9', x + w / 2 + 0.02, y1 + 0.5 + k * 1.35, z - d / 2 + (i + 0.5) * d / fz); }
  if (o.shop) { const a = Math.round(w / 0.4);
    b.add(box(w * 0.5, 1.3, 0.06), '#BFE3F5', x - w * 0.15, y0 + 1.0, z + d / 2 + 0.03); b.add(box(0.75, 1.6, 0.07), o.shop, x + w * 0.3, y0 + 0.8, z + d / 2 + 0.03); for (let i = 0; i < a; i++) b.add(box(w / a, 0.07, 0.8), i % 2 ? '#FFFFFF' : o.shop, x - w / 2 + (i + 0.5) * w / a, y0 + 1.95, z + d / 2 + 0.34, { r: [0.45, 0, 0] });
    const e = Math.round(d / 0.4); b.add(box(0.06, 1.3, d * 0.6), '#BFE3F5', x + w / 2 + 0.03, y0 + 1.0, z); for (let i = 0; i < e; i++) b.add(box(0.8, 0.07, d / e), i % 2 ? '#FFFFFF' : o.shop, x + w / 2 + 0.34, y0 + 1.95, z - d / 2 + (i + 0.5) * d / e, { r: [0, 0, -0.45] }); }
}
function treeAt(b, x, z, s = 1, cols = ['#8CC47E', '#A5D494', '#79B56C'], y = GY) { b.add(cyl(0.1 * s, 0.15 * s, 1.1 * s, 7), '#8C5C48', x, y + 0.55 * s, z); [[0, 1.6, 0, 0.62], [0.35, 1.35, 0.15, 0.42], [-0.35, 1.4, -0.1, 0.44], [0.05, 2.05, -0.05, 0.42]].forEach(([a, h, c, q], i) => b.add(ico(q * s, 1), cols[i % cols.length], x + a * s, y + h * s, z + c * s, { jit: 0.07 })); }
function palmAt(b, x, z, h = 3.2, y = GY) { for (let i = 0; i < 6; i++) b.add(cyl(0.11 - i * 0.007, 0.13 - i * 0.007, h / 6 + 0.04, 7), i % 2 ? '#B98256' : '#A9714A', x + i * i * 0.02, y + (i + 0.5) * h / 6, z); const tx = x + 0.6, ty = y + h; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; [[0.45, 0.06, 0.9], [1.05, -0.22, 0.75]].forEach(([q, dy, l], k) => b.add(box(l, 0.05, 0.3 - k * 0.08), i % 2 ? '#5FAE5A' : '#7CC46E', tx + Math.cos(a) * q, ty + dy, z + Math.sin(a) * q, { r: [0, -a, k ? -0.7 : -0.12] })); } [0, 2, 4].forEach((a) => b.add(sph(0.12, 7, 6), '#8A5630', tx + Math.cos(a) * 0.16, ty - 0.14, z + Math.sin(a) * 0.16)); }
function lampAt(b, x, z, col = '#4A3640') { b.add(cyl(0.05, 0.08, 2.6, 7), col, x, GY + 1.3, z); b.add(box(0.3, 0.34, 0.3), '#FFF0B8', x, GY + 2.75, z); b.add(cone(0.28, 0.2, 4), col, x, GY + 3.02, z, { r: [0, PI / 4, 0] }); }
function benchAt(b, x, z, ry = 0, col = '#D9A066') { const c = Math.cos(ry), s = Math.sin(ry); b.add(box(1.5, 0.08, 0.45), col, x, GY + 0.42, z, { r: [0, ry, 0] }); b.add(box(1.5, 0.4, 0.07), col, x - s * 0.22, GY + 0.72, z - c * 0.22, { r: [0, ry, 0] }); [-0.55, 0.55].forEach((d) => b.add(box(0.08, 0.4, 0.4), '#4A3640', x + c * d, GY + 0.2, z - s * d, { r: [0, ry, 0] })); }
function sign(text, w, h, bg, fg, x, y, z, ry = 0) { // canvas lettering, so it needs no font file
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${c.height * 0.62}px ui-rounded, "SF Pro Rounded", "Segoe UI", sans-serif`; g.fillText(text, 256, c.height * 0.54, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; env.add(m);
}
const carMesh = (col) => { const b = new Build(); b.add(box(2.1, 0.45, 0.95), col, 0, 0.42, 0); b.add(box(1.15, 0.42, 0.85), '#FFFFFF', -0.1, 0.84, 0); b.add(box(1.17, 0.28, 0.87), '#A9D9EE', -0.1, 0.84, 0); b.add(box(0.7, 0.05, 0.87), col, -0.1, 1.06, 0); [[-0.62, 0.45], [0.62, 0.45], [-0.62, -0.45], [0.62, -0.45]].forEach(([x, z]) => b.add(cyl(0.2, 0.2, 0.14, 12), '#3A2C34', x, 0.2, z, { r: [H, 0, 0] })); b.add(box(0.05, 0.12, 0.7), '#FFF0B8', 1.05, 0.46, 0); return b.mesh(MAT, false, false); };
const VENUE_BUILD = {
  street(b) {
    b.add(box(32, 0.5, 32), '#EADDE4', 0, GY - 0.27, 0); b.add(box(32, 0.04, 4.4), '#A39CB4', 0, GY, 13.1); b.add(box(32, 0.12, 0.25), '#FFFFFF', 0, GY + 0.02, 10.75); for (let i = 0; i < 14; i++) b.add(box(1.2, 0.03, 0.14), '#FFFFFF', -15 + i * 2.3, GY + 0.03, 13.1); for (let i = 0; i < 7; i++) b.add(box(0.4, 0.035, 3.6), '#FFFFFF', -11.4 + i * 0.75, GY + 0.03, 13.1);
    [[-13.2, 4.6, 6.4, '#FFD9C2', '#E8788F'], [-7.8, 5.2, 7.6, '#CFE3F7', '#5FA3DC'], [-2, 5.4, 6.2, '#FFE6A8', '#F29A4A'], [3.8, 5.2, 8.2, '#D9CDF2', '#9A7BDB'], [9.4, 5, 6.6, '#CDEBD5', '#5FAE7A'], [14.2, 3.4, 7.4, '#F9C6D6', '#D9648E']].forEach(([x, w, h, c, s]) => block(b, x, -11.2, w, h, 4, c, { shop: s, roof: s }));
    [[-6.6, 5, 6.8, '#F7C9B8', '#C9603F'], [-1.2, 4.6, 5.6, '#CFE8E2', '#4FA08C'], [7.4, 5, 6.4, '#F3D3EA', '#B0579A']].forEach(([z, d, h, c, s]) => block(b, -13, z, 4, h, d, c, { shop: s, roof: s }));
    [[-9.4, 6.4], [-9.4, -3.4], [11.8, 6.8], [11.8, -3.2]].forEach(([x, z]) => treeAt(b, x, z, 1.1, ['#FFC2B0', '#FFD9D0', '#FFFFFF'])); [[-9.5, 9.9], [-2.6, 10.2], [5, 10.2], [12, 10.2], [-9.5, 0.4]].forEach(([x, z]) => lampAt(b, x, z)); benchAt(b, 12.4, 1.6, H, '#F29BB8'); benchAt(b, 12.4, 4.2, H, '#9FD3F2');
    b.add(cyl(0.25, 0.25, 0.7, 10), '#E2455F', 11.6, GY + 0.4, -6.2); b.add(sph(0.25, 10, 6, 0, TAU, 0, H), '#E2455F', 11.6, GY + 0.75, -6.2);
    [['#F7A8C4', 1.6, 12.1, 0], ['#8CC7EE', -1.3, 14.1, -9], ['#FFD36B', 1.2, 12.1, 17]].forEach(([c, v, z, o]) => { const m = carMesh(c); m.position.set(0, GY + 0.02, z); if (v < 0) m.rotation.y = PI; m.userData.car = { v, o, a: -15, len: 30 }; env.add(m); });
  },
  mall(b) {
    b.add(box(32, 0.5, 32), '#F4ECF3', 0, GY - 0.27, 0); for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if ((i + j) % 2) b.add(box(1.98, 0.02, 1.98), (i * 3 + j) % 5 ? '#E6DAE9' : '#FBD3E1', -15 + i * 2, GY, -15 + j * 2);
    const shop = (x, z, w, c, c2, turn, y) => { const at = (w2, h, d, col, u, v, o) => (turn ? b.add(box(d, h, w2), col, x + o, y + v, z + u) : b.add(box(w2, h, d), col, x + u, y + v, z + o)); at(w, 3.6, 0.5, c, 0, 1.8, 0); at(w * 0.62, 2.1, 0.1, '#D9F1FC', -w * 0.12, 1.15, 0.27); at(w * 0.18, 2.2, 0.1, '#FFF6E0', w * 0.34, 1.1, 0.28); at(w * 0.86, 0.6, 0.16, c2, 0, 2.85, 0.32); at(0.22, 3.6, 0.7, '#FFFFFF', w / 2, 1.8, 0.05); [-0.28, -0.1, 0.06].forEach((u, i) => { at(0.24, 0.7, 0.2, ['#F7A8C4', '#8CC7EE', '#FFD36B'][i], u * w, 0.85, 0.36); at(0.2, 0.2, 0.2, '#F5CBA7', u * w, 1.32, 0.36); }); };
    const P = [['#FFDCE8', '#E8558F'], ['#D8ECFA', '#4C93CF'], ['#FFF0C9', '#E9A23B'], ['#E3DAF6', '#8A63CF'], ['#D8F0E2', '#3F9E74'], ['#FFE0D0', '#E0714A']];
    for (let f = 0; f < 2; f++) { for (let i = 0; i < 5; i++) shop(-10.6 + i * 5.6, -12.4 - f * 0.01, 5.4, ...P[(i + f * 2) % 6], false, GY + f * 4.1); for (let i = 0; i < 4; i++) if (f || i !== 2) shop(-14, -8.6 + i * 5.6, 5.4, ...P[(i + 3 + f) % 6], true, GY + f * 4.1); b.add(box(30, 0.35, 2.4 - f), '#FFFFFF', 0, GY + 3.85 + f * 4.1, -11.6); b.add(box(2.4 - f, 0.35, 28), '#FFFFFF', -13.2, GY + 3.85 + f * 4.1, 0); }
    for (let i = 0; i < 20; i++) { b.add(box(0.06, 0.8, 0.06), '#E8B84A', -14 + i * 1.5, GY + 4.4, -10.5); b.add(box(0.06, 0.8, 0.06), '#E8B84A', -12.1, GY + 4.4, -10.5 + i * 1.3); } b.add(box(30, 0.08, 0.1), '#E8B84A', 0, GY + 4.82, -10.5); b.add(box(0.1, 0.08, 26), '#E8B84A', -12.1, GY + 4.82, 2);
    for (let i = 0; i < 12; i++) b.add(box(0.5, 0.24, 1.3), i % 2 ? '#B9B3C6' : '#CFC9DA', 11.2 + i * 0.36, GY + 0.12 + i * 0.24, -6.4); [-0.75, 0.75].forEach((d) => b.add(box(5.2, 0.5, 0.1), '#F7A8C4', 13.1, GY + 1.9, -6.4 + d, { r: [0, 0, 0.588] })); // escalator
    b.add(cyl(1.7, 1.8, 0.45, 20), '#FFFFFF', 12.6, GY + 0.22, 5.4); b.add(cyl(1.5, 1.5, 0.06, 20), '#8FD6EE', 12.6, GY + 0.46, 5.4); b.add(cyl(0.16, 0.24, 1.2, 10), '#FFFFFF', 12.6, GY + 0.9, 5.4); b.add(cyl(0.7, 0.3, 0.16, 16), '#FFFFFF', 12.6, GY + 1.5, 5.4); b.add(sph(0.26, 10, 7), '#BFEAF8', 12.6, GY + 1.75, 5.4); // fountain
    [[-9.6, 7.6], [-9.6, -3], [11.4, -1], [6, 12.6], [-3, 12.6]].forEach(([x, z]) => { b.add(cyl(0.5, 0.4, 0.6, 12), '#FFFFFF', x, GY + 0.3, z); palmAt(b, x - 0.2, z, 1.7, GY + 0.5); }); benchAt(b, 1.6, 12.4, 0, '#F29BB8'); benchAt(b, 9.6, 12.4, 0, '#9FD3F2'); benchAt(b, -7.4, 12.4, 0, '#B7ABDD');
    sign('SHOPPING MALL', 6.4, 1.1, '#E8558F', '#FFFFFF', 0.2, GY + 9.1, -12); 
  },
  beach(b) {
    b.add(box(32, 0.5, 32), '#F8E3B6', 0, GY - 0.27, 0); const w = new Build(), foam = new Build(); // the sea runs along the back and the front corner
    w.add(box(32, 0.08, 7.4), '#63CBE0', 0, GY + 0.03, -12.3); w.add(box(32, 0.06, 2.4), '#93E0E8', 0, GY + 0.02, -8.7); w.add(box(32, 0.08, 4), '#63CBE0', 0, GY + 0.03, 14); w.add(box(32, 0.06, 1.2), '#93E0E8', 0, GY + 0.02, 11.7);
    for (let i = 0; i < 22; i++) { foam.add(sph(0.55, 8, 4), '#FFFFFF', -15 + i * 1.45, GY + 0.05, -7.5 + Math.sin(i * 1.7) * 0.22, { s: [1.7, 0.12, 0.55] }); foam.add(sph(0.55, 8, 4), '#FFFFFF', -15 + i * 1.45, GY + 0.05, 11.1 + Math.sin(i * 2.1) * 0.2, { s: [1.7, 0.12, 0.45] }); if (i % 3 === 0) foam.add(box(1.4, 0.03, 0.1), '#E4FBFF', -14 + i * 1.4, GY + 0.09, -11 - (i % 5) * 0.8); }
    const wm = w.mesh(MAT, false, true), fm = foam.mesh(MAT, false, false); fm.userData.tide = wm.userData.tide = true; env.add(wm, fm);
    [['#FF9CC2', -4.6], ['#8CC7EE', -1.4], ['#FFD36B', 6.4]].forEach(([c, z]) => { b.add(box(2.6, 2.4, 2.4), c, -12.8, GY + 1.2, z); for (let i = 0; i < 5; i++) b.add(box(0.06, 2.2, 0.2), '#FFFFFF', -11.48, GY + 1.2, z - 0.96 + i * 0.48); b.add(cyl(0.02, 1.95, 1.1, 4), '#FFFFFF', -12.8, GY + 2.9, z, { r: [0, PI / 4, 0] }); b.add(box(0.08, 1.5, 0.75), '#7A4632', -11.46, GY + 0.75, z); });
    [[-10, -5.8, 4.2], [-10.2, 8.6, 3.6], [11, -5.2, 4.4], [12.8, -3.8, 3.4], [3.2, -7.0, 5.6], [-3.6, -7.1, 5.2]].forEach(([x, z, h]) => palmAt(b, x, z, h));
    [[12.6, 2, '#FF8DB8'], [12.8, 6.6, '#5FB3E8'], [-10.4, 1, '#FFC043']].forEach(([x, z, c]) => { b.add(cyl(0.05, 0.05, 2.2, 7), '#FFFFFF', x, GY + 1.1, z); for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(1.25, 0.5, 1, 1, false, k * TAU / 8, TAU / 8), k % 2 ? '#FFFFFF' : c, x, GY + 2.3, z); b.add(box(0.85, 0.05, 1.9), c, x + 1.1, GY + 0.04, z + 0.5); b.add(box(0.85, 0.055, 0.3), '#FFFFFF', x + 1.1, GY + 0.04, z + 0.2); });
    [['#FF7DB2', 0], ['#4FB3E8', 0.55], ['#FFD36B', 1.1]].forEach(([c, d]) => { b.add(sph(0.3, 10, 7), c, 11.2, GY + 1.0, 9.0 - d, { s: [0.22, 3.4, 0.85] }); b.add(box(0.15, 1.9, 0.06), '#FFFFFF', 11.22, GY + 1.0, 9.0 - d); });
    b.add(box(1.1, 0.3, 1.1), '#EBCB8C', 12.6, GY + 0.15, -1); [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].forEach(([x, z]) => { b.add(cyl(0.18, 0.2, 0.62, 9), '#EBCB8C', 12.6 + x, GY + 0.31, -1 + z); b.add(cone(0.21, 0.26, 9), '#DDB673', 12.6 + x, GY + 0.75, -1 + z); }); b.add(sph(0.32, 10, 8), '#FF8DB8', 11.2, GY + 0.32, 0.6); b.add(sph(0.325, 10, 3), '#FFFFFF', 11.2, GY + 0.32, 0.6, { s: [1, 0.3, 1] });
    const s = new Build(); s.add(box(2.4, 0.5, 0.95), '#FFFFFF', 0, 0.2, 0); s.add(box(2.6, 0.14, 1.05), '#FF7DB2', 0, 0.46, 0); s.add(cyl(0.05, 0.05, 3.2, 7), '#A9714A', 0, 2, 0); s.add(cone(1.1, 2.5, 3), '#FFF6EE', 0.42, 2.15, 0, { s: [1, 1, 0.06] }); const sm = s.mesh(MAT, false, false); sm.position.set(8, GY, -12.6); sm.userData.drift = 2; const wrap = new THREE.Group(); wrap.add(sm); sm.position.set(8, GY, -12.6); wrap.userData.drift = 1; env.add(wrap);
  },
  sky(b) {
    const x1 = X1 + 4.2, z1 = Z1 + 3.4, x0 = -10, z0 = -9.4, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; // hotel roof
    b.add(box(w, 0.5, d), '#EDE3EE', cx, GY - 0.27, cz); b.add(box(w + 0.6, 0.5, d + 0.6), '#E8B84A', cx, GY - 0.75, cz); for (let i = 0; i < w / 2; i++) for (let j = 0; j < d / 2; j++) if ((i + j) % 2) b.add(box(1.94, 0.02, 1.94), '#DCCFE2', Math.min(x0 + 1 + i * 2, x1 - 1), GY, Math.min(z0 + 1 + j * 2, z1 - 1));
    const col = (hex, k) => `#${new THREE.Color(hex).lerp(new THREE.Color('#F4B6C6'), k).getHexString()}`; // towers fade into the haze below
    const tower = (x, z, tw, td, top, hex) => { for (let k = 0; k < 7; k++) { const y = top - k * 2.6, f = clamp((k * 2.6 - top - 1) / 17, 0, 0.92); b.add(box(tw, 2.6, td), col(hex, f), x, y - 1.3, z); const a = Math.round(tw / 0.9), c = Math.round(td / 0.9); for (let r = 0; r < 2; r++) { for (let i = 0; i < a; i++) b.add(box(0.5, 0.7, 0.05), col((i * 7 + k * 3 + r) % 4 ? '#8FA6D6' : '#FFE49A', f), x - tw / 2 + (i + 0.5) * tw / a, y - 0.7 - r * 1.3, z + td / 2 + 0.01); for (let i = 0; i < c; i++) b.add(box(0.05, 0.7, 0.5), col((i * 5 + k + r) % 4 ? '#7F97CC' : '#FFE49A', f), x + tw / 2 + 0.01, y - 0.7 - r * 1.3, z - td / 2 + (i + 0.5) * td / c); } } };
    tower(cx, cz, w - 0.4, d - 0.4, GY - 1, '#D9B4CF');
    [[-16, -16, 4.6, 4.6, 5.5, '#8E9BD0'], [-9, -18, 4, 4, 2.5, '#C79AC9'], [-3, -16, 4.4, 4, 6.8, '#7F8FC9'], [3.6, -17.5, 4, 4, 3.6, '#E0A3B8'], [10, -16, 5, 4.4, 5.6, '#9C8CCB'], [17, -15, 4.4, 4.4, 1.5, '#D79DBB'], [-17, -8.5, 4, 4.4, 3.2, '#D79DBB'], [-16.5, -2, 4.4, 4.4, 6.2, '#9C8CCB'], [-18, 5, 4, 4.4, 1.4, '#8E9BD0'], [-16, 12, 4.6, 4.6, -1.5, '#C79AC9'], [-8, 19, 4.4, 4, -5, '#8E9BD0'], [0, 21, 4, 4, -6.5, '#D79DBB'], [8, 20, 4.6, 4, -4.6, '#9C8CCB'], [20, 8, 4, 4.6, -5.4, '#C79AC9'], [20, -1, 4.4, 4.4, -3.6, '#7F8FC9'], [20, -8, 4, 4, -1.8, '#E0A3B8'], [17, 17, 4.4, 4.4, -8, '#8E9BD0']].forEach((t) => tower(...t));
    const rail = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 1.4), g = Math.abs(bx - ax) > 0.1; for (let i = 0; i <= n; i++) b.add(cyl(0.035, 0.035, 0.85, 6), '#E8B84A', lerp(ax, bx, i / n), GY + 0.42, lerp(az, bz, i / n)); b.add(box(g ? l : 0.08, 0.07, g ? 0.08 : l), '#E8B84A', (ax + bx) / 2, GY + 0.86, (az + bz) / 2); }; rail(x0 + 0.2, z1 - 0.2, x1 - 0.2, z1 - 0.2); rail(x1 - 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2); rail(x0 + 0.2, z0 + 0.2, x1 - 0.2, z0 + 0.2); rail(x0 + 0.2, z0 + 0.2, x0 + 0.2, z1 - 0.2);
    b.add(box(2.4, 0.12, 6), '#FFFFFF', X1 + 2.3, GY + 0.05, 0); b.add(box(2, 0.13, 5.6), '#5CC9E6', X1 + 2.3, GY + 0.06, 0); [-1.6, 0.6].forEach((z) => b.add(tor(0.32, 0.12, 7, 14), z > 0 ? '#FF8DB8' : '#FFD36B', X1 + 2.1, GY + 0.16, z, { r: [H, 0, 0] })); // rooftop pool
    [[-8.8, 7.4], [-8.8, -1.4], [X1 + 2.4, -6.6], [X1 + 2.6, 5]].forEach(([x, z]) => { b.add(box(0.8, 0.5, 0.8), '#FFFFFF', x, GY + 0.25, z); b.add(ico(0.5, 1), '#7DBB74', x, GY + 0.8, z, { jit: 0.1 }); b.add(ico(0.34, 1), '#93CB86', x, GY + 1.25, z, { jit: 0.1 }); });
    [-2.6, 2.6].forEach((x) => b.add(cyl(0.07, 0.07, 5.4, 6), '#7A6A8C', x, GY + 2.7, -8.4)); sign('HOTEL', 6, 1.5, '#5B3F86', '#FFE49A', 0, GY + 5.4, -8.3);
    const c = new Build(); [[-13, -7, 6, 1.2], [14, -8, 9, 1.4], [7, -11, 16, 1.3], [-6, -10, 15, 1.1], [18, -6, -4, 1.2], [-12, -2, -13, 1.1]].forEach(([x, y, z, s]) => [[0, 0, 0, 0.8], [0.9, -0.1, 0.2, 0.55], [-0.9, -0.1, -0.1, 0.6], [0.2, 0.3, -0.4, 0.55]].forEach(([a, h, e, q]) => c.add(ico(q * s, 1), '#FFFFFF', x + a * s, y + h * s, z + e * s))); const cm = c.mesh(MAT, false, false); cm.userData.drift = 1; env.add(cm);
  },
};
const trash = (g) => { g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (![MAT, GLASS, GLOW, LEAF].includes(o.material)) { o.material.map?.dispose(); o.material.dispose(); } } }); g.clear(); };
function buildVenue() {
  trash(env); const b = new Build();
  VENUE_BUILD[venue().id](b); TINT = deco().tint; [0, 1, 2].forEach((i) => b.add(box(0.55, 0.26, 1.9), i % 2 ? '#FFF3E6' : '#F9B9CE', X0 - 2 - i * 0.5, -0.24 - i * 0.24, DOOR_Z)); // steps up to the door
  TINT = null;  env.add(b.mesh(MAT, false, true)); document.body.dataset.venue = venue().id;
}
/* Rebuilds the cafe for the current renovation level and venue. */
function buildWorld() {
  X1 = S.level ? 9 : 6; Z1 = S.level > 1 ? 9 : 5.5; TABLES.length = 0; TABLES.push(...ALL_TABLES.slice(0, level().tables));
  if (counterCase) counterCase.clear(); trash(cafe); buildDiorama(); buildGrid(); buildPickables(); buildMachines(); buildVenue(); BOUNDS = findBounds();
  const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2; sun.position.set(cx + 8, 13, cz + 4.5); sun.target.position.set(cx, 0, cz);
  refreshCase(); syncCats();
}

/* steam, sparkles and hearts share one instanced pool */
const puffs = { n: 60, d: [], i: 0, mesh: null };
function buildPuffs() {
  puffs.mesh = new THREE.InstancedMesh(ico(0.09, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 }), puffs.n);
  puffs.mesh.frustumCulled = false;
  for (let i = 0; i < puffs.n; i++) { puffs.d.push({ life: 0, max: 1, p: new V3(), v: new V3(), s: 1 }); puffs.mesh.setColorAt(i, new THREE.Color('#fff')); }
  scene.add(puffs.mesh);
}
function puff(x, y, z, color, n = 6, spread = 1, up = 1) {
  const c = new THREE.Color(color);
  for (let k = 0; k < n; k++) { const d = puffs.d[puffs.i]; d.life = d.max = rand(0.5, 0.95); d.p.set(x + rand(-0.15, 0.15) * spread, y, z + rand(-0.15, 0.15) * spread); d.v.set(rand(-0.8, 0.8) * spread, rand(0.6, 1.4) * up, rand(-0.8, 0.8) * spread); d.s = rand(0.5, 1.1); puffs.mesh.setColorAt(puffs.i, c); puffs.i = (puffs.i + 1) % puffs.n; }
  puffs.mesh.instanceColor.needsUpdate = true;
}

/* ============================== 5. PATHFINDING & MOVEMENT ============================== */
const blocked = new Uint8Array(GW * GD), agents = [];
const ci = (x) => clamp(Math.floor((x - X0) / CELL), 0, GW - 1), cj = (z) => clamp(Math.floor((z - Z0) / CELL), 0, GD - 1);
const cellAt = (x, z) => cj(z) * GW + ci(x);
const cellX = (c) => X0 + ((c % GW) + 0.5) * CELL, cellZ = (c) => Z0 + (Math.floor(c / GW) + 0.5) * CELL;
const isFree = (x, z) => x > X0 + 0.15 && x < X1 - 0.15 && z > Z0 + 0.15 && z < Z1 - 0.15 && !blocked[cellAt(x, z)];
function blockRect(x0, z0, x1, z1, pad = 0.1) { for (let c = 0; c < GW * GD; c++) { const x = cellX(c), z = cellZ(c); if (x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) blocked[c] = 1; } }
function buildGrid() {
  blocked.fill(0); for (let c = 0; c < GW * GD; c++) if (cellX(c) > X1 || cellZ(c) > Z1) blocked[c] = 1;
  blockRect(COUNTER.x0 - 1, COUNTER.z0, COUNTER.x1, COUNTER.z1); blockRect(-6, -5.5, 1.5, -5.0, 0); blockRect(SINK.x0, SINK.z0, SINK.x1, SINK.z1);
  TABLES.forEach((t) => blockRect(t.x - 1.2, t.z - 0.5, t.x + 1.25, t.z + 0.5, 0.05));
  for (let c = 0; c < GW * GD; c++) if (Math.hypot(cellX(c) - TREE.x, cellZ(c) - TREE.z) < TREE.r + 0.22) blocked[c] = 1;
  [[5.5, 5.0], [-5.5, 4.95], [2.35, -5]].forEach(([x, z]) => blockRect(x - 0.25, z - 0.25, x + 0.25, z + 0.25));
  if (S.level) blockRect(6.2, -5.5, 8.9, -4.9, 0);
  if (S.level > 1) { blockRect(PIANO[0] - 0.95, PIANO[1] - 0.65, PIANO[0] + 0.95, PIANO[1] + 0.5, 0); HEDGES.forEach(([a, c]) => blockRect(a, ZI - 0.2, c, ZI + 0.2, 0.1)); [[X0 + 0.3, 8.7], [8.7, 8.7]].forEach(([x, z]) => blockRect(x - 0.2, z - 0.2, x + 0.2, z + 0.2)); }
  const near = (list) => [...new Set(list.filter(([x, z]) => isFree(x, z)).map(([x, z]) => cellAt(x, z)))];
  TABLES.forEach((t) => {
    t.spots = near([[t.x - 0.3, t.z + 0.8], [t.x + 0.3, t.z + 0.8], [t.x - 0.3, t.z - 0.8], [t.x + 0.3, t.z - 0.8]]);
    t.seats = [{ x: t.x - 0.9, z: t.z, ry: H }, { x: t.x + 0.88, z: t.z, ry: -H }];
    t.seats.forEach((s) => { s.spots = near([[s.x, t.z + 0.8], [s.x, t.z - 0.8], [s.x, t.z + 1.05]]); });
  });
  COUNTER.spots = near([-3.8, -3.2, -2.6, -2.0, -1.4, -0.8, -0.2, 0.4].map((x) => [x, -2.8]));
  SINK.spots = near([[3.6, -3.9], [4.2, -3.9], [4.8, -3.9]]);
}
function nearestFree(c) {
  if (!blocked[c]) return c; let best = c, bd = 1e9;
  for (let k = 0; k < GW * GD; k++) if (!blocked[k]) { const d = (cellX(k) - cellX(c)) ** 2 + (cellZ(k) - cellZ(c)) ** 2; if (d < bd) { bd = d; best = k; } } return best;
}
/* A* over the shared grid. Every agent (Zatil, staff, guests) uses it. Cells where someone
 * is standing cost more instead of being blocked, so routes bend around people yet nobody
 * can wall anyone in. `goals` may hold several acceptable cells. */
function findPath(from, goals, self) {
  const start = nearestFree(cellAt(from.x, from.z)), goal = new Set(goals), N = GW * GD;
  const g = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), soft = new Float32Array(N), heap = [];
  for (const a of agents) if (a !== self && !a.path && !a.seated) soft[cellAt(a.pos.x, a.pos.z)] = 3;
  const h = (c) => { let m = 1e9; for (const q of goals) { const dx = Math.abs(c % GW - q % GW), dz = Math.abs(((c / GW) | 0) - ((q / GW) | 0)); m = Math.min(m, Math.max(dx, dz) + 0.414 * Math.min(dx, dz)); } return m; };
  const push = (c, f) => { let i = heap.push([f, c]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[i][0] <= heap[k][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return t[1]; };
  g[start] = 0; push(start, h(start)); let end = -1;
  while (heap.length) {
    const c = pop(); if (done[c]) continue; done[c] = 1; if (goal.has(c)) { end = c; break; }
    const x = c % GW, z = (c / GW) | 0;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue; const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GD) continue;
      const n = nz * GW + nx; if (blocked[n] || done[n]) continue; if (dx && dz && (blocked[z * GW + nx] || blocked[nz * GW + x])) continue;
      const ng = g[c] + (dx && dz ? 1.414 : 1) + soft[n]; if (ng < g[n]) { g[n] = ng; prev[n] = c; push(n, ng + h(n)); }
    }
  }
  if (end < 0) return [];
  const pts = []; for (let c = end; c !== -1; c = prev[c]) pts.unshift({ x: cellX(c), z: cellZ(c) });
  const out = []; let i = 0, cur = { x: cellX(start), z: cellZ(start) }; // string-pull for smooth diagonals
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clearLine(cur, pts[j])) j--; out.push(pts[j]); cur = pts[j]; i = j; }
  return out.length ? out : [pts[0]];
}
function clearLine(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.12), ox = -(b.z - a.z) / d * 0.16, oz = (b.x - a.x) / d * 0.16;
  for (let i = 0; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n); if (!isFree(x + ox, z + oz) || !isFree(x - ox, z - oz)) return false; } return true;
}

class Agent {
  constructor(person, x, z, speed) {
    this.P = person; this.pos = new V3(x, 0, z); this.speed = speed; this.path = null; this.cb = null; this.ry = 0; this.ph = rand(6); this.tray = []; this.cap = 0; this.seated = false; this.work = 0; this.mov = 0;
    scene.add(person.root); agents.push(this);
  }
  go(goals, cb) { const p = findPath(this.pos, goals, this); this.path = p.length ? p : null; this.cb = cb; this.pathT = 0; if (!p.length) { this.cb = null; cb && cb(); } }
  walkTo(x, z, cb) { this.path = [{ x, z }]; this.cb = cb; this.pathT = 0; this.free = true; }
  stop() { this.path = null; this.cb = null; }
  face(x, z) { this.want = Math.atan2(x - this.pos.x, z - this.pos.z); }
  addTray() { // 3D serving tray held at the shoulder
    const t = new THREE.Group(), b = new Build(); b.add(cyl(0.44, 0.4, 0.035, 20), '#E8B84A', 0, 0, 0); b.add(cyl(0.38, 0.38, 0.012, 20), '#FFE7EF', 0, 0.02, 0); b.add(tor(0.43, 0.018, 5, 22), '#F3CE73', 0, 0.02, 0, { r: [H, 0, 0] });
    t.add(b.mesh()); t.position.set(0.5, 1.38, -0.04); this.P.inner.add(t); this.trayG = t; t.visible = false; this.slotsG = [];
  }
  refreshTray() {
    if (!this.trayG) return; this.slotsG.forEach((m) => this.trayG.remove(m)); this.slotsG = [];
    const n = this.tray.length, at = n === 1 ? [[0, 0]] : n === 2 ? [[-0.19, 0.03], [0.19, -0.03]] : [[-0.18, 0.13], [0.18, 0.13], [0, -0.19], [0, 0.02], [0.05, 0.05]];
    this.tray.forEach((d, i) => { const m = d.dirty ? makeDirty(d.cat) : makeDish(d.item); m.scale.setScalar(n > 1 ? 0.78 : 0.95); m.position.set(at[Math.min(i, 4)][0], 0.03 + Math.max(0, i - 2) * 0.07, at[Math.min(i, 4)][1]); this.trayG.add(m); this.slotsG.push(m); });
    this.trayG.visible = n > 0;
  }
  move(dt) {
    let moving = false;
    if (this.path) {
      this.pathT += dt; let left = this.speed * dt;
      while (left > 0 && this.path && this.path.length) { const p = this.path[0], dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 0.02) this.want = Math.atan2(dx, dz); if (d <= left) { this.pos.x = p.x; this.pos.z = p.z; left -= d; this.path.shift(); } else { this.pos.x += dx / d * left; this.pos.z += dz / d * left; left = 0; } }
      if (this.pathT > 14 && this.path.length) { const e = this.path[this.path.length - 1]; this.pos.x = e.x; this.pos.z = e.z; this.path = []; } // safety net
      moving = true;
      if (!this.path.length) { this.path = null; this.free = false; const f = this.cb; this.cb = null; f && f(); }
      else if (!this.free) for (const o of agents) { // sidestep: only ever pushes sideways, so progress never stops
        if (o === this || o.seated) continue; const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.5 && d > 0.001) { const k = (0.5 - d) * 1.6 * dt, sx = Math.cos(this.want), sz = -Math.sin(this.want), side = dx * sx + dz * sz >= 0 ? 1 : -1, nx = this.pos.x + sx * side * k, nz = this.pos.z + sz * side * k; if (isFree(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } }
      }
    }
    this.pose(dt, moving || this.manual);
  }
  pose(dt, moving) {
    const P = this.P; this.mov = lerp(this.mov, moving ? 1 : 0, Math.min(1, dt * 12)); this.ph += dt * (moving ? this.speed * 3.6 : 2);
    if (this.want !== undefined) { let d = this.want - this.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); this.ry += d * Math.min(1, dt * 13); }
    P.root.position.set(this.pos.x, this.pos.y, this.pos.z); P.root.rotation.y = this.ry;
    const s = Math.sin(this.ph), m = this.mov, carry = this.trayG && this.tray.length;
    if (this.seated) {
      P.legL.rotation.x = P.legR.rotation.x = -1.45; P.inner.position.y = 0.02; P.body.rotation.x = 0; const eat = this.eating ? Math.sin(this.ph * 3) : 0;
      P.armL.rotation.x = -0.75; P.armR.rotation.x = -0.95 - eat * 0.45; P.head.rotation.x = this.eating ? 0.12 + eat * 0.05 : Math.sin(this.ph * 0.7) * 0.03; P.head.rotation.y = this.eating ? 0 : Math.sin(this.ph * 0.37) * 0.25; return;
    }
    const md = this.mood && !this.mood.walk ? this.mood.kind : ''; if (this.P.phone) P.phone.visible = !!this.phone || md === 'phone';
    P.legL.scale.y = P.legR.scale.y = md === 'sit' ? 1.35 : 1; P.legL.rotation.z = P.legR.rotation.z = 0;
    if (md === 'sit') { P.legL.rotation.x = P.legR.rotation.x = -1.5; P.legL.rotation.z = -0.22; P.legR.rotation.z = 0.22; P.inner.position.y = -0.37 * P.scale; P.inner.rotation.z = 0; P.body.rotation.x = 0; P.head.rotation.x = 0.3; P.head.rotation.y = Math.sin(this.ph * 0.9) * 0.18; P.armL.rotation.x = P.armR.rotation.x = -0.35; P.armL.rotation.z = -0.35; P.armR.rotation.z = 0.35; return; }
    P.legL.rotation.x = s * 0.75 * m; P.legR.rotation.x = -s * 0.75 * m; P.inner.position.y = Math.abs(Math.cos(this.ph)) * 0.055 * m + (1 - m) * Math.sin(this.ph) * 0.008; P.inner.rotation.z = Math.sin(this.ph) * 0.045 * m; P.body.rotation.x = 0.06 * m; P.head.rotation.x = 0; P.head.rotation.y = (1 - m) * Math.sin(this.ph * 0.4) * 0.2;
    if (md) { P.head.rotation.y = 0; P.head.rotation.x = 0.36; if (md === 'phone') { P.armL.rotation.x = -1.75; P.armR.rotation.x = carry ? -2.75 : -1.5 + Math.sin(this.ph * 9) * 0.08; } else P.armL.rotation.x = P.armR.rotation.x = -0.75; }
    else if (this.work > 0) { this.work -= dt; const w = Math.sin(this.ph * 5); P.armL.rotation.x = -1.15 + w * 0.3; P.armR.rotation.x = carry ? -2.75 : -1.15 - w * 0.3; }
    else { P.armL.rotation.x = this.phone ? -1.4 + s * 0.08 * m : -s * 0.65 * m; P.armR.rotation.x = carry ? -2.75 : s * 0.65 * m; }
    P.armR.rotation.z = carry ? -0.6 : 0.1; P.armL.rotation.z = md === 'phone' || (this.phone && this.work <= 0) ? 0.3 : -0.1; if (md === 'phone' && !carry) P.armR.rotation.z = -0.35;
    if (this.trayG) { this.trayG.rotation.z = -P.inner.rotation.z; this.trayG.position.y = 1.39 + Math.sin(this.ph * 2) * 0.008 * m; }
  }
  remove() { scene.remove(this.P.root); this.P.root.traverse((o) => o.geometry && o.geometry.dispose()); agents.splice(agents.indexOf(this), 1); }
}

/* ---- The cats of the pet cafe ---- they stroll, sit and nap wherever they like, and never get in the way */
const cats = [];
function syncCats() {
  cats.splice(0).forEach((c) => { scene.remove(c.root); c.root.traverse((o) => o.isMesh && o.geometry.dispose()); }); if (S.deco !== 'pet') return;
  CATS.forEach((look, i) => { const c = makeCat(decoKit(S.level), look), [x, z] = [[-3.2, 3.2], [2.6, 2.4], [2.4, -0.6], [-0.6, 2.9]][i], q = nearestFree(cellAt(x, z)); c.pos = new V3(cellX(q), 0, cellZ(q)); c.ry = c.want = rand(TAU); c.ph = rand(6); c.t = rand(1, 5); c.kind = i % 2 ? 'sit' : 'nap'; c.k = 0; c.low = 0; scene.add(c.root); cats.push(c); });
}
function updateCats(dt) {
  for (const c of cats) {
    c.ph += dt; const near = zatil && mode !== 'prep' && Math.hypot(zatil.pos.x - c.pos.x, zatil.pos.z - c.pos.z) < 1.1; if ((c.love = (c.love || 0) - dt) <= 0 && near && c.kind !== 'nap') { c.love = 9; puff(c.pos.x, 0.8, c.pos.z, '#FF8DB8', 5); }
    if (c.path) { let left = 0.85 * dt; while (left > 0 && c.path.length) { const p = c.path[0], dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz); if (d > 0.02) c.want = Math.atan2(dx, dz); if (d <= left) { c.pos.x = p.x; c.pos.z = p.z; left -= d; c.path.shift(); } else { c.pos.x += dx / d * left; c.pos.z += dz / d * left; left = 0; } } if (!c.path.length) { c.path = null; c.kind = Math.random() < 0.6 ? 'sit' : 'nap'; c.t = rand(4, 10); } }
    else if ((c.t -= dt) <= 0) { const q = nearestFree(cellAt(rand(X0 + 0.6, X1 - 0.6), rand(-2.4, Z1 - 0.6))), p = findPath(c.pos, [q], c); if (p.length) { c.path = p; c.kind = 'walk'; } else c.t = 2; }
    let d = c.want - c.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); c.ry += d * Math.min(1, dt * 8);
    const w = c.path ? 1 : 0, k = Math.min(1, dt * 7); c.k = lerp(c.k, c.kind === 'sit' ? 1 : 0, k); c.low = lerp(c.low, c.kind === 'nap' ? 1 : 0, k); const s = Math.sin(c.ph * 11) * 0.55 * w;
    c.root.position.set(c.pos.x, 0, c.pos.z); c.root.rotation.y = c.ry; c.l1.rotation.x = s; c.l2.rotation.x = -s; c.l1.scale.y = c.l2.scale.y = 1 - c.low * 0.75; c.l1.position.y = c.l2.position.y = 0.18 - c.low * 0.1;
    c.body.rotation.x = -0.5 * c.k; c.body.position.y = 0.26 - 0.04 * c.k - 0.12 * c.low + Math.sin(c.ph * 2) * 0.004; c.head.position.set(0, 0.4 + 0.05 * c.k - 0.17 * c.low + Math.abs(s) * 0.02, 0.25 - 0.06 * c.k); c.head.rotation.x = c.low * 0.35; c.head.rotation.y = (1 - w) * Math.sin(c.ph * 0.5) * 0.4 * (1 - c.low);
    c.tail.position.set(0, 0.3 - 0.13 * c.k - 0.14 * c.low, -0.21); c.tail.rotation.z = Math.sin(c.ph * (w ? 4 : 1.6)) * 0.35; c.tail.rotation.x = -1.0 * Math.max(c.low, c.k * 0.7);
  }
}

/* ============================== 6. SIMULATION ============================== */
const live = () => mode === 'open' || mode === 'closing';
const DAY_LEN = 180, SLOTS = 10, RING_Y = 0.03;
const slotX = (i) => -4.72 + i * 0.53, SLOT_Z = -3.78, COUNTER_Y = 1.015;
let mode = 'enter'; // enter | prep | open | closing | summary
let paused = false, simT = 0, D = null; // D holds everything about the current business day
let prep = null, snap = null; // the order on the prep board; the save as it stood this morning
let kitchen = [], slots = new Array(SLOTS).fill(null), parties = [];
let zatil, staff = {}, tasks = [], task = null, zWait = 0;
const keys = new Set();

const unitCost = (it) => it.ingredientCost * (has('beans') ? 0.85 : 1);
const MAC_OF = {}; MACHINES.forEach((m) => m.items.forEach((id) => (MAC_OF[id] = MAC_OF[id] || []).push(m)));
const mfx = (id, kind) => (MAC_OF[id] || []).reduce((a, m) => a + (m.fx === kind && S.machines[m.id] ? m.v[S.machines[m.id] - 1] : 0), 0) + cardBonus(kind); // strength of owned machines on one dish, plus unlocked pictures
const level = () => LEVELS[S.level], venue = () => VENUES.find((v) => v.id === S.venue) || VENUES[0];
const priceOf = (it) => round2(it.sellPrice * TIERS[it.tier - 1].price * (has('display') ? 1.2 : 1) * (1 + mfx(it.id, 'price')) * venue().price);
const traffic = () => level().guests * venue().guests * (1 + MACHINES.reduce((a, m) => a + (m.fx === 'traffic' && S.machines[m.id] && m.items.some((id) => S.pantry[id] > 0) ? m.v[S.machines[m.id] - 1] : 0), 0));
const goalFor = (day) => Math.min(4000, 100 + (day - 1) * 90); // net profit that earns a bonus star
const stockTotal = () => Object.values(S.pantry).reduce((a, b) => a + b, 0);
const arrivalGap = (kinds) => Math.max(2.4, Math.max(4.2, 14 - (S.day - 1) * 0.65) * (1.12 - 0.3 * Math.min(1, kinds / 30)) / traffic());
const expectedGuests = () => { const k = Object.values(S.pantry).filter(Boolean).length; return k ? Math.min(TABLES.length * 8, Math.round(DAY_LEN / arrivalGap(k) * 1.5)) : 0; };
const appetite = () => Math.min(0.6, 0.12 + S.day * 0.045);

function openCafe() {
  if (!stockTotal()) return; view.user = 1; view.pu = view.pv = 0;
  mode = 'open'; paused = false; tasks = []; task = null; kitchen = []; slots.fill(null); parties = [];
  D = { tickets: 0, perfect: 0, t: DAY_LEN, next: 0.8, live: { ...S.pantry }, stocked: { ...S.pantry }, sold: {}, rev: 0, tips: 0, cogs: 0, served: 0, walk: 0, bused: 0, cats: {}, byItem: {}, awards: [], stars: 0, free: {}, combo: 0, bestCombo: 0, goal: goalFor(S.day), slowT: 0, slowTry: 4, vip: has('vip') && Math.random() < 0.15 ? rand(DAY_LEN * 0.35, DAY_LEN * 0.8) : 0 };
  S.lastStock = { ...S.pantry }; snap = JSON.stringify(S); prep = null;
  setBody(); showSheet(false); refreshCase(); sfx('open'); award('first');
  zatil.stop(); zatil.go([cellAt(-0.75, -1.75)]);
}
function pickItem(avoidCat) {
  let pool = MENU.filter((m) => D.live[m.id] > 0); if (!pool.length) return null;
  const other = pool.filter((m) => m.category !== avoidCat); if (other.length && Math.random() < 0.8) pool = other;
  // guests are curious: dishes nobody ordered yet today are a little more tempting
  const w = pool.map((m) => (D.sold[m.id] ? 1 : 1.9) * (1 + Math.min(4, D.live[m.id]) * 0.12) * (1 + mfx(m.id, 'popular'))); let r = rand(w.reduce((a, b) => a + b, 0)); for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; } return pool[pool.length - 1];
}
function spawnParty(vip) {
  const free = TABLES.filter((t) => !t.party && !t.dirty); if (!free.length) return false;
  const left = Object.values(D.live).reduce((a, b) => a + b, 0); if (!left) return false;
  const t = pick(free), n = !vip && left > 1 && Math.random() < 0.52 ? 2 : 1, p = { table: t, guests: [], orders: [], state: 'arriving', max: 62 - Math.min(14, S.day) + level().wait, t: 0, seatedN: 0 };
  p.patience = p.max; t.party = p; parties.push(p); sfx('bell'); if (vip) { p.vip = true; D.vips = (D.vips || 0) + 1; toastSmall('A food critic has arrived. Serve them quickly!'); }
  for (let i = 0; i < n; i++) {
    const g = new Agent(vip ? makePerson(LOOKS.critic) : randomGuest(), X0 - 1.35 - i * 0.55, DOOR_Z + (i ? 0.25 : -0.15), 2.15); p.guests.push(g); const seat = t.seats[n === 1 ? (Math.random() < 0.6 ? 1 : 0) : i]; g.seat = seat;
    g.walkTo(X0 + 0.45, DOOR_Z + (i ? 0.25 : -0.15), () => g.go(seat.spots, () => g.walkTo(seat.x, seat.z, () => { g.seated = true; g.want = seat.ry; p.seatedN++; if (p.seatedN === n) { p.state = 'thinking'; p.t = rand(0.8, 1.6); } })));
  }
  return true;
}
function addOrder(p, it, gi, k) { D.live[it.id]--; const o = { item: it.id, gi, k, party: p, state: 'todo', need: it.ingredients, got: [], miss: 0, no: ++D.tickets, t: 0, slot: -1, price: priceOf(it), mesh: null, by: null }; p.orders.push(o); kitchen.push(o); return o; }
/* Haikal's recommendation: one dish becomes a higher-tier one, or the table orders one more. */
function upsell(p) {
  const better = (o) => MENU.filter((m) => D.live[m.id] > 0 && m.tier > BY_ID[o.item].tier), up = p.orders.filter((o) => better(o).length), a = staff.haikal; let text;
  if (up.length && Math.random() < 0.5) { const o = pick(up), it = pick(better(o)); D.live[o.item]++; D.live[it.id]--; Object.assign(o, { item: it.id, need: it.ingredients, price: priceOf(it) }); text = `Upgraded to Tier ${it.tier}`; }
  else { const gi = p.guests.findIndex((g, i) => p.orders.filter((o) => o.gi === i).length < 3), it = pickItem(null); if (!it || gi < 0) return; addOrder(p, it, gi, p.orders.filter((o) => o.gi === gi).length); text = 'Extra dish sold'; }
  say(a, 'You should try this!', 2, 'nice'); floatText(p.table.x, 2.2, p.table.z, text, 'good');
}
function placeOrders(p) {
  if (p.vip) for (let k = 0, n = Math.random() < 0.5 ? 2 : 3; k < n; k++) { const it = MENU.filter((m) => D.live[m.id] > 0).sort((a, b) => priceOf(b) - priceOf(a))[0]; if (it) addOrder(p, it, 0, k); } // the critic wants the dearest dishes on the menu
  else p.guests.forEach((g, gi) => {
    let last = null; const n = 1 + (Math.random() < appetite() ? 1 : 0);
    for (let k = 0; k < n; k++) { const it = pickItem(last); if (!it) break; last = it.category; addOrder(p, it, gi, k); }
  });
  if (p.orders.length && perk('haikal', 2) && Math.random() < 0.35) upsell(p);
  refreshCase();
  if (!p.orders.length) { leave(p); return; } // arrived just as the last item sold; no harm done
  const extra = Math.max(...p.orders.map((o) => mfx(o.item, 'wait'))); p.max += extra; p.patience += extra;
  p.state = 'waiting'; sfx('pop');
}
const byMachine = (id) => (MAC_OF[id] || []).some((m) => S.machines[m.id]);
const cookTime = (id) => BY_ID[id].prepTime * 0.8 * (has('batch') ? 0.75 : 1) * (1 - mfx(id, 'cook')) * (staff.aidid && staff.aidid.masterT > 0 && (BY_ID[id].category === 'Beverages' || byMachine(id)) ? 0.5 : 1);

/* ---- Service combo ---- grows with every table fully served, lost on a walk-out or a wrong ingredient */
const comboTip = () => Math.min(0.3, D.combo * 0.02);
function breakCombo(x, z) {
  if (!D.combo) return; const a = staff.anggun;
  if (perk('anggun', 2) && Math.random() < 0.5) { say(a, 'I got you!', 1.8, 'nice'); floatText(x, 2.5, z, 'Combo saved', 'good'); return; }
  if (D.combo > 1) floatText(x, 2.5, z, 'Combo lost', 'bad'); D.combo = 0;
}

/* ---- Preparing an order from its ingredients ---- */
const byUrgency = (a, b) => a.party.patience - b.party.patience || a.no - b.no;
const todo = () => kitchen.filter((o) => o.state === 'todo' && !o.chef && !o.done).sort(byUrgency);
function startPrep(o) {
  if (!live() || paused || !o || o.state !== 'todo' || o.chef) return;
  if (prep && prep !== o) closePrep(); audio();
  if (!o.done && !o.choices) { // the right ingredients hide among others from the same station
    const pool = [...new Set(MENU.filter((m) => m.category === BY_ID[o.item].category).flatMap((m) => m.ingredients))].filter((g) => !o.need.includes(g)), n = (o.need.length === 2 ? 6 : 8) - o.need.length;
    const mix = [...o.need]; for (let i = 0; i < n; i++) mix.push(pool.splice(Math.floor(rand(pool.length)), 1)[0]); for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(rand(i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; } o.choices = mix;
  }
  if (!o.done) prep = o; queueTarget({ kind: 'prep', o }); renderPrep();
}
function closePrep() { // progress on the order is kept, so it can be picked up again
  if (!prep) return; const o = prep; prep = null; if (!o.done) { tasks = tasks.filter((k) => k.o !== o); if (task && task.o === o) { task = null; zatil.stop(); } } renderPrep();
}
function addIngredient(g) {
  const o = prep; if (!o || paused || o.got.includes(g)) return;
  if (o.need.includes(g)) { o.got.push(g); sfx('add'); if (o.got.length === o.need.length) { o.done = true; o.perfect = !o.miss; if (o.perfect) D.perfect++; prep = null; sfx('serve'); floatText(zatil.pos.x, 2.1, zatil.pos.z, o.perfect ? 'Perfect!' : 'Ready to cook', 'good'); } renderPrep(); }
  else { o.miss++; o.party.patience -= 3; sfx('sad'); breakCombo(zatil.pos.x, zatil.pos.z); const b = document.querySelector(`[data-act="ing:${g}"]`); if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } }
}
function dropPrep(o) { if (prep === o) { prep = null; renderPrep(); toastSmall('That guest has left'); } } // called when an order disappears
function updateKitchen(dt) {
  const limit = level().ovens; let busy = 0;
  for (const o of kitchen) {
    if (o.state === 'queued' && busy < limit) { const s = slots.indexOf(null); if (s < 0) continue; slots[s] = o; o.slot = s; o.state = 'plating'; o.t = 0; o.mesh = makeDish(o.item); o.mesh.position.set(slotX(s), COUNTER_Y, SLOT_Z); o.mesh.scale.setScalar(0.01); scene.add(o.mesh); }
    if (o.state === 'plating') { busy++; o.t += dt / cookTime(o.item); const sx = STATIONS[BY_ID[o.item].category].x; if (Math.random() < dt * 3) puff(sx, 1.7, -4.95, '#FFFFFF', 1, 1, 0.8); o.mesh.scale.setScalar(0.92 * Math.min(1, 0.15 + o.t)); if (o.t >= 1) { o.state = 'ready'; puff(slotX(o.slot), 1.25, SLOT_Z, '#FFE9A8', 5, 0.7); sfx('ready'); } }
  }
}
const freeSlot = (o) => { if (o.slot >= 0) slots[o.slot] = null; o.slot = -1; if (o.mesh) { scene.remove(o.mesh); o.mesh = null; } };

/* Picks up ready dishes, most impatient table first. Returns how many were taken. */
function takeReady(a) {
  let n = 0;
  for (let i = a.tray.length - 1; i >= 0; i--) { const d = a.tray[i]; if (!d.dirty && !d.order) { D.live[d.item]++; a.tray.splice(i, 1); n++; } } // orphaned dish goes back into stock
  const ready = kitchen.filter((o) => o.state === 'ready').sort((x, y) => x.party.patience - y.party.patience);
  while (ready.length && a.tray.length < a.cap) { let i = a.tray.length ? ready.findIndex((o) => a.tray.some((d) => d.order && d.order.party === o.party)) : 0; if (i < 0) i = 0; const o = ready.splice(i, 1)[0]; freeSlot(o); o.state = 'carried'; a.tray.push({ item: o.item, order: o }); kitchen.splice(kitchen.indexOf(o), 1); n++; }
  if (n) { a.refreshTray(); refreshCase(); } return n;
}
/* Dishes are matched by item, so any matching plate satisfies a guest. If a plate was
 * meant for somebody else, the two orders simply trade places. */
function deliver(a, p) {
  let n = 0;
  for (let i = a.tray.length - 1; i >= 0; i--) {
    const d = a.tray[i]; if (d.dirty) continue; const o = (d.order && d.order.party === p) ? d.order : p.orders.find((q) => q.state !== 'served' && q.item === d.item); if (!o) continue;
    if (d.order !== o) {
      const other = d.order;
      if (o.state === 'carried') { const h = agents.flatMap((g) => g.tray).find((e) => e.order === o); if (h) h.order = other || null; }
      else if (other) { Object.assign(other, { got: o.got, miss: o.miss, done: o.done, perfect: o.perfect, choices: o.choices, chef: o.chef, state: o.state, slot: o.slot, mesh: o.mesh, t: o.t }); if (o.slot >= 0) slots[o.slot] = other; if (prep === o) prep = other; [task, ...tasks].forEach((k) => { if (k && k.o === o) k.o = other; }); if (staff.anis && staff.anis.job === o) staff.anis.job = other; renderPrep(); kitchen[kitchen.indexOf(o)] = other; o.slot = -1; o.mesh = null; }
      else { freeSlot(o); kitchen.splice(kitchen.indexOf(o), 1); D.live[o.item]++; dropPrep(o); }
    }
    a.tray.splice(i, 1); o.state = 'served'; o.by = a === zatil ? 'zatil' : 'staff'; o.mood = clamp(p.patience / p.max, 0, 1); n++;
    const it = BY_ID[o.item], side = p.guests[o.gi].seat.x < p.table.x ? -1 : 1; o.mesh = makeDish(o.item); o.mesh.scale.setScalar(0.8); o.mesh.position.set(p.table.x + side * 0.25, 0.74, p.table.z + [-0.2, 0.24, 0.02][o.k]); if (o.k === 2) o.mesh.position.x = p.table.x + side * 0.05; scene.add(o.mesh);
    D.sold[o.item] = (D.sold[o.item] || 0) + 1; if (Math.random() < mfx(o.item, 'save')) { D.live[o.item]++; D.free[o.item] = (D.free[o.item] || 0) + 1; floatText(p.table.x, 2, p.table.z, 'No ingredients used', 'good'); } else D.cogs += avgCost(o.item); D.cats[it.category] = 1; D[it.category] = (D[it.category] || 0) + 1; S.served[o.item] = 1; p.guests[o.gi].eating = true;
  }
  if (n) {
    p.patience = Math.min(p.max, p.patience + 6 * n); a.refreshTray(); puff(p.table.x, 1.2, p.table.z, '#FF8DB8', 7); sfx('serve');
    if (p.orders.every((o) => o.state === 'served')) { p.state = 'eating'; p.t = rand(6, 8.5); D.combo++; D.bestCombo = Math.max(D.bestCombo, D.combo); }
    if (Object.keys(D.cats).length === 3) award('palette'); const k = Object.keys(S.served).length; if (k >= 30) award('half'); if (k >= 60) award('sixty');
  }
  return n;
}
function pay(p) {
  let rev = 0, tip = 0; for (const o of p.orders) if (o.state === 'served') { rev += o.price; if (p.state === 'eating') tip += o.price * 0.32 * o.mood * (o.by === 'zatil' && has('latte') ? 1.25 : 1) * (o.perfect ? 1.15 : 1) * (1 + mfx(o.item, 'tips')); D.byItem[o.item] = (D.byItem[o.item] || 0) + o.price; }
  if (tip) {
    tip *= venue().tips * (1 + comboTip());
    if (perk('anggun', 1) && Math.random() < 0.35) { tip *= 1.3; say(staff.anggun, 'Thank you!', 1.8, 'nice'); }
    if (perk('daniel', 2) && Math.random() < 0.35) { tip *= 1.3; say(staff.daniel, 'Come again!', 1.8, 'nice'); }
  }
  rev = round2(rev); tip = round2(tip); D.rev += rev; D.tips += tip; S.cash = round2(S.cash + rev + tip); return [rev, tip];
}
function leave(p, angry) {
  const t = p.table, hadFood = p.orders.some((o) => o.state === 'served');
  if (angry) {
    if (staff.anis) say(staff.anis, GRAWLIX, 2, 'mad'); D.walk += p.guests.length; sfx('sad'); breakCombo(t.x, t.z); floatText(t.x, 1.9, t.z, 'Walked out', 'bad'); puff(t.x, 1.4, t.z, '#8A7A86', 6);
    for (const o of p.orders) { if (o.state === 'served') continue; if (o.state === 'carried') { for (const a of agents) for (const d of a.tray) if (d.order === o) d.order = null; } else { freeSlot(o); D.live[o.item]++; const i = kitchen.indexOf(o); if (i >= 0) kitchen.splice(i, 1); dropPrep(o); } }
    refreshCase();
  }
  if (hadFood) { const cats = []; p.orders.forEach((o) => { if (o.state === 'served') { const m = makeDirty(BY_ID[o.item].category); m.position.copy(o.mesh.position); m.scale.setScalar(0.8); scene.remove(o.mesh); scene.add(m); cats.push({ cat: BY_ID[o.item].category, m }); } }); t.dirty = cats; }
  t.party = null; parties.splice(parties.indexOf(p), 1);
  p.guests.forEach((g, i) => { g.seated = false; g.eating = false; g.P.legL.rotation.x = g.P.legR.rotation.x = 0; const s = g.seat.spots[0]; const out = () => g.go([cellAt(X0 + 0.45, DOOR_Z + (i ? 0.3 : -0.1))], () => g.walkTo(X0 - 1.5, DOOR_Z, () => { g.gone = true; })); s === undefined ? out() : g.walkTo(cellX(s), cellZ(s), out); });
}
function updateParties(dt) {
  const aura = has('aura'), slow = D.slowT > 0; D.slowT -= dt;
  if (has('patience') && !slow && parties.some((p) => p.state === 'waiting') && (D.slowTry -= dt) <= 0) { D.slowTry = 4; if (Math.random() < 0.15) { D.slowT = 3; D.slows = (D.slows || 0) + 1; floatText(zatil.pos.x, 2.3, zatil.pos.z, 'Everyone is patient', 'good'); parties.forEach((p) => p.state === 'waiting' && puff(p.table.x, 1.4, p.table.z, '#9FD3F2', 4)); } }
  for (const p of [...parties]) {
    if (p.state === 'thinking' && (p.t -= dt) <= 0) placeOrders(p);
    else if (p.state === 'waiting') { const near = aura && Math.hypot(zatil.pos.x - p.table.x, zatil.pos.z - p.table.z) < 3.6; p.aura = near; p.charmT = (p.charmT || 0) - dt; if (p.hold > 0) p.hold -= dt; else p.patience -= dt * (near ? 0.7 : 1) * (p.vip ? 1.3 : 1) * (D.slowT > 0 ? 0.35 : 1); if (p.patience <= 0) { if (has('crowd') && TABLES.every((t) => t.party || t.dirty) && Math.random() < 0.3) { p.patience = p.max * 0.4; D.stayed = (D.stayed || 0) + 1; floatText(p.table.x, 2.2, p.table.z, 'Decided to stay', 'good'); puff(p.table.x, 1.4, p.table.z, '#B7ABDD', 6); } else { pay(p); leave(p, true); } } }
    else if (p.state === 'eating' && (p.t -= dt) <= 0) { const [r, tip] = pay(p); D.served += p.guests.length; floatText(p.table.x, 1.7, p.table.z, `+${money(r + tip)}`, 'good'); sfx('cash'); puff(p.table.x, 1.2, p.table.z, '#FFD65C', 8); leave(p); if (D.served >= 35 && STAFF_IDS.every(has)) award('dream'); }
  }
}
/* `who` clears a table or empties a tray */
function busTable(a, t, sweep) { if (!t.dirty || (a.tray.length >= a.cap && !sweep)) return false; t.dirty.forEach((d) => scene.remove(d.m)); a.tray.push({ dirty: true, cat: t.dirty[0].cat }); t.dirty = null; t.claimed = null; a.refreshTray(); puff(t.x, 0.95, t.z, '#CFF1FF', 7); sfx('clink'); return true; }
function dropDirty(a) { const n = a.tray.filter((d) => d.dirty).length; if (!n) return 0; a.tray = a.tray.filter((d) => !d.dirty); a.refreshTray(); D && (D.bused += n); S.bused += n; puff(4.95, 1.15, -4.9, '#FFFFFF', 9); sfx('splash'); if (S.bused >= 15) award('spotless'); return n; }

/* ---- Zatil (player) ---- */
const targetPos = (k) => (k.kind === 'prep' ? [STATIONS[BY_ID[k.o.item].category].x, -2.75] : k.kind === 'counter' ? [-1.7, -2.75] : k.kind === 'sink' ? [4.3, -3.95] : k.kind === 'table' ? [k.t.x, k.t.z] : k.kind === 'aidid' && staff.aidid ? [staff.aidid.pos.x, staff.aidid.pos.z] : [k.x || 0, k.z || 0]);
const sameTarget = (a, b) => a && b && a.kind === b.kind && a.t === b.t && a.o === b.o && a.kind !== 'floor';
function queueTarget(k) {
  if (mode !== 'open' && mode !== 'closing') return; if (paused) return;
  if (prep && k.kind !== 'prep') closePrep(); // walking off puts the order aside
  if (k.kind === 'floor') { tasks = []; task = null; zatil.stop(); zWait = 0; if (blocked[cellAt(k.x, k.z)]) { const c = nearestFree(cellAt(k.x, k.z)); k.x = cellX(c); k.z = cellZ(c); } }
  if (k.o && [task, ...tasks].some((q) => q && q.o === k.o)) return;
  const last = tasks[tasks.length - 1] || task; if (sameTarget(last, k)) { sfx('tap'); return; } if (tasks.length >= 6) return;
  if (task && task.kind === 'floor') { task = null; zatil.stop(); } tasks.push(k); sfx('tap');
}
/* A tap picks the most useful action, so guests, counter and tickets all lead somewhere sensible. */
function tapTable(t) {
  const p = t.party; if (p && p.state === 'waiting' && !t.dirty) {
    const match = zatil.tray.some((d) => !d.dirty && p.orders.some((o) => o.state !== 'served' && o.item === d.item)); if (!match) { const o = p.orders.find((q) => q.state === 'todo' && !q.chef); if (o) return startPrep(o); if (p.orders.some((q) => q.state === 'ready')) return queueTarget({ kind: 'counter' }); }
  } queueTarget({ kind: 'table', t });
}
function tapCounter() { const idle = !kitchen.some((o) => o.state === 'ready') && !zatil.tray.some((d) => !d.dirty && !d.order), o = todo()[0]; if (idle && o && !prep) startPrep(o); else if (!(idle && prep)) queueTarget({ kind: 'counter' }); }
function doTarget(k) { // returns true when finished
  if (k.kind === 'prep') { const o = k.o; if (o.state !== 'todo' || !kitchen.includes(o)) return true; if (!o.done) { if (prep !== o) return true; zatil.work = Math.max(zatil.work, 0.12); return false; } o.state = 'queued'; zatil.work = 0.35; puff(targetPos(k)[0], 1.3, -3.6, '#FFD65C', 6); return true; }
  if (k.kind === 'aidid') return true; // being close is enough, see loiter()
  if (k.kind === 'counter') { const n = takeReady(zatil); if (n) { zatil.work = 0.3; sfx('clink'); return true; } if (zatil.tray.length >= zatil.cap) { floatText(zatil.pos.x, 2.1, zatil.pos.z, 'Tray full', 'note'); return true; } if (kitchen.length && zWait < 3.5) return false; floatText(zatil.pos.x, 2.1, zatil.pos.z, 'No orders yet', 'note'); return true; }
  if (k.kind === 'sink') { if (dropDirty(zatil)) zatil.work = 0.45; else floatText(zatil.pos.x, 2.1, zatil.pos.z, 'No dirty plates', 'note'); return true; }
  if (k.kind === 'table') { const p = k.t.party; let ok = p && p.state === 'waiting' && deliver(zatil, p); if (!ok && k.t.dirty) { ok = busTable(zatil, k.t); if (!ok) floatText(zatil.pos.x, 2.1, zatil.pos.z, 'Tray full', 'note'); } if (ok) zatil.work = 0.3; else if (p && p.state === 'waiting' && zatil.tray.length) floatText(zatil.pos.x, 2.1, zatil.pos.z, 'Different table', 'note'); }
  return true;
}
function updateZatil(dt) {
  zatil.speed = 3.1 * (has('sneakers') ? 1.2 : 1); zatil.cap = has('tray3') ? 3 : 2;
  let mx = 0, mz = 0; const k = (...c) => c.some((q) => keys.has(q));
  if (mode === 'open' || mode === 'closing') { if (k('KeyW', 'ArrowUp')) { mx--; mz--; } if (k('KeyS', 'ArrowDown')) { mx++; mz++; } if (k('KeyA', 'ArrowLeft')) { mx--; mz++; } if (k('KeyD', 'ArrowRight')) { mx++; mz--; } }
  zatil.manual = false;
  if (mx || mz) {
    closePrep(); tasks = []; task = null; zatil.stop(); const l = Math.hypot(mx, mz), d = zatil.speed * dt; mx = mx / l * d; mz = mz / l * d; zatil.want = Math.atan2(mx, mz); zatil.manual = true;
    if (isFree(zatil.pos.x + mx, zatil.pos.z)) zatil.pos.x += mx; if (isFree(zatil.pos.x, zatil.pos.z + mz)) zatil.pos.z += mz;
    if (!isFree(zatil.pos.x, zatil.pos.z)) { const c = nearestFree(cellAt(zatil.pos.x, zatil.pos.z)); zatil.pos.set(cellX(c), 0, cellZ(c)); }
  } else if (zatil.work <= 0 && !zatil.path) {
    if (task && task.there) { const [x, z] = targetPos(task); if (task.kind !== 'floor') zatil.face(task.kind === 'counter' || task.kind === 'prep' ? zatil.pos.x : x, task.kind === 'counter' || task.kind === 'prep' ? -4 : task.kind === 'sink' ? -5 : z); zWait += dt; if (doTarget(task)) task = null; }
    else if (!task && tasks.length) { const q = task = tasks.shift(); zWait = 0; const goals = q.kind === 'prep' ? [nearestFree(cellAt(...targetPos(q)))] : q.kind === 'counter' ? COUNTER.spots : q.kind === 'sink' ? SINK.spots : q.kind === 'table' ? q.t.spots : q.kind === 'aidid' ? [nearestFree(cellAt(...targetPos(q)))] : [cellAt(q.x, q.z)]; zatil.go(goals, () => { q.there = true; }); }
  }
}
function keyInteract() { const list = [{ kind: 'counter' }, { kind: 'sink' }, ...TABLES.map((t) => ({ kind: 'table', t }))]; let best = null, bd = 2.1; for (const k of list) { let [x, z] = targetPos(k); if (k.kind === 'counter') x = clamp(zatil.pos.x, COUNTER.x0, COUNTER.x1); const d = Math.hypot(x - zatil.pos.x, z - zatil.pos.z); if (d < bd) { bd = d; best = k; } } if (!best) return; if (best.kind === 'counter' && !kitchen.some((o) => o.state === 'ready') && todo().length) return startPrep(todo()[0]); if (best.kind === 'table' && best.t.party && !best.t.dirty && !zatil.tray.length) return tapTable(best.t); zWait = 9; doTarget(best); }

/* ---- Hired staff ----
 * Daniel clears tables, Haikal serves, Anis prepares orders, Anggun and Aidid both serve and clear.
 * Everyone starts without perks; those are bought with stars (see PERKS in upgrades.js). */
const STAFF = {
  daniel: { name: 'Daniel', icon: 60, home: [2.4, -3.3] },
  haikal: { name: 'Haikal', icon: 61, home: [1.9, -2.3] },
  anis: { name: 'Anis', icon: 62, home: [-1.75, -4.75] },
  anggun: { name: 'Anggun', icon: 117, home: [-5.2, -2.7] },
  aidid: { name: 'Aidid', icon: 118, home: [1.9, -0.9] },
};
const STAFF_IDS = Object.keys(STAFF), FAST = 1.5, GRAWLIX = '@!#?@!', CORNERS = [[5.6, -3.7, 6, -4.5], [4.9, 4.9, 6, 5.5], [-5, 4.4, -6, 5.5]];
function syncStaff() { for (const id of STAFF_IDS) if (has(id) && !staff[id]) { const [x, z] = STAFF[id].home, a = new Agent(makePerson(LOOKS[id]), x, z, 2.3); a.id = id; a.name = STAFF[id].name; a.cap = 2; a.boost = 1; a.fastT = a.rollT = a.masterT = a.tryT = a.sweepT = 0; a.cool = rand(9, 16); a.play = rand(14, 26); a.phone = !!LOOKS[id].phone; a.want = id === 'anis' ? 0 : 0.6; if (id !== 'anis') a.addTray(); staff[id] = a; } else if (!has(id) && staff[id]) { staff[id].remove(); delete staff[id]; } }
const home = (a) => { const [x, z] = STAFF[a.id].home; a.goal = ''; if (!a.path && Math.hypot(a.pos.x - x, a.pos.z - z) > 0.6) a.go([nearestFree(cellAt(x, z))], () => { a.want = 0.6; }); };
const say = (a, text, t = 2, cls = '') => { a.say = { text, t, cls }; };
const perk = (id, n) => !!staff[id] && has(id + n);
const roll = (a) => { const n = PERKS[a.id].fast; if (!n || a.rollT > 0 || !perk(a.id, n)) return; a.rollT = PERK_EVERY; if (Math.random() < 0.5) { a.fastT = PERK_TIME; a.boost = FAST; } }; // tried when a task starts, at most every PERK_EVERY seconds
const sweepSize = (a) => (a.id === 'daniel' && perk('daniel', 3) ? [0.35, 3] : a.id === 'aidid' && perk('aidid', 3) ? [0.5, 4] : [0, 1]);
const calmDown = (a) => { a.lazy = PERK_EVERY; a.mood = null; a.say = null; a.goal = ''; };

/* Moods. Only one person takes a break at a time, so the whole team never stops at once. */
function updateMood(a, dt) { // returns true while the person is not working
  if (a.say && (a.say.t -= dt) <= 0) a.say = null;
  if (a.id === 'aidid' && loiter(a, dt)) return true;
  if (a.mood) { if (!a.mood.walk && (a.mood.t -= dt) <= 0) a.mood = null; return !!a.mood; }
  if (!live()) return false; a.cool -= dt; a.play -= dt;
  const waiting = parties.filter((p) => p.state === 'waiting').length, orders = kitchen.filter((o) => o.state === 'todo').length, resting = STAFF_IDS.some((id) => staff[id] && staff[id].mood && staff[id].mood.kind !== 'loiter');
  if (a.id === 'anis') { // swears at a long queue but keeps cooking; now and then checks her phone
    if (a.cool <= 0 && orders >= 5) { a.cool = rand(12, 18); say(a, GRAWLIX, 2, 'mad'); }
    if (a.play <= 0 && !resting && !a.path) { a.play = rand(20, 34); a.want = 0.5; a.mood = { kind: 'phone', t: 2 }; if (!a.say) say(a, 'Hehe…', 2); return true; }
    return false;
  }
  if (a.cool > 0 || resting || a.path || a.work > 0 || a.tray.length) return false;
  if (a.id === 'haikal' && waiting >= 4) {
    const c = [...CORNERS].sort((p, q) => Math.hypot(p[0] - a.pos.x, p[1] - a.pos.z) - Math.hypot(q[0] - a.pos.x, q[1] - a.pos.z))[0], m = { kind: 'sulk', t: 2, walk: true };
    a.cool = rand(26, 38); a.goal = ''; a.mood = m; say(a, 'Hmph…', 9); a.go([nearestFree(cellAt(c[0], c[1]))], () => { m.walk = false; a.face(c[2], c[3]); say(a, 'Hmph…', 2); }); return true;
  }
  if (a.id === 'daniel' && parties.length >= 5) { a.cool = rand(22, 32); a.want = 0.6; a.mood = { kind: 'phone', t: 3 }; say(a, 'One more game…', 3); return true; }
  if (a.id === 'anggun' && (waiting >= 4 || orders >= 6)) { a.cool = rand(24, 34); a.want = 1.75; a.mood = { kind: 'sit', t: 2 }; say(a, "I'm tired…", 2); return true; }
  return false;
}
/* Aidid's bad habit: tried every 20 seconds, 1 in 5 times he wanders off and does nothing until Zatil comes near. */
const LOITER = 0.2, WAKE = 1.7, loitering = () => !!(staff.aidid && staff.aidid.mood && staff.aidid.mood.kind === 'loiter');
function loiter(a, dt) {
  const m = a.mood; if (!m) { if (live()) a.lazy = (a.lazy ?? PERK_EVERY) - dt; if (!(a.lazy <= 0) || !live() || a.path || a.work > 0 || a.tray.length) return false; a.lazy = PERK_EVERY; if (Math.random() >= LOITER) return false; a.goal = ''; a.mood = { kind: 'loiter', walk: true, t: 0.4 }; D.loiter = (D.loiter || 0) + 1; return true; }
  if (m.kind !== 'loiter') return false;
  if (Math.hypot(zatil.pos.x - a.pos.x, zatil.pos.z - a.pos.z) < WAKE && m.seen && (!a.path || zatil.path || zatil.manual)) { a.stop(); a.mood = null; a.lazy = PERK_EVERY; a.face(zatil.pos.x, zatil.pos.z); say(a, 'Okay, okay, back to work!', 2, 'nice'); puff(a.pos.x, 1.6, a.pos.z, '#8FD6A8', 7); sfx('pop'); return false; }
  if (!a.say) say(a, `${ic('zzz')}Idle`, 1e9, 'idle'); if (a.path) return true; if ([task, ...tasks].some((k) => k && k.kind === 'aidid')) { a.want = Math.atan2(zatil.pos.x - a.pos.x, zatil.pos.z - a.pos.z); m.seen = true; return true; }
  if ((m.t -= dt) <= 0) { m.t = rand(2, 4.5); let c = -1; for (let i = 0; i < 12 && c < 0; i++) { const q = nearestFree(cellAt(rand(X0 + 0.8, X1 - 0.8), rand(-2.4, Z1 - 0.6))); if (Math.hypot(cellX(q) - zatil.pos.x, cellZ(q) - zatil.pos.z) > 3) c = q; } if (c >= 0) a.go([c], () => { m.seen = true; }); } return true; // `seen`: he gets to his first spot before anyone can call him back
}
/* Haikal's first perk: half the time it stops a table's countdown for 5 seconds. */
function charm(a, p) {
  if (p.state !== 'waiting' || !perk('haikal', 1)) return; p.charmT = 14;
  if (Math.random() < 0.5) { p.hold = 5; say(a, 'Almost ready!', 1.8, 'nice'); floatText(p.table.x, 2.3, p.table.z, 'Waiting paused 5s', 'good'); puff(p.table.x, 1.4, p.table.z, '#FF8DB8', 6); } else say(a, 'Um… sorry!', 1.5);
}
const anisTier = () => (has('anis3') ? 3 : has('anis2') ? 2 : 1);
function updateStaff(dt) {
  const f = has('sync') ? 1.35 : 1, open = live(), act = (a, t) => { a.work = t / (f * a.boost); }, idle = {};
  for (const id in staff) { const a = staff[id]; idle[id] = !updateMood(a, dt) && !a.path && a.work <= 0; a.speed = 1.75 * f * (a.mood ? 1 : a.boost); if (open) { a.fastT -= dt; a.rollT -= dt; a.masterT -= dt; a.tryT -= dt; } if (a.fastT <= 0) a.boost = 1;
    if (a.sweepT > 0) { a.sweepT -= dt; const t = open && a.sweepN > 0 && TABLES.find((q) => q.dirty); if (t) { a.sweepN--; busTable(a, t, true); D.swept = (D.swept || 0) + 1; } } } // table-sweep perk: other dirty tables, now or within 10 seconds, are cleared in the same go
  if (mode === 'open' && perk('anggun', 3) && staff.anggun.tryT <= 0) { staff.anggun.tryT = PERK_EVERY; if (Math.random() < 0.5 && todo().length < 6 + S.level * 3 && spawnParty()) say(staff.anggun, 'Come in, come in!', 2.2, 'nice'); }
  if (open && perk('aidid', 1) && staff.aidid.tryT <= 0 && !staff.aidid.mood && kitchen.some((o) => o.state === 'plating' && (BY_ID[o.item].category === 'Beverages' || byMachine(o.item)))) { staff.aidid.tryT = PERK_EVERY; if (Math.random() < 0.5) { staff.aidid.masterT = PERK_TIME; say(staff.aidid, 'Machines at full speed!', 2.2, 'nice'); } }
  const bus = (a) => { // clear a table, or take plates to the dish station
    const near = (t) => Math.hypot(t.x - a.pos.x, t.z - a.pos.z), t = open && a.tray.length < a.cap ? TABLES.filter((q) => q.dirty && (!q.claimed || q.claimed === a)).sort((p, q) => near(p) - near(q))[0] : null;
    if (t) { roll(a); t.claimed = a; a.go(t.spots, () => { a.face(t.x, t.z); act(a, 0.9); t.claimed = null; if (!busTable(a, t)) return;
      const [odds, max] = sweepSize(a); if (max > 1 && !(a.sweepT > 0) && Math.random() < odds) { a.sweepN = max - 1; a.sweepT = 10; say(a, `${max} tables at once!`, 2, 'nice'); } }); return true; }
    if (a.tray.length) { roll(a); a.go(SINK.spots, () => { a.face(4.3, -5); act(a, 1.1); dropDirty(a); }); return true; } return false;
  };
  const serve = (a) => { // carry ready dishes to their table
    const d = a.tray.find((q) => q.order), orphan = a.tray.length && !d, coming = STAFF_IDS.filter((id) => staff[id] && staff[id] !== a && staff[id].goal === 'counter').length * 2, ready = open && kitchen.filter((o) => o.state === 'ready').length > coming; a.goal = ''; if (d || orphan || ready) roll(a);
    if (d) { const t = d.order.party.table; a.go(t.spots, () => { a.face(t.x, t.z); act(a, 0.8); const p = t.party; if (p && p.state === 'waiting') { deliver(a, p); if (a.id === 'haikal' && !(p.charmT > 0)) charm(a, p); } }); return true; }
    if (orphan || ready) { a.goal = 'counter'; a.go(COUNTER.spots, () => { a.goal = ''; a.face(a.pos.x, -4); act(a, 0.8); takeReady(a); }); return true; } return false;
  };
  const { daniel, haikal, anis, anggun, aidid } = staff;
  if (idle.daniel && !bus(daniel)) home(daniel);
  if (idle.haikal && !serve(haikal)) {
    const p = open && perk('haikal', 1) && parties.filter((q) => q.state === 'waiting' && !(q.hold > 0) && !(q.charmT > 0) && q.patience < q.max * 0.65).sort((x, y) => x.patience - y.patience)[0];
    if (p) { p.charmT = 14; haikal.go(p.table.spots, () => { haikal.face(p.table.x, p.table.z); act(haikal, 0.8); charm(haikal, p); }); } else home(haikal);
  }
  for (const a of [anggun, aidid]) if (a && idle[a.id] && !(a.tray.some((d) => d.dirty) ? bus(a) : serve(a) || bus(a))) home(a);
  if (anis) {
    if (anis.job && (!kitchen.includes(anis.job) || anis.job.state !== 'todo')) anis.job = null;
    if (!anis.job && open && !anis.mood) { const o = todo().filter((q) => BY_ID[q.item].tier <= anisTier() && q !== prep && !q.got.length && ![task, ...tasks].some((k) => k && k.o === q))[0]; if (o) { roll(anis); o.chef = 'anis'; anis.job = o; anis.jobT = 2.4 + o.need.length * 1.5; } }
    if (anis.job && !anis.path && !anis.mood) { const x = STATIONS[BY_ID[anis.job.item].category].x; if (Math.abs(anis.pos.x - x) > 0.45) anis.go([nearestFree(cellAt(x, -4.75))], () => {}); else { anis.want = PI; if (anis.work <= 0) anis.work = 0.4; if ((anis.jobT -= dt * f * anis.boost * level().kitchen) <= 0) { const o = anis.job; o.got = [...o.need]; o.done = true; o.state = 'queued'; anis.job = null; } } }
  }
}

/* ---- Day end ---- */
function endDay() {
  mode = 'summary'; prep = null; renderPrep(); snap = null; for (const a of [zatil, ...Object.values(staff)]) { a.tray.forEach((d) => { if (!d.dirty) D.live[d.item]++; }); a.tray = []; a.refreshTray(); a.stop(); calmDown(a); a.boost = 1; a.fastT = a.rollT = a.masterT = a.tryT = a.sweepT = 0; } // anything still on a tray counts as unsold
  kitchen.forEach((o) => freeSlot(o)); kitchen = []; slots.fill(null); tasks = []; task = null; TABLES.forEach((t) => { if (t.dirty) t.dirty.forEach((d) => scene.remove(d.m)); t.dirty = null; t.claimed = null; });
  const spoiled = []; let unsold = 0;
  for (const id in D.stocked) { const left = D.live[id] || 0; unsold += left; const n = Math.ceil(left * BY_ID[id].spoilageRate * (1 - mfx(id, 'fresh')) - 1e-6); for (let i = 0; i < n; i++) spoiled.push(id); }
  if (has('seal')) { spoiled.sort((a, b) => avgCost(a) - avgCost(b)); spoiled.length = Math.floor(spoiled.length / 2); } // Freshness Seal rescues half, dearest first
  let spoil = 0; const use = {}; for (const id of spoiled) { spoil += avgCost(id); use[id] = (use[id] || 0) + 1; } for (const id in D.sold) use[id] = (use[id] || 0) + D.sold[id] - (D.free[id] || 0);
  for (const id in use) { const c = avgCost(id); S.pantry[id] = Math.max(0, (S.pantry[id] || 0) - use[id]); S.value[id] = S.pantry[id] ? c * S.pantry[id] : 0; if (!S.pantry[id]) { delete S.pantry[id]; delete S.value[id]; } }
  D.spoil = round2(spoil); D.spoilN = spoiled.length; D.unsold = unsold; D.kept = unsold - spoiled.length; D.net = round2(D.rev + D.tips - D.cogs - spoil); D.clean = !D.walk && D.served >= 8; D.hit = D.net >= D.goal; const won = 1 + D.clean + D.hit; D.stars += won; S.stars += won;
  const kinds = Object.keys(D.stocked).filter((k) => D.stocked[k] > 0);
  if (D.served >= 20 && !D.walk) award('rush'); if (kinds.filter((k) => !D.live[k]).length >= 5) award('soldout'); if (kinds.length >= 10 && !spoiled.length) award('zero'); if (kinds.length === 60 && D.net >= 1000) award('full');
  S.best = Math.max(S.best, D.net); LIFE.forEach((k) => { S.life[k] = round2((S.life[k] || 0) + (D[k] || 0)); }); S.life.hits = (S.life.hits || 0) + D.hit; S.life.streak = D.clean ? (S.life.streak || 0) + 1 : 0; S.life.bestStreak = Math.max(S.life.bestStreak || 0, S.life.streak); D.done = true; S.life.rev = round2(S.life.rev + D.rev + D.tips); S.day++; checkTrophies(); save(); refreshCase(); setBody(); if (has('slots') && D.clean && D.hit) D.spin = {}; showSummary(); renderSpin(); sfx('fanfare');
}

/* Leaving mid-service: the day is undone back to this morning, trophies and stars are kept. */
function abandonDay() {
  if (!live()) return; const keep = {}; KEEP.forEach((k) => { keep[k] = S[k]; }); S = { ...JSON.parse(snap), ...keep }; snap = null; prep = null; renderPrep();
  kitchen.forEach(freeSlot); parties.forEach((p) => p.orders.forEach((o) => o.mesh && scene.remove(o.mesh))); TABLES.forEach((t) => { if (t.dirty) t.dirty.forEach((d) => scene.remove(d.m)); t.party = t.dirty = t.claimed = null; });
  kitchen = []; parties = []; slots.fill(null); tasks = []; task = null; keys.clear();
  for (const a of [...agents]) { if (a === zatil || Object.values(staff).includes(a)) { a.stop(); a.tray = []; a.refreshTray(); a.job = null; calmDown(a); a.boost = 1; a.fastT = a.rollT = a.masterT = a.tryT = a.sweepT = 0; } else a.remove(); }
  D = null; paused = false;
}
function toMenu() { abandonDay(); mode = 'enter'; save(); closeModal(); showSheet(false); setBody(); opener.play(); $('#floats').innerHTML = ''; document.body.classList.remove('entered'); enterLabel(); $('#enterBtn').focus({ preventScroll: true }); }

function simulate(dt) {
  simT += dt; if (live() && (D.look = (D.look || 0) - dt) <= 0) { D.look = 1; checkTrophies(); }
  if (mode === 'open' || mode === 'closing') {
    if (mode === 'open') { D.t -= dt; if (D.vip && D.t < D.vip && spawnParty(true)) D.vip = 0; if ((D.next -= dt) <= 0) { const kinds = Object.values(D.stocked).filter(Boolean).length; D.next = todo().length < 6 + S.level * 3 && spawnParty() ? arrivalGap(kinds) * rand(0.7, 1.3) : 0.8; } const none = !Object.values(D.live).some((n) => n > 0); if (D.t <= 0 || (none && !parties.length)) { mode = 'closing'; D.t = Math.max(0, D.t); D.soldOut = none; toastSmall(none ? 'Everything sold! Closing early' : 'Last call! Finishing seated guests'); } }
    updateKitchen(dt); updateParties(dt); if (mode === 'closing' && !parties.length) { D.wait = (D.wait || 0) + dt; if (D.wait > 1.2) endDay(); }
  }
  updateCats(dt); updateZatil(dt); updateStaff(dt); for (const a of [...agents]) { a.move(dt); if (a.gone) a.remove(); }
}

/* ============================== 7. PROGRESSION ============================== */
const SAVE_KEY = 'baked-by-zatil.v1';
const fresh = () => ({ cash: 150, day: 1, stars: 0, skills: [], pantry: {}, value: {}, lastStock: null, tier: 1, level: 0, venue: 'street', venues: ['street'], machines: {}, ach: [], served: {}, bused: 0, best: 0, life: { served: 0, rev: 0 }, mute: false, music: 'pop', vol: 0.6, jukebox: false, songs: [], deco: 'pink', decos: ['pink'], v: 6 });
let S = (() => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.day) { const m = { ...fresh(), ...s }; if (s.queue) for (const c in s.queue) for (const q of s.queue[c]) m.cash += q.cost || 0; delete m.queue; delete m.stock; if (!(s.v >= 2)) m.seen = false; if (!(s.v >= 4) && m.day > 1) { m.stars += 8; m.gift = true; } if (!(s.v >= 5)) { m.life = { ...m.life }; m.stars += m.ach.reduce((n, id) => n + ({ rush: 1, soldout: 1, zero: 1, half: 1, sixty: 2, dream: 2, full: 2 }[id] || 0), 0); } delete m.bonus; if (m.music !== 'off' && m.music !== 'pop' && !(m.jukebox && m.songs.includes(m.music))) m.music = 'pop'; m.v = 6; m.skills = m.skills.map((k) => ({ mia: 'daniel', amir: 'haikal', chloe: 'anis' }[k] || k)); // saves from the batch-cooking version
    for (const k of ['pantry', 'value', 'served']) for (const id in m[k]) if (!BY_ID[id]) delete m[k][id]; for (const c in m.queue) m.queue[c] = m.queue[c].filter((q) => BY_ID[q.id]); return m; } } catch (e) { /* corrupt or blocked storage: start fresh */ } return fresh(); })();
const KEEP = ['ach', 'stars', 'served', 'bused', 'mute', 'music', 'vol'];
const save = () => { try { let o = S; if (snap) { o = JSON.parse(snap); KEEP.forEach((k) => { o[k] = S[k]; }); } localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { /* private mode */ } }; // mid-service, only trophies and settings are written
const has = (id) => S.skills.includes(id);
const avgCost = (id) => (S.pantry[id] ? S.value[id] / S.pantry[id] : unitCost(BY_ID[id]));

const SKILLS = [
  { name: "Zatil's Mastery", tone: 'pink', nodes: [['sneakers', 'Velvet Sneakers I', '+20% Zatil walk speed', 'shoe'], ['tray3', '3-Slot Golden Tray', 'Carry 3 dishes or cups at once instead of 2', 'tray'], ['latte', 'Latte Art Flourish', '+25% tips on every order Zatil delivers', 'heart'], ['aura', 'Blossom Rush Aura', 'Seated guests near Zatil lose 30% less patience', 'flower'], ['patience', 'Extended Queue Patience', 'Every 4 seconds while guests wait: 15% chance that all patience bars slow right down for 3 seconds', 'clock'], ['vip', 'Critic Attraction', '15% chance each day that a VIP food critic visits. They order your most expensive dishes, but their patience runs out 30% faster', 'crown']] },
  { name: 'Hiring & Teamwork', tone: 'blue', nodes: [['daniel', 'Hire Daniel', 'Clears tables. Plays on his phone for 3 seconds when the cafe is packed', 'p60'], ['haikal', 'Hire Haikal', 'Serves dishes. Sulks in a corner for 2 seconds when it gets too busy', 'p61'], ['anis', 'Hire Anis', 'Cooks Tier 1 orders by herself. Swears under pressure and sneaks 2-second phone breaks', 'p62'], ['anggun', 'Hire Anggun', 'Serves dishes and clears tables. Sits down for 2 seconds when tired', 'p117'], ['aidid', 'Hire Aidid', 'Serves dishes and clears tables. Good with machines, but likes to loiter. Bring Zatil near him to get him working again', 'p118'], ['sync', 'Synchronized Shift', '+35% movement and task speed for all hired staff', 'bolt']] },
  { name: 'Kitchen Craft', tone: 'lilac', nodes: [['batch', 'Batch Efficiency', '−25% cooking time across all 60 items', 'clock'], ['beans', 'Wholesale Blossom Beans', '−15% ingredient cost on the whole menu', 'bean'], ['seal', 'Freshness Seal', 'Halves end-of-day spoilage losses', 'seal'], ['display', 'Signature Display Case', '+20% sell price on all stocked items', 'tag'], ['crowd', 'Peak Hour Crowd Control', '30% chance that guests stay when their patience runs out, if every table is taken', 'people'], ['slots', 'Bonus Slot Machine', 'Earn all 3 closing stars to spin at the end of the day. Win 1.5×, 2× or 5× the day\'s sales', 'slot']] },
];
/* Stars for each skill, in order down the branch. The last price repeats if a branch is longer. */
const SKILL_COST = [2, 4, 6, 8, 10], skillCost = (id, i) => (id === 'sync' ? 1 : SKILL_COST[Math.min(i, SKILL_COST.length - 1)]);
function award(id, quiet) { if (S.ach.includes(id)) return; const a = ACH.find((x) => x.id === id); S.ach.push(id); S.stars += a.stars; if (D) { D.awards.push(id); D.stars += a.stars; } save(); if (!quiet) { toast(a); sfx('fanfare'); } }
/* All-time totals live in S.life. A running shift counts straight away and is added for good when the day closes. */
const LIFE = ['served', 'perfect', 'tips', 'Beverages', 'Baked', 'Food'];
const trophyFacts = () => ({
  S, days: S.day - 1, closed: !!(D && D.done), life: (k) => (S.life[k] || 0) + (D && !D.done && LIFE.includes(k) ? D[k] || 0 : 0), today: (k) => (D && D[k]) || 0,
  perks: STAFF_IDS.reduce((n, id) => n + [1, 2, 3].filter((i) => has(id + i)).length, 0), staff: STAFF_IDS.filter(has).length, machines: (grade) => Object.values(S.machines).filter((g) => g >= grade).length, kinds: D ? Object.values(D.stocked).filter(Boolean).length : 0,
});
function checkTrophies() {
  const c = trophyFacts(), won = ACH.filter((a) => a.get && !S.ach.includes(a.id) && a.get(c) >= a.goal - 1e-6); if (!won.length) return;
  const many = won.length > 4; won.forEach((a) => award(a.id, many)); // an older save can earn a lot at once: one message instead of a long queue
  if (many) { sfx('fanfare'); toastSmall(`${won.length} trophies earned: +${won.reduce((n, a) => n + a.stars, 0)} stars`); } if (mode === 'prep') renderSheet();
}
const cardBonus = (kind) => CARDS.reduce((n, c) => n + (c.fx === kind && S.ach.includes(c.trophy) ? c.v : 0), 0); // small permanent bonus from unlocked portraits

/* ---- Morning stock: buying ingredients, one portion at a time ---- */
function buyStock(id, n) { // returns how many portions were bought
  const it = BY_ID[id], c = unitCost(it), k = Math.min(n, Math.floor((S.cash + 1e-6) / c)); if (k <= 0) return 0; if (it.tier > S.tier) return 0;
  S.cash = round2(S.cash - k * c); S.pantry[id] = (S.pantry[id] || 0) + k; S.value[id] = (S.value[id] || 0) + k * c; return k;
}
function sellStock(id, n) { const h = S.pantry[id] || 0, k = Math.min(n, h); if (!k) return; const v = avgCost(id) * k; S.cash = round2(S.cash + v); S.pantry[id] = h - k; S.value[id] -= v; if (!S.pantry[id]) { delete S.pantry[id]; delete S.value[id]; } }
function rescue() { // never let a run dead-end
  const empty = !Object.values(S.pantry).some(Boolean) ; if (empty && S.cash < 30) { S.cash = 60; save(); toastSmall(`Family top-up: you're back to ${money(60)}`); }
}

/* ============================== 8. UI, INPUT & MAIN LOOP ============================== */
const ICON = {
  shoe: '<path d="M3 15v3h18v-1.5c0-2-2-2.8-4.5-3.3L12 10l-2-4H7l.5 5L3 12.5z"/><path d="M12.5 10.5 11 12m4-.3L13.7 13"/>', tray: '<path d="M2 17h20M4.5 17a7.5 7.5 0 0 1 15 0M12 9.500V7.500"/>', heart: '<path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500a4.200 4.200 0 0 1 8 1.800C20 15 12 20 12 20z"/>',
  flower: '<circle cx="12" cy="12" r="2.500"/><circle cx="12" cy="6.500" r="3"/><circle cx="17.300" cy="10.300" r="3"/><circle cx="15.300" cy="16.500" r="3"/><circle cx="8.700" cy="16.500" r="3"/><circle cx="6.700" cy="10.300" r="3"/>', bolt: '<path d="M13 2 5 13.500h6L10 22l8.500-12h-6z"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  bean: '<ellipse cx="12" cy="12" rx="6" ry="8.500" transform="rotate(35 12 12)"/><path d="M8 18c1-4 7-8 8-12"/>', seal: '<path d="M12 3 5 6v5.500c0 4.500 3 7.800 7 9.500 4-1.700 7-5 7-9.500V6z"/><path d="m9 12 2.200 2.200L15.500 10"/>', tag: '<path d="M3.500 12.500V4.500h8l9 9-7.500 7.500z"/><circle cx="8" cy="9" r="1.400"/>',
  crown: '<path d="M4 18h16M4.500 15 3 7l5 3.500L12 5l4 5.500L21 7l-1.500 8z"/>', zzz: '<path d="M4 11h6l-6 8h6M13 4h7l-7 8h7"/>', people: '<circle cx="9" cy="8" r="3.200"/><path d="M3 19c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M15.500 5.200a3.200 3.200 0 0 1 0 5.700M17.500 14c2.200.7 3.500 2.500 3.500 5"/>', slot: '<rect x="3" y="6" width="15" height="13" rx="2.500"/><path d="M8 6v13M13 6v13M18 14h3V6"/><circle cx="21" cy="5" r="1.200"/>', note: '<path d="M9 18V6l11-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  star: '<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>',
  pause: '<path d="M8.500 5v14M15.500 5v14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', view: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H4c0 3 1 4.500 3.500 5M17 5.500h3c0 3-1 4.500-3.500 5M12 14v3.500M8.500 20h7l-1-2.500h-5z"/>', plate: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.500"/>',
};
const ic = (n) => (n[0] === 'p' && +n.slice(1) ? th(+n.slice(1)) : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`);
const COLS = 10, ROWS = 15, ING0 = 64;
const ing = (g) => th(ING0 + INGREDIENTS[g].index);
const th = (i) => `<i class="th" style="background-position:${(i % COLS) / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%"></i>`;

/* Renders every dish (and staff portraits) once into an atlas, so menu icons are the real 3D models. */
function buildAtlas() {
  const px = 116, c = document.createElement('canvas'); c.width = px * COLS; c.height = px * ROWS; const x = c.getContext('2d'), pr = renderer.getPixelRatio();
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.36, 0.36, 0.36, -0.36, 0.1, 20), l = new THREE.DirectionalLight('#FFF1DE', 2.6); l.position.set(3, 6, 4); s.add(l, new THREE.HemisphereLight('#FFFFFF', '#F3C9D3', 2.1));
  renderer.setPixelRatio(1); renderer.setSize(px, px, false); renderer.shadowMap.enabled = false;
  const shot = (o, i, y, h, up = 3.1) => { s.add(o); cam.left = cam.bottom = -h; cam.right = cam.top = h; cam.position.set(4, y + up, 4); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); renderer.render(s, cam); x.drawImage(renderer.domElement, (i % COLS) * px, Math.floor(i / COLS) * px, px, px); s.remove(o); };
  MENU.forEach((m, i) => { const iced = m.art[0] === 'iced'; shot(makeDish(m.id), i, iced ? 0.27 : 0.12, iced ? 0.34 : 0.3); });
  STAFF_IDS.forEach((id) => { const p = makePerson(LOOKS[id]); p.root.rotation.y = 0.65; shot(p.root, STAFF[id].icon, 1.06 * p.scale, 0.43, 0.7); });
  shot(makeDirty('Food'), 63, 0.05, 0.3);
  MACHINES.forEach((m, i) => GRADES.forEach((g, k) => shot(makeMachine(m.id, k), 120 + k * 10 + i, 0.24, 0.36)));
  Object.keys(INGREDIENTS).forEach((g, i) => shot(makeIngredient(g), ING0 + i, 0.18, 0.28));
  document.documentElement.style.setProperty('--atlas', `url(${c.toDataURL('image/png')})`); renderer.setPixelRatio(pr); renderer.shadowMap.enabled = true; view.pw = 0;
}

/* ---- Sound: tiny synth, no audio files ---- */
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } } if (AC.state !== 'running') AC.resume(); } // iOS also reports 'interrupted' after a call
const TONES = { add: [[784, 1047], 0.05, 0.06], tap: [[660], 0.05, 0.05], pop: [[520, 780], 0.07, 0.06], ready: [[880, 1175], 0.09, 0.05], serve: [[587, 740, 880], 0.08, 0.06], cash: [[988, 1319, 1568], 0.07, 0.05], clink: [[1400, 1050], 0.04, 0.04], splash: [[420, 330, 260], 0.06, 0.05], bell: [[1319, 1047], 0.13, 0.035], sad: [[330, 262], 0.16, 0.06], open: [[523, 659, 784, 1047], 0.11, 0.06], fanfare: [[659, 784, 988, 1319], 0.12, 0.06] };
function sfx(n) { if (S.mute || !AC || AC.state !== 'running') return; const [f, d, v] = TONES[n]; f.forEach((hz, i) => { const t = AC.currentTime + i * d, o = AC.createOscillator(), g = AC.createGain(); o.type = n === 'sad' ? 'triangle' : 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 2.4); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d * 2.5); }); }

/* ---- Music: five small arrangements played by the synth, so there are no audio files to load ----
 * pop:       original tune, C major, 112 bpm
 * musical:   original show tune, swung, with a key change up a tone for the reprise
 * jazz:      original Malay jazz tune, D minor, swung, clarinet over walking bass and brushes
 * rock:      original rock ballad, A minor, 70 bpm, clean picking that builds to a big guitar chorus
 * classical: Bach's Prelude in C (BWV 846, opening) then Pachelbel's Canon in D, both public domain */
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; };
const line = (str, at = 0, up = 0) => { const out = []; let t = at; for (const w of str.trim().split(/[\s|]+/)) { const [n, d] = w.split(':'), L = +d; if (n !== '-') out.push([t, midi(n) + up, L]); t += L; } return out; };
const CH = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m6: [0, 3, 7, 9], m7b5: [0, 3, 6, 10] };
const chord = (c) => { const m = /^([A-G][#b]?)(.*)$/.exec(c), root = midi(`${m[1]}3`); return { root, notes: CH[m[2]].map((i) => { let n = root + i; while (n < 55) n += 12; while (n > 67) n -= 12; return n; }).sort((a, b) => a - b) }; };
const SONGS = {
  pop() {
    const ev = [], add = (l, i, v) => l.forEach(([t, n, d]) => ev.push([t, i, n, d, v]));
    const A = 'E5:.5 G5:.5 G5:.5 A5:.5 G5:1 E5:1 | D5:.5 E5:.5 D5:.5 B4:.5 D5:2 | C5:.5 E5:.5 E5:.5 G5:.5 E5:1 C5:1 | A4:.5 C5:.5 C5:.5 D5:.5 C5:2 | E5:.5 G5:.5 G5:.5 A5:.5 G5:1 E5:1 | D5:.5 E5:.5 D5:.5 B4:.5 D5:2 | E5:.5 E5:.5 D5:.5 C5:.5 A5:1 G5:1 | F5:.5 E5:.5 D5:1 C5:2';
    const B = 'A5:1 G5:.5 F5:.5 A5:1 C6:1 | B5:1 A5:.5 G5:.5 B5:2 | G5:.5 B5:.5 G5:.5 E5:.5 G5:2 | E5:.5 A5:.5 G5:.5 E5:.5 C5:2 | F5:.5 F5:.5 A5:.5 G5:.5 F5:1 A5:1 | G5:.5 G5:.5 B5:.5 A5:.5 G5:1 D5:1 | E5:1.5 D5:.5 C5:2 | -:2 G4:.5 C5:.5 D5:.5 E5:.5';
    const cA = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F'], cB = ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], form = [cA.slice(0, 4), cA, cB, cA, cB, cA]; let t = 0;
    form.forEach((cs, s) => {
      if (s) { const mel = line(s === 2 || s === 4 ? B : A, t); add(mel, s === 3 || s === 5 ? 'whistle' : 'bell', s === 5 ? 0.5 : 0.62); if (s === 5) add(mel.map(([a, n, d]) => [a, n - 12, d]), 'bell', 0.35); }
      cs.forEach((c, b) => {
        const { root, notes } = chord(c), o = t + b * 4, r = root > 52 ? root - 24 : root - 12;
        [[0, 0], [1.5, 0], [2, 7], [3.5, 0]].forEach(([q, i]) => ev.push([o + q, 'bass', r + i, 0.45, 0.8]));
        [0.5, 1, 1.5, 2.5, 3, 3.5].forEach((q, i) => notes.forEach((n, k) => ev.push([o + q + k * 0.02, 'uke', n + 12, 0.3, i % 3 === 1 ? 0.34 : 0.24])));
        if (s > 1) notes.forEach((n) => ev.push([o, 'strings', n, 3.9, 0.16]));
        if (s) { [0, 2, 2.5].forEach((q) => ev.push([o + q, 'kick', 0, 0, 0.7])); [1, 3].forEach((q) => ev.push([o + q, 'clap', 0, 0, 0.4])); }
        for (let q = 0; q < 8; q++) ev.push([o + q / 2, 'hat', 0, 0, q % 2 ? 0.3 : 0.16]);
      }); t += cs.length * 4;
    }); return { bpm: 112, len: t, ev };
  },
  musical() {
    const ev = []; let t = 0;
    const A = 'D5:1 E5:.67 D5:.33 B4:1 G4:1 | A4:1 B4:.67 C5:.33 D#5:2 | E5:1 F#5:.67 E5:.33 B4:2 | F5:1 E5:.67 D5:.33 B4:2 | C5:.67 D5:.33 E5:1 G5:2 | G5:.67 F5:.33 Eb5:1 C5:2 | B4:.67 C5:.33 D5:1 F#5:1 A5:1 | G5:3 -:1';
    const B = 'C5:.67 C5:.33 C5:1 E5:1 A5:1 | F#5:1.67 E5:.33 D5:2 | D5:.67 D5:.33 D5:1 F#5:1 B5:1 | G#5:1.67 F#5:.33 E5:2 | E5:1 A5:1 G5:1 E5:1 | F#5:1 E5:1 D5:1 C5:1 | B4:1 D5:1 G5:2 | A5:3 -:1';
    const cA = [['G'], ['B7'], ['Em'], ['G7'], ['C'], ['Cm'], ['G', 'D7'], ['G']], cB = [['Am'], ['D7'], ['Bm'], ['E7'], ['Am7'], ['D7'], ['G'], ['D7']], cT = [['E7'], ['E7']], cE = [['D7'], ['D7']];
    const sect = (cs, mel, up, lead, big) => {
      if (mel) line(mel, t, up).forEach(([a, n, d]) => { ev.push([a, lead, n, d * 0.92, 0.55]); if (big) { ev.push([a, 'piano', n + 12, d, 0.3]); ev.push([a, 'strings', n, d, 0.22]); } });
      cs.forEach((bar, b) => bar.forEach((c, h) => {
        const { root, notes } = chord(c), L = 4 / bar.length, o = t + b * 4 + h * L, r = (root > 52 ? root - 24 : root - 12) + up;
        for (let q = 0; q < L; q += 2) { ev.push([o + q, 'bass', r + (q % 4 ? 7 : 0), 0.8, 0.85]); notes.forEach((n) => ev.push([o + q + 1, 'piano', n + up, 0.35, 0.3])); ev.push([o + q + 1, 'brush', 0, 0, 0.4]); ev.push([o + q + 1.67, 'hat', 0, 0, 0.16]); }
        notes.slice(0, 3).forEach((n) => ev.push([o, 'strings', n + up, L * 0.96, big ? 0.2 : 0.12]));
      })); t += cs.length * 4;
    };
    sect(cE, null, 0); sect(cA, A, 0, 'clar'); sect(cA, A, 0, 'piano'); sect(cB, B, 0, 'clar', true); sect(cA, A, 0, 'clar'); sect(cT, 'B4:1 D5:1 E5:1 G#5:1 | B5:3 -:1', 0, 'piano'); sect(cA, A, 2, 'clar', true); return { bpm: 132, len: t, ev };
  },
  jazz() {
    const ev = []; let t = 0;
    const A = 'A4:1 D5:.67 E5:.33 F5:1.5 E5:.5 | D5:.67 F5:.33 D5:1 Bb4:2 | G4:1 C5:.67 D5:.33 E5:1.5 D5:.5 | C5:.67 E5:.33 C5:1 A4:2 | Bb4:1 D5:.67 F5:.33 A5:1.5 G5:.5 | G5:.67 F5:.33 E5:1 Bb4:2 | A4:.67 C#5:.33 E5:1 G5:.67 F5:.33 E5:1 | D5:3 -:1';
    const B = 'Bb5:1.5 A5:.5 G5:1 F5:1 | E5:.67 G5:.33 E5:1 C5:2 | A5:1.5 G5:.5 F5:1 E5:1 | D5:.67 F5:.33 D5:1 A4:2 | Bb4:1 D5:1 G5:1 Bb5:1 | A5:.67 G5:.33 E5:1 Bb4:2 | C#5:1 E5:1 G5:1 Bb5:1 | A5:3 -:1';
    const cA = ['Dm6', 'Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Em7b5', 'A7', 'Dm6'], cB = ['Gm7', 'C7', 'Fmaj7', 'Dm7', 'Gm7', 'Em7b5', 'A7', 'A7'];
    [[cA.slice(4)], [cA, A, 'clar'], [cA, A, 'clar'], [cB, B, 'violin'], [cA, A, 'clar'], [cA, A, 'piano', 12], [cB, B, 'clar'], [cA, A, 'violin'], [['Gm7', 'A7', 'Dm6', 'Dm6']]].forEach(([cs, mel, lead, up = 0]) => {
      if (mel) line(mel, t, up).forEach(([a, n, d]) => { const q = d < 0.6 ? a : a + 0.02; ev.push([q, lead, n, d * 0.93, lead === 'violin' ? 0.42 : 0.55]); if (up) ev.push([q, 'piano', n - 12, d, 0.3]); });
      cs.forEach((c, b) => {
        const { root, notes } = chord(c), o = t + b * 4, r = root > 52 ? root - 24 : root - 12, nx = chord(cs[(b + 1) % cs.length]).root, nr = nx > 52 ? nx - 24 : nx - 12, third = /m/.test(c.replace('maj', '')) ? 3 : 4, five = c.includes('b5') ? 6 : 7;
        [r, r + third, r + five, nr + (nr > r ? -1 : 1)].forEach((n, i) => ev.push([o + i, 'bass', n, 0.8, i % 2 ? 0.75 : 0.9])); // walks up to the next chord
        [[0, 0.5], [1.67, 0.3], [b % 2 ? 3 : 2.67, 0.4]].forEach(([q, d]) => notes.forEach((n) => ev.push([o + q, 'piano', n, d, 0.26])));
        [0, 1, 1.67, 2, 3, 3.67].forEach((q, i) => ev.push([o + q, 'hat', 0, 0, i % 3 ? 0.2 : 0.13])); [1, 3].forEach((q) => ev.push([o + q, 'brush', 0, 0, 0.42])); if (b % 4 === 3) ev.push([o + 3.67, 'brush', 0, 0, 0.3]);
        if (mel) notes.slice(0, 3).forEach((n) => ev.push([o, 'strings', n, 3.9, 0.1]));
      }); t += cs.length * 4;
    }); return { bpm: 112, len: t, ev };
  },
  rock() {
    const ev = []; let t = 0;
    const V = 'E5:1.5 D5:.5 C5:1 A4:1 | C5:1.5 A4:.5 C5:2 | G4:1 C5:1 E5:1.5 D5:.5 | D5:3 B4:1 | E5:1.5 D5:.5 C5:1 E5:1 | A5:1.5 G5:.5 F5:2 | E5:1 D5:1 C5:1 B4:1 | A4:3 -:1';
    const C = 'A5:1 A5:.5 G5:.5 A5:1 C6:1 | B5:1.5 A5:.5 G5:2 | C6:1 B5:.5 A5:.5 E5:2 | G5:1 E5:1 G5:2 | A5:1 G5:.5 F5:.5 A5:1 C6:1 | D6:1.5 C6:.5 B5:2 | C6:1.5 B5:.5 G5:2 | G#5:2 B5:2';
    const S1 = 'A5:.5 C6:.5 E6:1.5 D6:.5 C6:1 | A5:.5 C6:.5 F6:2 E6:1 | G5:.5 C6:.5 E6:1 G6:1 E6:1 | D6:2.5 B5:.5 D6:1 | E6:1 D6:.5 C6:.5 A5:.5 C6:.5 E6:1 | F6:1.5 E6:.5 C6:2 | D6:.5 E6:.5 D6:.5 B5:.5 G5:1 B5:1 | A5:4';
    const cV = ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'], cC = ['F', 'G', 'Am', 'C', 'F', 'G', 'C', 'E7'];
    [[cV.slice(0, 4), null, '', 0], [cV, V, 'piano', 0], [cV, V, 'clar', 1], [cC, C, 'violin', 2], [cV, S1, 'gtr', 2], [cC, C, 'violin', 2], [cV, V, 'piano', 0], [['F', 'G', 'Am', 'Am'], null, '', 0]].forEach(([cs, mel, lead, big]) => {
      if (mel) line(mel, t).forEach(([a, n, d]) => { ev.push([a, lead, n, d * 0.95, lead === 'gtr' ? 0.36 : lead === 'violin' ? 0.46 : 0.6]); if (big === 2 && lead !== 'gtr') ev.push([a, 'piano', n, d, 0.35]); });
      cs.forEach((c, b) => {
        const { root, notes } = chord(c), o = t + b * 4, r = root > 52 ? root - 24 : root - 12, up = [...notes.slice(0, 3), notes[0] + 12];
        [0, 1, 2, 3, 2, 1, 2, 1].forEach((k, i) => ev.push([o + i * 0.5, 'pluck', up[k], 0.9, big ? 0.3 : 0.42])); // picked guitar
        if (big) { ev.push([o, 'bass', r, 1.4, 0.9]); ev.push([o + 1.5, 'bass', r, 0.5, 0.7]); ev.push([o + 2, 'bass', r, 1.4, 0.85]); ev.push([o + 3.5, 'bass', r + 7, 0.4, 0.6]); [0, 2.5].forEach((q) => ev.push([o + q, 'kick', 0, 0, 0.85])); [1, 3].forEach((q) => ev.push([o + q, 'snare', 0, 0, big > 1 ? 0.7 : 0.45])); for (let q = 0; q < 8; q++) ev.push([o + q / 2, 'hat', 0, 0, q % 2 ? 0.16 : 0.26]); }
        else ev.push([o, 'bass', r, 3, 0.6]);
        if (big > 1) { [r + 12, r + 19, r + 24].forEach((n) => ev.push([o, 'gtr', n, 3.85, 0.13])); notes.slice(0, 3).forEach((n) => ev.push([o, 'strings', n, 3.9, 0.17])); if (!b) ev.push([o, 'crash', 0, 0, 0.7]); } else notes.slice(0, 3).forEach((n) => ev.push([o, 'strings', n, 3.9, 0.1]));
        if (big && b === 7) [2, 2.5, 3, 3.25, 3.5, 3.75].forEach((q, i) => ev.push([o + q, 'snare', 0, 0, 0.3 + i * 0.07]));
      }); t += cs.length * 4;
    }); ['A2', 'E3', 'A3', 'C4', 'E4'].forEach((n, i) => ev.push([t + i * 0.1, 'pluck', midi(n), 3, 0.42])); return { bpm: 70, len: t + 5, ev };
  },
  classical() {
    const ev = []; let t = 0;
    const bach = 'C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5|A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4|G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4|D3 F3 A3 C4 F4|G2 D3 G3 B3 F4|C3 E3 G3 C4 E4';
    bach.split('|').forEach((b) => { const n = b.split(' ').map(midi); for (let h = 0; h < 2; h++) { [0, 1, 2, 3, 4, 2, 3, 4].forEach((k, i) => ev.push([t + h * 2 + i * 0.25, 'piano', n[k], k < 2 ? 1.9 - i * 0.25 : 0.5, k === 0 ? 0.5 : 0.36])); } ev.push([t, 'strings', n[0], 3.9, 0.1]); t += 4; });
    ['C3', 'G3', 'C4', 'E4', 'C5'].forEach((n, i) => ev.push([t + i * 0.08, 'piano', midi(n), 3.5, 0.42])); t += 6;
    const bass = ['D3', 'A2', 'B2', 'F#2', 'G2', 'D2', 'G2', 'A2'], ch = ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'];
    const v = [null, 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2', 'D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2', 'D5:1 F#5:1 A5:1 G5:1 F#5:1 D5:1 F#5:1 E5:1 D5:1 B4:1 D5:1 A5:1 G5:1 B5:1 A5:1 G5:1', 'F#5:.5 D5:.5 E5:.5 F#5:.5 E5:.5 C#5:.5 D5:.5 E5:.5 D5:.5 B4:.5 C#5:.5 D5:.5 C#5:.5 A4:.5 B4:.5 C#5:.5 B4:.5 G4:.5 A4:.5 B4:.5 A4:.5 F#4:.5 G4:.5 A4:.5 B4:.5 D5:.5 C#5:.5 B4:.5 A4:.5 C#5:.5 E5:.5 A5:.5'];
    for (let r = 0; r < 6; r++) {
      bass.forEach((n, i) => { ev.push([t + i * 2, 'cello', midi(n), 1.95, 0.42]); const c = chord(ch[i]).notes; [0, 1, 2, 1].forEach((k, q) => ev.push([t + i * 2 + q * 0.5, 'pluck', c[k] + 0, 0.6, 0.26])); });
      if (r) line(v[Math.min(r, 4)], t).forEach(([a, n, d]) => ev.push([a, 'strings', n, d, 0.36])); if (r >= 2) line(v[r - 1 > 4 ? 4 : r - 1], t).forEach(([a, n, d]) => ev.push([a, 'violin', n, d, 0.24])); t += 16;
    }
    ['D3', 'A3', 'D4', 'F#4', 'D5'].forEach((n) => ev.push([t, 'strings', midi(n), 4, 0.26])); return { bpm: 72, len: t + 7, ev };
  },
};
const music = (() => {
  let bus = null, noise, waves, song = null, id = 'off', i = 0, t0 = 0, timer = 0, songGain = null; const built = {};
  const LEVEL = 1.5, TRIM = { pop: 1, musical: 1, classical: 1.9, jazz: 1.15, rock: 1.1 };
  function setup() {
    bus = AC.createGain(); bus.gain.value = S.vol * LEVEL; const cmp = AC.createDynamicsCompressor(); cmp.threshold.value = -16; cmp.ratio.value = 3; bus.connect(cmp); cmp.connect(AC.destination);
    const n = Math.floor(AC.sampleRate * 1.7), ir = AC.createBuffer(2, n, AC.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 3; }
    const rev = AC.createConvolver(); rev.buffer = ir; const wet = AC.createGain(); wet.gain.value = 0.22; bus.rev = rev; rev.connect(wet); wet.connect(bus);
    noise = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const w = (a) => AC.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a])); waves = { piano: w([1, 0.5, 0.25, 0.14, 0.07, 0.04]), clar: w([1, 0.06, 0.5, 0.05, 0.22, 0.03, 0.1]), bow: w([1, 0.55, 0.4, 0.26, 0.18, 0.12, 0.08, 0.05]) };
  }
  /* name: [wave, attack, decay (0 = sustained), release, lowpass Hz, detune] */
  const INST = { piano: ['piano', 0.006, 1.3, 0.25, 3600, 0], bell: ['sine', 0.004, 0.55, 0.12, 6000, 0], whistle: ['sine', 0.05, 0, 0.12, 5000, 0], clar: ['clar', 0.035, 0, 0.09, 2400, 0], strings: ['bow', 0.14, 0, 0.35, 2100, 7], violin: ['bow', 0.1, 0, 0.3, 2900, 5], cello: ['bow', 0.09, 0, 0.3, 1100, 6], bass: ['triangle', 0.01, 0.6, 0.08, 900, 0], uke: ['triangle', 0.004, 0.28, 0.06, 3200, 0], pluck: ['piano', 0.005, 0.5, 0.1, 2600, 0], gtr: ['sawtooth', 0.02, 0, 0.22, 1800, 9] };
  function drum(n, t, v) {
    if (n === 'kick') { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11); g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(songGain); o.start(t); o.stop(t + 0.22); return; }
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), [type, hz, len] = { hat: ['highpass', 7500, 0.05], clap: ['bandpass', 1700, 0.13], brush: ['bandpass', 3200, 0.16], snare: ['bandpass', 1500, 0.2], crash: ['highpass', 5200, 0.29] }[n]; s.buffer = noise; f.type = type; f.frequency.value = hz; g.gain.setValueAtTime(v * 0.3, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f).connect(g).connect(songGain); s.start(t); s.stop(t + len + 0.02);
  }
  function note(n, t, m, dur, v) {
    if (!INST[n]) return drum(n, t, v); const [wave, at, dec, rel, lp, det] = INST[n], hz = 440 * 2 ** ((m - 69) / 12), g = AC.createGain(), f = AC.createBiquadFilter(), pk = v * 0.22, end = t + (dec ? Math.max(dur, dec) : dur) + rel; f.type = 'lowpass'; f.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + at); if (dec) g.gain.exponentialRampToValueAtTime(0.0006, end); else { g.gain.setValueAtTime(pk, Math.max(t + at, t + dur - 0.02)); g.gain.linearRampToValueAtTime(0.0001, end); }
    f.connect(g); g.connect(songGain); const osc = (h, cents, lv) => { const o = AC.createOscillator(); waves[wave] ? o.setPeriodicWave(waves[wave]) : (o.type = wave); o.frequency.value = h; o.detune.value = cents; if (lv < 1) { const q = AC.createGain(); q.gain.setValueAtTime(lv, t); q.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(q).connect(f); } else o.connect(f); if (n === 'whistle' || n === 'violin' || n === 'gtr') { o.detune.setValueAtTime(cents, t); for (let k = 0.22; k < dur; k += 0.09) o.detune.linearRampToValueAtTime(cents + (Math.round(k / 0.09) % 2 ? 11 : -11), t + k); } o.start(t); o.stop(end + 0.02); };
    osc(hz, det, 1); if (det) osc(hz, -det, 1); if (n === 'bell') osc(hz * 4, 0, 0.3);
  }
  function tick() {
    if (!song || !AC || AC.state !== 'running') return; const sp = 60 / song.bpm, now = AC.currentTime; if (t0 + (song.ev[i] ? song.ev[i][0] : song.len) * sp < now - 0.25) t0 = now + 0.05 - (song.ev[i] ? song.ev[i][0] : song.len) * sp; // caught napping: carry on from here
    for (;;) { if (i >= song.ev.length) { i = 0; t0 += song.len * sp; } const e = song.ev[i], t = t0 + e[0] * sp; if (t > now + 0.7) break; note(e[1], Math.max(t, now + 0.005), e[2], e[3] * sp, e[4]); i++; }
  }
  return {
    play(name) {
      if (!AC) return; if (!bus) setup(); if (name === id) return; id = name; clearInterval(timer);
      if (songGain) { const g = songGain; g.gain.cancelScheduledValues(AC.currentTime); g.gain.setTargetAtTime(0, AC.currentTime, 0.12); setTimeout(() => g.disconnect(), 1500); } song = null; if (!SONGS[name]) return;
      songGain = AC.createGain(); songGain.gain.value = TRIM[name]; songGain.connect(bus); songGain.connect(bus.rev); song = built[name] = built[name] || SONGS[name](); if (!song.sorted) { song.ev.sort((a, b) => a[0] - b[0]); song.sorted = true; } i = 0; t0 = AC.currentTime + 0.15; timer = setInterval(tick, 120); tick();
    },
    volume() { if (bus) bus.gain.setTargetAtTime(S.vol * LEVEL, AC.currentTime, 0.05); },
    get now() { return { id, i, state: AC && AC.state }; }, SONGS,
    /* renders a track offline; used by the ?dev checks */
    async render(name, secs) { const real = [AC, bus, songGain, noise, waves]; AC = new OfflineAudioContext(2, 44100 * secs, 44100); setup(); songGain = AC.createGain(); songGain.gain.value = TRIM[name]; songGain.connect(bus); songGain.connect(bus.rev); const s = SONGS[name](), sp = 60 / s.bpm; s.ev.forEach((e) => { if (e[0] * sp < secs - 0.1) note(e[1], e[0] * sp, e[2], e[3] * sp, e[4]); }); const off = AC; [AC, bus, songGain, noise, waves] = real; return off.startRendering(); },
  };
})();
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });

/* ---- Camera ---- */
const view = { W: 1, H: 1, zoom: 1, u: 0, v: 0, s: 20, pu: 0, pv: 0, user: 1, region: null };
const proj = (x, y, z) => [(x - z) * Math.SQRT1_2, (-x + 2 * y - z) / Math.sqrt(6)];
let BOUNDS = [];
const findBounds = () => (() => { let a = [9e9, -9e9, 9e9, -9e9]; for (const x of [-6.9, X1 + 0.4]) for (const y of [-0.8, 3.1]) for (const z of [-5.9, Z1 + 0.4]) { if (y > 0 && x > 0 && z > 0) continue; const [u, v] = proj(x, y, z); a = [Math.min(a[0], u), Math.max(a[1], u), Math.min(a[2], v), Math.max(a[3], v)]; } return a; })();
function layout() {
  view.W = innerWidth; view.H = innerHeight; if (view.pw !== view.W || view.ph !== view.H) { view.pw = view.W; view.ph = view.H; renderer.setSize(view.W, view.H, false); }
  const wide = view.W > view.H * 1.05 && view.W > 700, cs = getComputedStyle(document.documentElement), top = parseFloat(cs.getPropertyValue('--sat')) || 0, bot = parseFloat(cs.getPropertyValue('--sab')) || 0;
  const sh = $('#sheet'), sheet = { left: sh.offsetLeft, height: sh.offsetHeight }, up = document.body.classList.contains('sheet-up');
  if (mode === 'prep' || mode === 'summary') view.region = wide ? { l: 12, r: up ? sheet.left - 8 : view.W - 12, t: top + 64, b: view.H - 16 } : { l: 6, r: view.W - 6, t: top + 58, b: up ? view.H - sheet.height - 4 : view.H - 90 };
  else view.region = { l: 6, r: view.W - 6, t: top + (mode === 'enter' ? 0 : 74), b: view.H - bot - (mode === 'enter' ? 0 : 166) };
  if (!$('#prep').hidden) { if (wide) view.region.r = $('#prep').offsetLeft - 8; else view.region.b -= $('#prep').offsetHeight + 4; }
  const [a, b, c, d] = BOUNDS, fit = Math.min((view.region.r - view.region.l) / (b - a), (view.region.b - view.region.t) / (d - c));
  view.base = mode === 'open' || mode === 'closing' ? clamp(34 / fit, 1, 2.2) : 1; // zoom in and follow Zatil on small screens
}
function updateCamera(dt, snap) {
  const r = view.region, rw = Math.max(80, r.r - r.l), rh = Math.max(80, r.b - r.t), [a, b, c, d] = BOUNDS, fit = Math.min(rw / (b - a), rh / (d - c)), k = snap ? 1 : 1 - Math.exp(-dt * 5);
  const busy = live(), roam = busy ? 0 : 2.5, want = fit * view.base * view.user, [zu, zv] = busy ? proj(zatil.pos.x, 0.8, zatil.pos.z) : [(a + b) / 2, (c + d) / 2]; // mornings: free to look around
  view.s = lerp(view.s, want, k);
  const mu = Math.max(0, (b - a - rw / view.s) / 2) + roam, mv = Math.max(0, (d - c - rh / view.s) / 2) + roam, cu = (a + b) / 2, cv = (c + d) / 2; { const f = busy ? 2 : 1; view.pu = clamp(view.pu, -mu * f, mu * f); view.pv = clamp(view.pv, -mv * f, mv * f); }
  view.u = lerp(view.u, clamp(zu + view.pu, cu - mu, cu + mu), k); view.v = lerp(view.v, clamp(zv + view.pv, cv - mv, cv + mv), k); if (zatil.path && !drag) { view.pu *= 1 - k * 0.5; view.pv *= 1 - k * 0.5; }
  const px = lerp(view.px ?? (r.l + r.r) / 2, (r.l + r.r) / 2, k), py = lerp(view.py ?? (r.t + r.b) / 2, (r.t + r.b) / 2, k); view.px = px; view.py = py;
  const S2 = Math.SQRT1_2, S6 = 1 / Math.sqrt(6), S3 = 1 / Math.sqrt(3) * 40; camera.position.set(view.u * S2 - view.v * S6 + S3, view.v * 2 * S6 + S3, -view.u * S2 - view.v * S6 + S3); camera.rotation.order = 'YXZ'; camera.rotation.set(-Math.atan(Math.SQRT1_2), PI / 4, 0);
  camera.left = -px / view.s; camera.right = (view.W - px) / view.s; camera.top = py / view.s; camera.bottom = -(view.H - py) / view.s; camera.updateProjectionMatrix();
}
const toScreen = (x, y, z) => { const [u, v] = proj(x, y, z); return [view.px + (u - view.u) * view.s, view.py - (v - view.v) * view.s]; };

/* ---- Tap, drag, pinch ---- */
const ray = new THREE.Raycaster(), pickables = [];
function buildPickables() {
  pickables.forEach((m) => { scene.remove(m); m.geometry.dispose(); }); pickables.length = 0;
  const mat = new THREE.MeshBasicMaterial({ visible: false }), add = (w, h, d, x, y, z, k) => { const m = new THREE.Mesh(box(w, h, d), mat); m.position.set(x, y, z); m.userData = k; m.updateMatrixWorld(); scene.add(m); pickables.push(m); };
  add(6.8, 1.5, 1.3, -1.7, 0.75, -3.85, { kind: 'counter' }); add(2.8, 1.5, 1.3, 4.3, 0.75, -4.95, { kind: 'sink' }); TABLES.forEach((t) => add(2.5, 1.3, 1.5, t.x, 0.65, t.z, { kind: 'table', t })); add(X1 - X0, 0.02, Z1 - Z0, (X0 + X1) / 2, -0.01, (Z0 + Z1) / 2, { kind: 'floor' });
}
function tapAt(px, py) { if (loitering()) { const p = staff.aidid.pos, [x, y] = toScreen(p.x, 0.8, p.z); if (Math.abs(px - x) < 26 && Math.abs(py - y) < 44) return act('wake'); } ray.setFromCamera(new THREE.Vector2(px / view.W * 2 - 1, -(py / view.H) * 2 + 1), camera); const hit = ray.intersectObjects(pickables, false)[0]; if (!hit) return; const k = { ...hit.object.userData }; if (k.kind === 'floor') { k.x = hit.point.x; k.z = hit.point.z; } if (k.kind === 'table') tapTable(k.t); else if (k.kind === 'counter') tapCounter(); else queueTarget(k); }
const zoomTo = (f) => clamp(view.user * f, 0.7, live() ? 2.2 : 4.5);
const ptr = new Map(); let drag = false, pinch = 0;
canvas.addEventListener('pointerdown', (e) => { audio(); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); if (ptr.size === 1) drag = false; else { drag = true; pinch = 0; } canvas.setPointerCapture?.(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.user = zoomTo(d / pinch); pinch = d; view.pu -= dx / 2 / view.s; view.pv += dy / 2 / view.s; }
  else if (drag || Math.hypot(p.x - p.sx, p.y - p.sy) > 12) { drag = true; view.pu -= dx / view.s; view.pv += dy / view.s; }
});
const up = (e) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p && !drag && !ptr.size && e.type === 'pointerup') tapAt(p.x, p.y); if (!ptr.size) { drag = false; pinch = 0; } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { view.user = zoomTo(Math.exp(-e.deltaY * 0.001)); }, { passive: true });
addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; if (/^(Key[WASD]|Arrow)/.test(e.code)) { keys.add(e.code); if (mode === 'open' || mode === 'closing') e.preventDefault(); } if (prep && /^Digit[1-8]$/.test(e.code)) { const b = document.querySelectorAll('#prep .board button')[+e.code.slice(5) - 1]; if (b && !b.disabled) b.click(); } if ((e.code === 'KeyE' || e.code === 'Space') && (mode === 'open' || mode === 'closing') && !paused && !e.repeat) { e.preventDefault(); keyInteract(); } if (e.code === 'Escape') { if ($('#modal').hidden) { if (mode === 'open' || mode === 'closing') act('pause'); } else if (mode !== 'summary') closeModal(); } });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
['gesturestart', 'dblclick'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'open' || mode === 'closing') && !paused) act('pause'); });

/* ---- Ground rings ---- */
const rings = [];
function buildRings() { for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 36), new THREE.MeshBasicMaterial({ color: i ? '#FFB3D1' : '#FF5FAE', transparent: true, depthWrite: false })); m.rotation.x = -H; m.visible = false; m.renderOrder = 1; scene.add(m); rings.push(m); } }
function updateRings() { const list = task ? [task, ...tasks] : tasks; rings.forEach((m, i) => { const k = list[i]; m.visible = !!k; if (!k) return; const [x, z] = targetPos(k), r = k.kind === 'floor' ? 0.34 : k.kind === 'table' ? 1.3 : 0.75, w = 1 + Math.sin(simT * 7 - i) * 0.09; m.position.set(x, RING_Y, z); m.scale.setScalar(r * w); m.material.opacity = (i ? 0.55 : 0.9) - 0.2 * Math.sin(simT * 7 - i); }); }

/* ---- Speech bubbles ---- */
const bubs = ALL_TABLES.map((t) => { const e = document.createElement('button'); e.className = 'bub'; e.type = 'button'; e.hidden = true; e.innerHTML = '<span class="its"></span><span class="bar"><b></b></span>'; e.setAttribute('aria-label', `Table ${t.i + 1}`); e.onclick = () => { audio(); tapTable(t); }; $('#bubbles').append(e); return { e, its: e.firstChild, bar: e.querySelector('b'), sig: '' }; });
function updateBubbles() {
  const live = mode === 'open' || mode === 'closing', r = view.region;
  TABLES.forEach((t, i) => {
    const B = bubs[i], p = t.party; let html = '', cls = 'bub', frac = 0;
    if (live && p && p.state === 'waiting') { const need = p.orders.filter((o) => o.state !== 'served'); html = need.map((o) => `<span class="c-${BY_ID[o.item].category} s-${o.state}">${th(BY_ID[o.item].index)}</span>`).join(''); frac = clamp(p.patience / p.max, 0, 1); if (zatil.tray.some((d) => !d.dirty && need.some((o) => o.item === d.item))) cls += ' match'; if (frac < 0.3) cls += ' angry'; if (p.aura) cls += ' aura'; if (p.hold > 0) cls += ' held'; if (D.slowT > 0) cls += ' slow'; if (p.vip) { cls += ' vip'; html = `<i class="crown">${ic('crown')}</i>${html}`; } }
    else if (live && p && p.state === 'thinking') { html = '<em>…</em>'; cls += ' mini'; } else if (live && t.dirty) { html = th(63); cls += ' mini dirty'; }
    const sig = html + cls; if (sig !== B.sig) { B.sig = sig; B.its.innerHTML = html; B.e.className = cls; B.e.hidden = !html; B.w = B.e.offsetWidth; B.h = B.e.offsetHeight; } if (!html) return;
    if (frac) { B.bar.style.transform = `scaleX(${frac.toFixed(3)})`; B.bar.style.background = moodCol(frac); }
    let [x, y] = toScreen(t.x, p ? 1.75 : 1.0, t.z); x = clamp(x, r.l + B.w / 2 + 2, r.r - B.w / 2 - 2); y = clamp(y, r.t + B.h, r.b); B.e.style.transform = `translate(${(x - B.w / 2).toFixed(1)}px,${(y - B.h).toFixed(1)}px)`;
  });
}
/* ---- Name tags and moods above everyone who works here ---- */
const tags = new Map();
function updateTags() {
  const all = [zatil, ...Object.values(staff)]; for (const [a, t] of tags) if (!all.includes(a)) { t.e.remove(); tags.delete(a); }
  const list = [];
  for (const a of all) {
    let t = tags.get(a); if (!t) { const e = document.createElement('div'); e.className = 'tag'; e.setAttribute('aria-hidden', 'true'); $('#tags').append(e); t = { e, sig: '' }; tags.set(a, t); }
    const fast = a.boost > 1 && live() && !a.mood && (a.path || a.work > 0), sig = `${a.say ? a.say.text + a.say.cls : ''}|${fast}`;
    if (sig !== t.sig) { t.sig = sig; t.e.innerHTML = `${a.say ? `<q class="${a.say.cls}"${a.say.cls === 'idle' ? ' data-act="wake"' : ''}>${a.say.text}</q>` : ''}<b class="n-${a.id || 'zatil'}">${a.name}${fast ? ic('bolt') : ''}</b>`; const top = a.say && a.say.cls === 'idle' ? '#alerts' : '#tags'; if (t.e.parentNode !== $(top)) $(top).append(t.e); t.w = t.e.offsetWidth; t.h = t.e.offsetHeight; }
    const [x, y] = toScreen(a.pos.x, (a.mood && a.mood.kind === 'sit' ? 1.2 : 1.58) * a.P.scale, a.pos.z); t.x = x > -30 && x < view.W + 30 ? clamp(x, t.w / 2 + 4, view.W - t.w / 2 - 4) : x; t.y = y; list.push(t);
  }
  list.sort((p, q) => q.y - p.y).forEach((t, i) => { // nearest first; the rest move up so names never cover each other
    for (let k = 0; k < i; k++) { const o = list[k]; if (Math.abs(o.x - t.x) < (o.w + t.w) / 2 && t.y > o.y - o.h && t.y - t.h < o.y) t.y = o.y - o.h + 3; }
    t.e.style.transform = `translate(${(t.x - t.w / 2).toFixed(1)}px,${(t.y - t.h).toFixed(1)}px)`;
  });
}
function floatText(x, y, z, text, cls) { if (!view.region || document.hidden) return; const e = document.createElement('div'), [a, b] = toScreen(x, y, z); e.className = `float ${cls}`; e.textContent = text; e.style.left = `${clamp(a, 60, view.W - 60)}px`; e.style.top = `${b}px`; $('#floats').append(e); setTimeout(() => e.remove(), 1300); }

/* ---- HUD ---- */
const hud = {}; const setText = (id, v) => { if (hud[id] !== v) { hud[id] = v; $(id).innerHTML = v; } };
function updateHud() {
  setText('#cash', money(S.cash)); setText('#dayNo', `Day ${mode === 'summary' ? S.day - 1 : S.day}`);
  if (mode !== 'open' && mode !== 'closing') { setText('#starNo', `${ic('star')}${S.stars}`); return; }
  const t = Math.ceil(D.t); setText('#clock', mode === 'closing' ? 'Last call' : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); $('#clockBar').style.transform = `scaleX(${(D.t / DAY_LEN).toFixed(3)})`; setText('#starNo', `${D.served} served${D.walk ? ` · ${D.walk} left` : ''}`);
  let s = ''; for (let i = 0; i < zatil.cap; i++) { const d = zatil.tray[i]; s += `<span class="slot${d ? (d.dirty ? ' isdirty' : ` c-${BY_ID[d.item].category}`) : ''}">${d ? th(d.dirty ? 63 : BY_ID[d.item].index) : ''}</span>`; } setText('#traySlots', s);
  const ready = kitchen.filter((o) => o.state === 'ready').length, dirty = zatil.tray.filter((d) => d.dirty).length; setText('#readyNo', String(ready || '')); setText('#dirtyNo', String(dirty || '')); $('#goCounter').classList.toggle('hot', ready > 0); $('#goSink').classList.toggle('hot', dirty > 0);
  const cb = D.combo > 1 ? `Combo ${D.combo}<small>+${Math.round(comboTip() * 100)}% tips</small>` : ''; setText('#combo', cb); $('#combo').hidden = !cb;
  let c = ''; if (S.day <= 2) { if (prep) c = 'Tap the ingredients shown in the recipe'; else if (zatil.tray.some((d) => d.order)) c = 'Tap the glowing table to serve'; else if (dirty) c = 'Tap the dish station to drop dirty plates'; else if (ready) c = 'Tap the counter to pick up ready dishes'; else if (todo().length) c = 'Tap an order ticket to prepare it'; else if (TABLES.some((q) => q.dirty) && !has('daniel')) c = 'Tap a dirty table to clear it for new guests'; else if (!parties.length) c = 'Guests are on their way'; } setText('#coach', c); $('#coach').hidden = !c;
}
function setBody() { document.body.classList.toggle('sheet-up', document.body.classList.contains('sheet-up') && mode === 'prep'); const live = mode === 'open' || mode === 'closing'; document.body.dataset.mode = live ? 'open' : mode; $('#dock').hidden = !live; if (!live) $('#tickets').hidden = true; tkSig = ''; $('#reopen').hidden = mode !== 'prep' || document.body.classList.contains('sheet-up'); $('#clockWrap').hidden = !live; $('#hud').hidden = mode === 'enter'; if (!live) $('#coach').hidden = $('#combo').hidden = true; $('#pauseBtn').innerHTML = ic(live ? 'pause' : 'gear'); $('#pauseBtn').setAttribute('aria-label', live ? 'Pause' : 'Settings'); hud['#starNo'] = null; layout(); }

/* ---- Toasts ---- */
const tq = []; let tBusy = false;
function toast(a) { tq.push(a); if (!tBusy) nextToast(); }
function nextToast() { const a = tq.shift(); if (!a) { tBusy = false; return; } tBusy = true; const e = $('#toast'); e.innerHTML = `<span class="medal ${a.tier}">${ic(a.icon)}</span><span><small>${a.tier} trophy unlocked</small><b>${a.name}</b></span><span class="plus">+${a.stars}${ic('star')}</span>`; e.classList.add('on'); setTimeout(() => { e.classList.remove('on'); setTimeout(nextToast, 450); }, 2600); }
let tsT; function toastSmall(m) { const e = $('#snack'); e.textContent = m; e.classList.add('on'); clearTimeout(tsT); tsT = setTimeout(() => e.classList.remove('on'), 2400); }

/* ---- Morning sheet ---- */
const ui = { team: 'skills', up: 'machines', tab: 'prep', step: 1, cat: 'Beverages', q: '', node: null };
function showSheet(on) { document.body.classList.toggle('sheet-up', on); $('#sheet').inert = !on; $('#reopen').hidden = on || mode !== 'prep'; layout(); }

const catTabs = (f) => `<div class="seg" role="tablist">${CATEGORIES.map((c) => `<button role="tab" aria-selected="${ui.cat === c.id}" class="c-${c.id}" data-act="cat:${c.id}">${f(c)}</button>`).join('')}</div>`;
function projection() { let cost = 0, rev = 0, kinds = 0, units = 0; for (const id in S.pantry) { const n = S.pantry[id]; if (!n) continue; kinds++; units += n; cost += avgCost(id) * n; rev += priceOf(BY_ID[id]) * n; } return { cost, rev, kinds, units }; }
function renderSheet(reset) {
  if (mode !== 'prep') return; const body = $('#sheetBody'), y = body.scrollTop;
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.act === `tab:${ui.tab}`)); $('#skillDot').hidden = !SKILLS.some((b) => b.nodes.some((n, i) => canBuy(b, i))) && !STAFF_IDS.some((id) => [1, 2, 3].some((n) => canPerk(id, n)));
  $('#sheetTop').innerHTML = ui.tab === 'prep' ? prepTop() : ui.tab === 'skills' ? segs('team', [['skills', 'Skills'], ['perks', 'Worker perks']]) : ui.tab === 'up' ? segs('up', [['machines', 'Machines'], ['reno', 'Renovate'], ['venues', 'Venues'], ['deco', 'Deco'], ['music', 'Music']]) : ''; body.innerHTML = ui.tab === 'prep' ? prepBody() : ui.tab === 'skills' ? (ui.team === 'perks' ? perksBody() : skillsBody()) : ui.tab === 'up' ? upgradeBody() : trophyBody(); $('#sheetFoot').innerHTML = ui.tab === 'prep' ? prepFoot() : ''; body.scrollTop = reset ? 0 : y;
}
function prepTop() {
  const ok = stockTotal() > 0;
  let h = `<ol class="steps">${['Stock ingredients', 'Open'].map((n, i) => `<li><button data-act="step:${i + 1}" ${ui.step === i + 1 ? 'aria-current="step"' : ''} class="${ok && !i ? 'ok' : ''}"><i>${ok && !i ? ic('check') : i + 1}</i>${n}</button></li>`).join('')}</ol>`;
  if (ui.step === 1) h += catTabs((c) => `${c.id}<small>${MENU.filter((m) => m.category === c.id).reduce((a, m) => a + (S.pantry[m.id] || 0), 0)}</small>`) + `<div class="row tools"><input id="search" type="search" placeholder="Search menu" autocomplete="off" enterkeyhint="search" value="${ui.q.replace(/"/g, '&quot;')}" aria-label="Search menu"><button class="chip strong" data-act="presets">Load Preset</button></div>`;
  return h;
}
function prepBody() {
  if (ui.step === 1) return `<div id="stockList">${stockList()}</div>`;
  const p = projection(), g = expectedGuests();
  return `<div class="start"><div class="pl"><div><small>Ingredient cost</small><b>${money(p.cost)}</b></div><div><small>Potential revenue</small><b>${money(p.rev)}</b></div><div class="big"><small>If everything sells</small><b>${money(p.rev - p.cost)}</b></div></div><ul class="facts"><li><b>${p.kinds}</b> menu items</li><li><b>${p.units}</b> portions</li><li><b>${p.units ? `~${g}` : '0'}</b> guests likely</li></ul>${p.units > g * 1.8 && p.units > 12 ? '<p class="tip">You have more stock than guests are likely to order. Extra portions may spoil at closing.</p>' : ''}<p class="tip goal">${ic('star')}<span>Today's stars: 1 for closing, +1 if nobody walks out (serve 8 or more), +1 for ${money(goalFor(S.day))} net profit.</span></p>${p.units && p.units < g ? '<p class="tip">You may sell out early. A bit more stock would earn more today.</p>' : ''}<p class="tip soft">Guests order from what you stocked. You prepare each dish fresh from its ingredients.</p></div>`;
}
const tierHead = (t) => { const open = t.n <= S.tier, next = t.n === S.tier + 1; return `<li class="tierhd t${t.n}"><b>${t.name}</b><small>${t.n > 1 ? `+${Math.round((t.price - 1) * 100)}% price` : 'Standard price'}</small>${open ? '' : `<button class="chip strong" data-act="tier:${t.n}" ${next && S.stars >= t.stars ? '' : 'disabled'}>${next ? `Unlock ${t.stars} ${ic('star')}` : `Needs Tier ${t.n - 1}`}</button>`}</li>`; };
function stockList() {
  const q = ui.q.trim().toLowerCase(), l = MENU.filter((m) => (q ? m.name.toLowerCase().includes(q) : m.category === ui.cat)); if (!l.length) return '<p class="empty">No menu item matches that search.</p>';
  const row = (m) => { const n = S.pantry[m.id] || 0, shut = m.tier > S.tier, d = shut || S.cash < unitCost(m) ? 'disabled' : ''; return `<li class="${shut ? 'off' : ''}">${th(m.index)}<div class="nm"><b>${m.name}</b><small>costs ${money(unitCost(m))} · sells ${money(priceOf(m))}</small></div><div class="mix" title="${m.ingredients.map((g) => INGREDIENTS[g][0]).join(', ')}">${m.ingredients.map(ing).join('')}</div>${shut && !n ? '</li>' : `<div class="stepper"><button data-act="st:${m.id}:-1" ${n ? '' : 'disabled'} aria-label="Return one ${m.name}">−</button><output>${n}</output><button data-act="st:${m.id}:1" ${d}>+1</button><button data-act="st:${m.id}:5" ${d}>+5</button><button data-act="st:${m.id}:max" ${d}>Max</button></div></li>`}`; };
  return `<ul class="list stock">${TIERS.map((t) => { const k = l.filter((m) => m.tier === t.n); return k.length ? tierHead(t) + k.map(row).join('') : ''; }).join('')}</ul>`;
}
function prepFoot() {
  const p = projection(), can = p.units > 0; if (ui.step === 1) return `<div class="mini"><span>Cost <b>${money(p.cost)}</b></span><span>Revenue <b>${money(p.rev)}</b></span></div><button class="cta" data-act="step:2" ${can ? '' : 'disabled'}>${can ? `Next: review ${p.units} ${p.units === 1 ? 'portion' : 'portions'}` : 'Stock at least 1 item'}</button>`;
  return `<button class="cta" data-act="open" ${can ? '' : 'disabled'}>${can ? 'Open Cafe' : `${ic('lock')} Stock 1 item to open`}</button>`;
}

/* ---- Tickets and the prep board ---- */
let tkSig = '';
function renderPrep() {
  const o = prep, e = $('#prep'), was = !e.hidden; e.hidden = !o; document.body.classList.toggle('prepping', !!o);
  if (o) { const m = BY_ID[o.item]; e.innerHTML = `<header>${th(m.index)}<div><b>${m.name}</b><small>Table ${o.party.table.i + 1} · ${['', '', 'Easy', 'Medium', 'Hard'][o.need.length]}</small></div><button class="round" data-act="closePrep" aria-label="Put this order aside">${ic('close')}</button></header><span class="bar"><b id="prepBar"></b></span><div class="recipe">${o.need.map((g) => `<span class="${o.got.includes(g) ? 'in' : ''}">${ing(g)}${o.got.includes(g) ? `<i>${ic('check')}</i>` : ''}</span>`).join('<em>+</em>')}</div><div class="board n${o.choices.length}">${o.choices.map((g) => `<button data-act="ing:${g}" ${o.got.includes(g) ? 'disabled' : ''}>${ing(g)}<small>${INGREDIENTS[g][0]}</small></button>`).join('')}</div>`; }
  if (was !== !!o) layout();
}
const moodCol = (f) => (f > 0.6 ? '#63C08B' : f > 0.3 ? '#F5B23D' : '#EE4B5F');
function updateTickets() {
  const l = live() ? kitchen.filter((o) => o.state !== 'ready').slice(0, 12) : [], sig = l.map((o) => `${o.no}${o.state}${o.chef || ''}${o === prep}${o.done}${o.got.length}`).join(), e = $('#tickets');
  if (sig !== tkSig) { tkSig = sig; e.hidden = !l.length; e.innerHTML = l.map((o) => `<button data-act="ticket:${o.no}" class="tk c-${BY_ID[o.item].category}${o === prep ? ' on' : ''}${o.state !== 'todo' || o.chef || o.done ? ' busy' : ''}" aria-label="Prepare ${BY_ID[o.item].name} for table ${o.party.table.i + 1}">${th(BY_ID[o.item].index)}${o.chef && o.state === 'todo' ? `<i class="who">${th(62)}</i>` : ''}<small>${o.state === 'todo' ? (o.done ? 'Next' : o.chef ? 'Anis' : `Table ${o.party.table.i + 1}`) : 'Cooking'}</small><u><s></s></u></button>`).join(''); }
  l.forEach((o, i) => { const b = e.children[i].querySelector('s'), f = o.state === 'todo' ? clamp(o.party.patience / o.party.max, 0, 1) : o.state === 'plating' ? Math.min(1, o.t) : 0; b.style.transform = `scaleX(${f.toFixed(3)})`; b.style.background = o.state === 'todo' ? moodCol(f) : '#FF66C4'; });
  if (prep) { const b = $('#prepBar'), f = clamp(prep.party.patience / prep.party.max, 0, 1); b.style.transform = `scaleX(${f.toFixed(3)})`; b.style.background = moodCol(f); }
}

/* ---- Worker perks ---- */
const segs = (key, l) => `<div class="seg" role="tablist">${l.map(([id, n]) => `<button role="tab" aria-selected="${ui[key] === id}" data-act="seg:${key}:${id}">${n}</button>`).join('')}</div>`;
const starBar = (t) => `<div class="stars"><span>${ic('star')}<b>${S.stars}</b> to spend</span><small>${t}</small></div>`;
const canPerk = (id, n) => has(id) && !has(id + n) && (n === 1 || has(id + (n - 1))) && S.stars >= PERK_COST[n - 1];
function perksBody() {
  return `${starBar('Perks unlock in order')}${STAFF_IDS.map((id) => { const p = PERKS[id], hired = has(id); return `<section class="worker n-${id}${hired ? '' : ' out'}"><header>${th(STAFF[id].icon)}<div><b>${STAFF[id].name}</b><small>${hired ? p.role : 'Hire them under Skills first'}</small></div></header><ul>${p.list.map(([name, text], i) => { const n = i + 1, own = has(id + n), prev = n === 1 || has(id + i); return `<li class="${own ? 'own' : ''}"><i>${own ? ic('check') : n}</i><div><b>${name}</b><small>${text}</small></div>${own ? '' : `<button class="chip strong" data-act="perk:${id}:${n}" ${canPerk(id, n) ? '' : 'disabled'} aria-label="Unlock ${name} for ${PERK_COST[i]} stars">${hired && prev ? `${PERK_COST[i]} ${ic('star')}` : `${ic('lock')} ${PERK_COST[i]}`}</button>`}</li>`; }).join('')}</ul></section>`; }).join('')}`;
}

/* ---- Machines, renovation, venues ---- */
function upgradeBody() {
  if (ui.up === 'machines') return `<p class="line top">Each machine improves its own dishes. Rare, then Epic, then Legendary.</p>${MACHINES.map((m, i) => { const g = S.machines[m.id] || 0, next = GRADES[g], show = Math.max(0, g - 1); return `<section class="mac ${g ? GRADES[g - 1].id : ''}"><header>${th(120 + show * 10 + i)}<div><b>${m.name}</b><div class="mix">${m.items.map((id) => `<span class="${BY_ID[id].tier > S.tier ? 'off' : ''}" title="${BY_ID[id].name}">${th(BY_ID[id].index)}</span>`).join('')}</div></div></header><ol>${GRADES.map((q, k) => `<li class="${q.id}${k < g ? ' own' : ''}${k === g - 1 ? ' now' : ''}"><b>${k < g ? ic('check') : ''}${q.name}</b><small>${FX_TEXT[m.fx](m.v[k])}</small></li>`).join('')}</ol>${next ? `<button class="buy2 ${next.id}" data-act="mac:${m.id}" ${S.cash >= m.cost[g] ? '' : 'disabled'}>${g ? 'Upgrade to' : 'Buy'} ${next.name} · ${money(m.cost[g])}</button>` : '<p class="maxed">Fully upgraded</p>'}</section>`; }).join('')}`;
  if (ui.up === 'reno') return LEVELS.map((l, i) => `<section class="place ${i <= S.level ? 'own' : ''}"><div><b>${l.name}</b><small>${l.text}</small><small>${l.tables} tables · ${i ? `+${Math.round((l.guests - 1) * 100)}% guests · ` : ''}${l.ovens} dishes cook at once</small>${i ? `<small>Anis cooks ${Math.round((l.kitchen - 1) * 100)}% faster · guests wait ${l.wait}s longer</small>` : ''}</div>${i === S.level ? '<span class="owned">You are here</span>' : i < S.level ? `<span class="owned">${ic('check')}</span>` : i === S.level + 1 ? `<button class="cta sm" data-act="reno:${i}" ${S.cash >= l.cost ? '' : 'disabled'}>${money(l.cost).replace('.00', '')}</button>` : `<span class="lockd">${ic('lock')} ${money(l.cost).replace('.00', '')}</span>`}${i === S.level + 1 && S.cash < l.cost ? `<div class="pb"><i style="transform:scaleX(${(S.cash / l.cost).toFixed(3)})"></i></div>` : ''}</section>`).join('');
  if (ui.up === 'deco') return starBar('Switch any time once unlocked') + DECOS.map((d) => { const own = S.decos.includes(d.id); return `<section class="place deco ${own ? 'own' : ''}"><span class="chips">${d.chips.map((c) => `<i style="background:${c}"></i>`).join('')}</span><div><b>${d.name}</b><small>${d.text}</small></div>${S.deco === d.id ? '<span class="owned">In use</span>' : `<button class="cta sm" data-act="deco:${d.id}" ${own || S.stars >= d.stars ? '' : 'disabled'}>${own ? 'Use' : `${d.stars} ${ic('star')}`}</button>`}</section>`; }).join('');
  if (ui.up === 'music') return `<section class="place juke ${S.jukebox ? 'own' : ''}"><span class="disc">${ic('note')}</span><div><b>Jukebox</b><small>${S.jukebox ? 'Standing by the kitchen. Pick any song you own' : 'Lets you change the music. Songs are sold separately'}</small></div>${S.jukebox ? '<span class="owned">Installed</span>' : `<button class="cta sm" data-act="juke" ${S.cash >= JUKE_COST ? '' : 'disabled'}>${rm(JUKE_COST)}</button>`}${!S.jukebox && S.cash < JUKE_COST ? `<div class="pb"><i style="transform:scaleX(${(S.cash / JUKE_COST).toFixed(3)})"></i></div>` : ''}</section>${TRACKS.slice(1).map(([id, n, t]) => `<section class="place song ${canPlay(id) ? 'own' : ''}"><div><b>${n}</b><small>${t}</small></div>${canPlay(id) ? (S.music === id ? '<span class="owned">Playing</span>' : `<button class="cta sm" data-act="music:${id}">Play</button>`) : S.jukebox ? `<button class="cta sm" data-act="song:${id}" ${S.cash >= SONG_COST ? '' : 'disabled'}>${rm(SONG_COST)}</button>` : `<span class="lockd">${ic('lock')} ${rm(SONG_COST)}</span>`}</section>`).join('')}`;
  return starBar('Move any time once unlocked') + VENUES.map((v, i) => { const own = S.venues.includes(v.id), prev = !i || S.venues.includes(VENUES[i - 1].id); return `<section class="place venue v-${v.id} ${own ? 'own' : ''}"><div><b>${v.name}</b><small>${v.text}</small></div>${S.venue === v.id ? '<span class="owned">You are here</span>' : own ? `<button class="cta sm" data-act="venue:${v.id}">Move here</button>` : prev ? `<button class="cta sm" data-act="venue:${v.id}" ${S.stars >= v.stars ? '' : 'disabled'}>${v.stars} ${ic('star')}</button>` : `<span class="lockd">${ic('lock')} ${v.stars} stars</span>`}</section>`; }).join('');
}
function reveal(text) { save(); buildWorld(); syncStaff(); showSheet(false); view.px = undefined; renderSheet(true); sfx('fanfare'); toastSmall(text); for (let i = 0; i < 6; i++) puff(rand(X0 + 1, X1 - 1), 1.5, rand(Z0 + 1, Z1 - 1), pick(['#FFD65C', '#FF8DB8', '#FFFFFF']), 8, 2, 1.5); }

/* ---- Skills & trophies ---- */
const canBuy = (b, i) => S.stars >= skillCost(b.nodes[i][0], i) && !has(b.nodes[i][0]) && (i === 0 || has(b.nodes[i - 1][0]));
function skillsBody() {
  const sel = ui.node, B = sel && SKILLS.find((b) => b.nodes.some((n) => n[0] === sel)), i = B ? B.nodes.findIndex((n) => n[0] === sel) : -1, n = B && B.nodes[i];
  const own = n && has(n[0]), ok = n && canBuy(B, i);
  return `${starBar('Earn 1 to 3 each day, plus trophies')}<div class="tree">${SKILLS.map((b) => `<section class="${b.tone}"><h3>${b.name}</h3>${b.nodes.map((k, j) => `<button class="node ${has(k[0]) ? 'own' : canBuy(b, j) ? 'can' : j && !has(b.nodes[j - 1][0]) ? 'locked' : ''}" data-act="node:${k[0]}" aria-pressed="${sel === k[0]}"><span>${ic(k[3])}${has(k[0]) ? `<i>${ic('check')}</i>` : `<em>${skillCost(k[0], j)}${ic('star')}</em>`}</span><small>${k[1]}</small></button>`).join('')}</section>`).join('')}</div>
  <div class="detail">${n ? `<div><b>${n[1]}</b><p>${n[2]}</p></div>${own ? '<span class="owned">Unlocked</span>' : `<button class="cta sm" data-act="buy:${n[0]}" ${ok ? '' : 'disabled'}>${ok ? `Unlock for ${skillCost(n[0], i)} ${ic('star')}` : i && !has(B.nodes[i - 1][0]) ? `Needs ${B.nodes[i - 1][1]}` : `Need ${skillCost(n[0], i)} stars`}</button>`}` : '<p>Tap a skill to see what it does.</p>'}</div>`;
}
const cardOf = (id) => CARDS.find((c) => c.id === id), num = (n) => Math.floor(n).toLocaleString('en');
function trophyBody() {
  const c = trophyFacts(), total = ACH.reduce((n, a) => n + a.stars, 0), got = ACH.filter((a) => S.ach.includes(a.id)).reduce((n, a) => n + a.stars, 0);
  return `<p class="count"><b>${S.ach.length}</b> of ${ACH.length} trophies<span>${ic('star')}${got} of ${total}</span></p>
  <h3 class="tier">Portraits</h3><div class="cards">${CARDS.map((k) => { const own = S.ach.includes(k.trophy); return `<button class="pic ${own ? 'own' : ''}" data-act="card:${k.id}" aria-label="See the portrait of ${k.name}"><img src="${k.img}" alt="" style="object-position:${k.focus}"><span>${ic(own ? 'check' : 'lock')}${k.name}</span></button>`; }).join('')}</div>
  ${Object.keys(STAR_PAY).map((t) => { const l = ACH.filter((a) => a.tier === t); return `<h3 class="tier">${t}<small>${l.filter((a) => S.ach.includes(a.id)).length} of ${l.length} · ${STAR_PAY[t]} ${STAR_PAY[t] > 1 ? 'stars' : 'star'} each</small></h3><ul class="troph">${l.map((a) => { const own = S.ach.includes(a.id), v = !own && a.goal > 1 ? Math.min(a.goal, a.get(c)) : -1; return `<li class="${own ? 'got' : ''}"><span class="medal ${own ? t : ''}">${ic(own ? a.icon : 'lock')}</span><div><b>${a.name}</b><small>${a.text}</small>${v >= 0 ? `<div class="pb"><i style="transform:scaleX(${Math.max(0, v / a.goal).toFixed(3)})"></i></div><small class="of">${num(Math.max(0, v))} of ${num(a.goal)}</small>` : ''}</div><span class="rw">${own ? ic('check') : `+${a.stars}${ic('star')}`}</span></li>`; }).join('')}</ul>`; }).join('')}`;
}
function showCard(id) { // the portrait can be seen before it is unlocked
  const k = cardOf(id), a = ACH.find((x) => x.id === k.trophy), own = S.ach.includes(a.id), v = a.get ? Math.min(a.goal, a.get(trophyFacts())) : -1, t = a.text.split('. ')[0];
  modal(`<img class="portrait" src="${k.img}" alt="Portrait of ${k.name}" style="object-position:${k.focus}"><h2>${k.name}</h2><p class="line"><b>${k.perk}</b>, permanently. ${own ? 'This bonus is active.' : `Unlock it with the ${a.name} trophy: ${t[0].toLowerCase()}${t.slice(1)}.`}</p>${own || v < 0 ? '' : `<div class="pb"><i style="transform:scaleX(${(v / a.goal).toFixed(3)})"></i></div><p class="line">${num(v)} of ${num(a.goal)} so far</p>`}`, 'piccard', mode === 'prep' ? 'close' : 'trophies');
}

/* ---- Modals ---- */
/* Every pop-up keeps an X in its top corner while it scrolls. `x` is what the X does. */
function modal(html, cls = '', x = 'close') { $('#modalCard').className = `card ${cls}`; $('#modalCard').innerHTML = `<div class="xbar"><button class="x" data-act="${x}" aria-label="Close">${ic('close')}</button></div>${html}`; $('#modal').hidden = false; $('#modalCard').scrollTop = 0; }
function closeModal() { $('#modal').hidden = true; save(); if (mode === 'open' || mode === 'closing') paused = false; }
const TRACKS = [['off', 'Off'], ['pop', 'Cafe pop', 'Bright and bouncy'], ['musical', 'Musical', 'A swinging show tune'], ['classical', 'Classical', 'Bach and Pachelbel'], ['jazz', 'Malay jazz', 'Clarinet, brushes and a walking bass'], ['rock', 'Rock ballad', 'Slow picking, big guitar chorus']], JUKE_COST = 3500, SONG_COST = 500;
const canPlay = (id) => id === 'off' || id === 'pop' || (S.jukebox && S.songs.includes(id)), rm = (n) => money(n).replace('.00', '');
function settings() { const live = mode === 'open' || mode === 'closing'; modal(`<h2>${live ? 'Paused' : 'Settings'}</h2><h3>Music</h3><div class="seg music">${TRACKS.filter(([id]) => canPlay(id)).map(([id, n]) => `<button aria-pressed="${S.music === id}" data-act="music:${id}">${n}</button>`).join('')}</div>${TRACKS.every(([id]) => canPlay(id)) ? '' : mode === 'prep' ? `<button class="btn jk" data-act="shop:music">${ic('note')} ${S.jukebox ? 'Get more songs' : 'Get the jukebox for more music'}</button>` : `<p class="line">${S.jukebox ? 'More songs are' : 'The jukebox is'} sold in the morning, under Upgrades.</p>`}<label class="vol">Volume<input id="vol" type="range" min="0" max="1" step="0.05" value="${S.vol}"></label><div class="stack">${live ? '<button class="cta" data-act="close">Resume</button>' : ''}<button class="btn" data-act="mute">Sound effects: ${S.mute ? 'off' : 'on'}</button><button class="btn" data-act="trophies">Trophies</button><button class="btn" data-act="help">How to play</button><button class="btn" data-act="exit">Exit to main menu</button><button class="btn danger" data-act="reset">Reset Save</button></div>`); }
/* ---- Bonus slot machine ---- unlocked in Kitchen Craft; one spin on a three-star day.
 * [chance, multiplier, symbol]. Whatever is left over wins nothing. */
const SPIN = [[0.05, 5, 'star'], [0.15, 2, 'cup'], [0.35, 1.5, 'cake']], SYM = { star: () => ic('star'), cup: () => th(BY_ID['iced-coffee'].index), cake: () => th(BY_ID['strawberry-cupcake'].index), donut: () => th(BY_ID['sprinkle-donut'].index) };
let spinT = 0;
function renderSpin(roll) {
  const e = $('#spin'), s = D && D.spin; if (!e || !s) return; const faces = roll || s.faces || ['star', 'cup', 'cake'];
  e.className = `slotm${s.on ? ' on' : ''}${s.done && s.x ? ' win' : ''}`; e.innerHTML = `<b>${ic('slot')} Bonus spin</b><div class="reels">${faces.map((f) => `<span class="f-${f}">${SYM[f]()}</span>`).join('')}</div>${s.done ? `<p>${s.x ? `<b>${s.x}× sales!</b> +${money(s.bonus)} bonus` : 'No match this time. Better luck tomorrow'}</p>` : `<button class="cta" data-act="spin" ${s.on ? 'disabled' : ''}>${s.on ? 'Spinning…' : 'Spin'}</button>`}<small>${SPIN.map(([p, x, f]) => `<span class="f-${f}">${SYM[f]()}</span>${x}× ${Math.round(p * 100)}%`).reverse().join(' ')}</small>`;
}
function spin() {
  const s = D && D.spin; if (!s || s.on || s.done) return; let r = Math.random(), hit = SPIN.find(([p]) => (r -= p) < 0); const K = Object.keys(SYM);
  if (hit) { s.x = hit[1]; s.faces = [hit[2], hit[2], hit[2]]; s.bonus = round2(D.rev * (s.x - 1)); S.cash = round2(S.cash + s.bonus); S.life.rev = round2(S.life.rev + s.bonus); save(); } // paid straight away, so closing the app cannot lose it
  else { const a = pick(K); s.faces = [a, a, pick(K.filter((k) => k !== a))]; if (Math.random() < 0.5) s.faces.reverse(); }
  s.on = true; let n = 0; clearInterval(spinT); const me = D; spinT = setInterval(() => { if (D !== me) return clearInterval(spinT); n++; const fix = n > 22 ? 3 : n > 16 ? 2 : n > 10 ? 1 : 0; if (n % 2) sfx('tap'); if (fix === 3) { clearInterval(spinT); s.on = false; s.done = true; renderSpin(); sfx(s.x ? 'fanfare' : 'sad'); } else renderSpin(s.faces.map((f, i) => (i < fix ? f : pick(K)))); }, 85); renderSpin(s.faces.map(() => pick(K)));
}
function showSummary() {
  const top = Object.entries(D.sold).sort((a, b) => b[1] - a[1] || (D.byItem[b[0]] || 0) - (D.byItem[a[0]] || 0)).slice(0, 3), row = (n, v, c = '') => `<tr class="${c}"><th>${n}</th><td>${v}</td></tr>`;
  modal(`<header class="sumhead"><img src="./assets/zatil-face.jpg" alt="" width="64" height="64"><div><small>Day ${S.day - 1} closing report</small><h2>${D.net >= 0 ? (D.walk ? 'A good day' : 'A lovely day') : 'A slow day'}</h2></div></header>
  <p class="line">${D.served} guests served, ${D.walk ? `${D.walk} walked out` : 'nobody walked out'}. ${D.perfect} perfect ${D.perfect === 1 ? 'dish' : 'dishes'}. Best combo: ${D.bestCombo}.</p>
  <table class="pnl">${row('Sales', money(D.rev))}${row('Tips', money(D.tips))}${row('Ingredients used', money(-D.cogs))}${row(`Spoilage <small>${D.spoilN} of ${D.unsold} unsold</small>`, money(-D.spoil))}${row('Net profit', money(D.net), `net ${D.net < 0 ? 'neg' : ''}`)}</table>
  ${top.length ? `<h3>Top sellers</h3><ul class="tops">${top.map(([id, n]) => `<li>${th(BY_ID[id].index)}<b>${BY_ID[id].name}</b><span>${n} sold</span></li>`).join('')}</ul>` : ''}
  <div class="earned">${ic('star')}<b>+${D.stars}</b> ${D.stars === 1 ? 'star' : 'stars'} earned<ul class="why"><li class="on">Closed the day</li><li class="${D.clean ? 'on' : ''}">Nobody walked out, 8+ served</li><li class="${D.hit ? 'on' : ''}">Net profit of ${money(D.goal)}</li></ul>${D.awards.length ? `<small>${D.awards.map((a) => ACH.find((x) => x.id === a).name).join(', ')}</small>` : ''}</div>
  ${D.spin ? '<div id="spin"></div>' : ''}${D.kept ? `<p class="line">${D.kept} unsold ${D.kept === 1 ? 'portion' : 'portions'} kept fresh for tomorrow.</p>` : ''}<button class="cta" data-act="morning">Next morning</button><button class="btn gap" data-act="menu">Exit to main menu</button>`, 'summary', 'morning');
}
const HELP = '<h2>How to play</h2><ol class="help"><li><b>Stock ingredients</b> in the morning, then open the cafe.</li><li>Guests order. Tap an <b>order ticket</b> to prepare it.</li><li>Tap the <b>ingredients in the recipe</b>: 2 for easy dishes, 3 for medium, 4 for hard. No mistakes earns a bigger tip.</li><li>When it has cooked, tap the <b>counter</b> to collect it, then the <b>glowing table</b> to serve.</li><li>Clear dirty tables and drop plates at the <b>dish station</b>.</li><li>Every table fully served grows your <b>combo</b> and tips. A walk-out or a wrong ingredient breaks it.</li><li>Spend <b>stars</b> on dish tiers, skills, worker perks and venues, and <b>cash</b> on machines, renovations and music.</li><li>If <b>Aidid</b> shows an <b>Idle</b> sign, tap him. He works again once Zatil is close.</li></ol><p class="line">Pinch to zoom and drag to look around, also in the morning and while preparing. On a keyboard: WASD to walk, E to interact, 1 to 8 for ingredients.</p><button class="cta" data-act="close">Got it</button>';

/* ---- Actions ---- */
function act(a) {
  const [k, v, w] = a.split(':');
  switch (k) {
    case 'enter': audio(); music.play(S.music); setTimeout(() => { if (mode !== 'enter') opener.pause(); }, 700); document.body.classList.add('entered'); toPrep(); sfx('open'); break;
    case 'tab': ui.tab = v; showSheet(true); renderSheet(true); break;
    case 'seg': ui[v] = w; renderSheet(true); break;
    case 'tier': { const t = TIERS[+v - 1]; if (S.tier === t.n - 1 && S.stars >= t.stars) { S.stars -= t.stars; S.tier = t.n; save(); sfx('fanfare'); toastSmall(`${t.name} dishes unlocked`); renderSheet(); } break; }
    case 'perk': if (canPerk(v, +w)) { S.stars -= PERK_COST[w - 1]; S.skills.push(v + w); save(); sfx('fanfare'); toastSmall(`${STAFF[v].name} learned ${PERKS[v].list[w - 1][0]}`); renderSheet(); } break;
    case 'mac': { const m = MACHINES.find((x) => x.id === v), n = S.machines[v] || 0; if (n < 3 && S.cash >= m.cost[n]) { S.cash = round2(S.cash - m.cost[n]); S.machines[v] = n + 1; save(); buildMachines(); sfx('fanfare'); toastSmall(`${GRADES[n].name} ${m.name} installed`); renderSheet(); } break; }
    case 'reno': { const l = LEVELS[+v]; if (mode === 'prep' && +v === S.level + 1 && S.cash >= l.cost) modal(`<h2>Renovate to ${l.name}?</h2><p class="line">${l.text}. This costs ${money(l.cost)} and leaves you with ${money(S.cash - l.cost)}.</p><div class="stack"><button class="cta" data-act="renoYes:${v}">Renovate</button><button class="btn" data-act="close">Not yet</button></div>`); break; }
    case 'renoYes': { const l = LEVELS[+v]; if (mode === 'prep' && +v === S.level + 1 && S.cash >= l.cost) { S.cash = round2(S.cash - l.cost); S.level = +v; closeModal(); reveal(`Welcome to your ${l.name}`); } break; }
    case 'venue': { const x = VENUES.find((q) => q.id === v), i = VENUES.indexOf(x); if (mode !== 'prep' || S.venue === v) break; if (!S.venues.includes(v)) { if (S.stars < x.stars || !S.venues.includes(VENUES[i - 1].id)) break; S.stars -= x.stars; S.venues.push(v); } S.venue = v; reveal(`Now open: ${x.name}`); break; }
    case 'step': ui.step = +v; ui.q = ''; renderSheet(true); break;
    case 'cat': ui.cat = v; ui.q = ''; renderSheet(true); break;
    case 'st': { if (w === '-1') sellStock(v, 1); else { const h = S.pantry[v] || 0; buyStock(v, w === 'max' ? Math.max(1, 20 - h) : +w); } sfx('tap'); save(); renderSheet(); break; }
    case 'presets': modal(`<h2>Load Preset</h2><p class="line">Tops up your ingredients, as far as your cash allows.</p><div class="stack"><button class="btn" data-act="preset:starter">Starter mix <small>6 items ×4</small></button><button class="btn" data-act="preset:picks">Zatil's picks <small>${ZATIL_PICKS.filter((id) => BY_ID[id].tier <= S.tier).length} items ×4</small></button><button class="btn" data-act="preset:one">Full menu <small>${MENU.filter((m) => m.tier <= S.tier).length} items ×1</small></button><button class="btn" data-act="preset:last" ${S.lastStock ? '' : 'disabled'}>Same as last time</button><button class="btn" data-act="preset:none">Return everything</button><button class="cta" data-act="close">Cancel</button></div>`); break;
    case 'preset': {
      if (v === 'none') for (const id of Object.keys(S.pantry)) sellStock(id, 999); else { const want = v === 'last' ? S.lastStock : Object.fromEntries((v === 'starter' ? STARTER_MIX : v === 'picks' ? ZATIL_PICKS : MENU.map((m) => m.id)).map((id) => [id, v === 'one' ? 1 : 4])); let short = false; for (const id in want) { if (BY_ID[id].tier > S.tier) continue; const n = want[id] - (S.pantry[id] || 0); if (n > 0 && buyStock(id, n) < n) short = true; } toastSmall(short ? 'Cash ran short, so some items were skipped' : `${stockTotal()} portions in stock`); }
      sfx('pop'); save(); closeModal(); renderSheet(); break; }
    case 'ticket': startPrep(kitchen.find((o) => o.no === +v)); break;
    case 'ing': addIngredient(v); break;
    case 'closePrep': closePrep(); break;
    case 'shop': closeModal(); ui.tab = 'up'; ui.up = v; showSheet(true); renderSheet(true); break;
    case 'juke': if (mode === 'prep' && !S.jukebox && S.cash >= JUKE_COST) { S.cash = round2(S.cash - JUKE_COST); S.jukebox = true; reveal('Your jukebox is in. Now pick some songs'); } break;
    case 'song': if (mode === 'prep' && S.jukebox && !S.songs.includes(v) && SONGS[v] && S.cash >= SONG_COST) { S.cash = round2(S.cash - SONG_COST); S.songs.push(v); S.music = v; save(); music.play(v); sfx('fanfare'); toastSmall(`${TRACKS.find((t) => t[0] === v)[1]} added to the jukebox`); renderSheet(); } break;
    case 'deco': { const x = DECOS.find((q) => q.id === v); if (mode !== 'prep' || !x || S.deco === v) break; if (!S.decos.includes(v)) { if (S.stars < x.stars) break; S.stars -= x.stars; S.decos.push(v); } S.deco = v; reveal(`New look: ${x.name}`); break; }
    case 'spin': spin(); break;
    case 'zoom': view.user = v === 'in' ? zoomTo(1.35) : v === 'out' ? zoomTo(1 / 1.35) : 1; if (v === 'fit') view.pu = view.pv = 0; break;
    case 'music': if (!canPlay(v)) break; S.music = v; save(); music.play(v); $('#modal').hidden ? renderSheet() : settings(); break;
    case 'exit': if (live()) modal('<h2>Leave during service?</h2><p class="line">Today starts again from this morning. Trophies and stars you earned are kept.</p><div class="stack"><button class="cta" data-act="close">Keep serving</button><button class="btn" data-act="menu">Exit to main menu</button></div>'); else toMenu(); break;
    case 'menu': toMenu(); break;
    case 'open': openCafe(); break;
    case 'node': ui.node = v; renderSheet(); $('.detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break;
    case 'buy': { const b = SKILLS.find((q) => q.nodes.some((n) => n[0] === v)), i = b.nodes.findIndex((n) => n[0] === v); if (canBuy(b, i)) { S.stars -= skillCost(v, i); S.skills.push(v); save(); syncStaff(); sfx('fanfare'); renderSheet(); } break; }
    case 'pause': paused = mode === 'open' || mode === 'closing'; settings(); break;
    case 'close': closeModal(); break;
    case 'mute': S.mute = !S.mute; save(); settings(); break;
    case 'card': showCard(v); break;
    case 'help': modal(HELP); break;
    case 'trophies': modal(`<h2>Trophies</h2>${trophyBody()}`); break;
    case 'reset': modal('<h2>Reset your save?</h2><p class="line">This erases your cash, days, skills and trophies on this device. It cannot be undone.</p><div class="stack"><button class="btn danger" data-act="resetYes">Erase everything</button><button class="cta" data-act="close">Keep my cafe</button></div>'); break;
    case 'resetYes': snap = null; try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } location.reload(); break;
    case 'morning': closeModal(); toPrep(); break;
    case 'peek': showSheet(!document.body.classList.contains('sheet-up')); break;
    case 'wake': if (loitering()) queueTarget({ kind: 'aidid' }); break;
    case 'go': v === 'counter' ? tapCounter() : queueTarget({ kind: v }); break;
    case 'view': view.user = view.user * view.base > 1.05 ? 1 / view.base : 1; view.pu = view.pv = 0; break;
  }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { audio(); act(b.dataset.act); if (mode === 'prep') checkTrophies(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'search') { ui.q = e.target.value; $('#stockList').innerHTML = stockList(); } if (e.target.id === 'vol') { S.vol = +e.target.value; music.volume(); } });
function toPrep() { mode = 'prep'; D = null; ui.tab = 'prep'; ui.step = 1; view.user = 1; view.pu = view.pv = 0; setBody(); rescue(); renderSheet(true); showSheet(true); if (S.day === 1 && !S.seen) { S.seen = true; save(); modal(HELP); } else if (S.gift) { delete S.gift; save(); modal('<h2>The cafe has grown</h2><p class="line">Dishes now come in three tiers, and your team can learn perks. Here are <b>8 stars</b>, enough to reopen Tier 2 and Tier 3 straight away.</p><button class="cta" data-act="close">Thank you</button>'); } }

function refreshCase() { // the glass case shows real items from today's stock
  counterCase.clear(); const src = D && mode !== 'summary' ? D.live : S.pantry, l = MENU.filter((m) => src[m.id] > 0 && m.category === 'Baked').slice(0, 6); l.forEach((m, i) => { const d = makeDish(m.id); d.scale.setScalar(0.62); d.position.set(-0.4 + (i % 3) * 0.4, i < 3 ? 0.03 : 0.34, 0.02); counterCase.add(d); });
}

/* ---- Main loop ---- */
const sunC = [new THREE.Color('#FFE0BA'), new THREE.Color('#FFF3E0'), new THREE.Color('#FF9E6E')], tmpC = new THREE.Color(), dummy = new THREE.Object3D(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function ambience(dt, now) {
  const t = D ? 1 - D.t / DAY_LEN : 0.12, dusk = clamp((t - 0.62) / 0.38, 0, 1); t < 0.5 ? tmpC.lerpColors(sunC[0], sunC[1], t * 2) : tmpC.lerpColors(sunC[1], sunC[2], clamp((t - 0.5) * 2, 0, 1)); sun.color.lerp(tmpC, 0.05); sun.intensity = lerp(2.4, 1.55, dusk); hemi.intensity = lerp(2.0, 1.5, dusk); lamps.forEach((l) => { l.intensity = lerp(2, 11, dusk); }); GLOW.emissiveIntensity = lerp(0.42, 0.95, dusk); $('#dusk').style.opacity = dusk.toFixed(2);
  if (!calm) clouds.forEach((c) => { c.position.y = c.userData.y + Math.sin(now * 0.9 + c.userData.ph) * 0.07; c.rotation.y = Math.sin(now * 0.4 + c.userData.ph) * 0.12; }); if (!calm) env.children.forEach((c) => { const u = c.userData; if (u.drift) c.position.x = Math.sin(now * 0.12 + u.drift) * 0.8; if (u.tide) { c.position.y = Math.sin(now * 0.8) * 0.035; } if (u.car) { const q = (now * u.car.v + u.car.o) % u.car.len; c.position.x = u.car.v > 0 ? u.car.a + q : u.car.a + u.car.len + q; } });
  petals.d.forEach((p, i) => { p.y -= p.v * dt; p.x += (Math.sin(now + p.t) * 0.25 + 0.12) * dt; p.z += Math.cos(now * 0.8 + p.t) * 0.25 * dt; if (p.y < 0.02) { p.hold = (p.hold || 0) + dt; p.y = 0.02; if (p.hold > 2.5) { p.hold = 0; resetPetal(p); } } dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.y > 0.03 ? now * 1.4 + p.t : -H, p.r, p.y > 0.03 ? now + p.t : 0); dummy.scale.setScalar(p.s); dummy.updateMatrix(); petals.mesh.setMatrixAt(i, dummy.matrix); }); petals.mesh.instanceMatrix.needsUpdate = true;
  puffs.d.forEach((d, i) => { if (d.life > 0) { d.life -= dt; d.p.addScaledVector(d.v, dt); d.v.y -= 1.2 * dt; } dummy.position.copy(d.p); dummy.rotation.set(d.life * 4, i, 0); dummy.scale.setScalar(d.life > 0 ? d.s * Math.sin(Math.min(1, d.life / d.max) * PI) : 0); dummy.updateMatrix(); puffs.mesh.setMatrixAt(i, dummy.matrix); }); puffs.mesh.instanceMatrix.needsUpdate = true;
  const zx = zatil.pos.x - TREE.x, zz = zatil.pos.z - TREE.z, behind = Math.abs(zx - zz) < 2.0 && zx + zz < -1.6 && zx + zz > -7; foliage.material.opacity = lerp(foliage.material.opacity, behind && mode !== 'prep' ? 0.38 : 1, Math.min(1, dt * 6)); if (!calm) foliage.rotation.y = Math.sin(now * 0.5) * 0.02;
}
let lastT = 0;
function frame(ms) { requestAnimationFrame(frame); const now = ms / 1000, dt = Math.min(0.05, now - lastT || 0.016); lastT = now; if (mode === 'enter') return; if (!paused) simulate(dt); draw(dt, now); }
function draw(dt, now) { ambience(paused ? 0 : dt, now); updateRings(); updateCamera(dt); updateBubbles(); updateTags(); updateTickets(); updateHud(); renderer.render(scene, camera); }

/* ---- Start ---- */
buildPuffs(); buildRings(); buildAtlas(); buildWorld();
zatil = new Agent(makePerson(LOOKS.zatil), -0.75, -1.75, 3.1); zatil.name = 'Zatil'; zatil.cap = 2; zatil.want = 0.8; zatil.addTray(); syncStaff();
$('#viewBtn').innerHTML = $('#zFit').innerHTML = ic('view'); $('#zIn').innerHTML = ic('plus'); $('#zOut').innerHTML = ic('minus'); $('#sheetX').innerHTML = ic('close'); $('#goCounterI').innerHTML = ic('tray'); $('#goSinkI').innerHTML = ic('plate');
setBody(); updateCamera(0, true); renderer.compile(scene, camera);
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
function enterLabel() { $('#enterBtn').textContent = S.day > 1 ? `Continue Day ${S.day}` : 'Enter the cafe'; }
{ // enter screen is ready
  $('#enterBtn').disabled = false; enterLabel();
}
requestAnimationFrame(frame);
if (DEV) window.BBZ = { get S() { return S; }, get D() { return D; }, get mode() { return mode; }, get zatil() { return zatil; }, get kitchen() { return kitchen; }, get parties() { return parties; }, get prep() { return prep; }, startPrep, addIngredient, todo, music, get tasks() { return tasks; }, get task() { return task; }, set paused(v) { paused = v; }, TABLES, agents, staff, buildWorld, LEVELS, VENUES, MACHINES, act, queueTarget, checkTrophies, ACH, simulate, draw, save, cats, spawnParty, pay, spin, renderSpin, SPIN, get TINT() { return TINT; }, syncStaff, renderSheet, findPath, blocked, renderer, view, toScreen };
