/* Opening screen animation: items on a cake stand that spin around a vertical axis and morph
 * into one another, forever. Plain SVG and one requestAnimationFrame loop, no libraries.
 *
 *   const opener = createOpener(document.querySelector('#hero'), { hold: 2 });
 *   opener.play();  opener.pause();  opener.show(3);
 *
 * The SVG has no background of its own. The page behind it can use the CSS variable --glow,
 * which follows the colour of the item on show.
 */
import { ITEMS, ellipse } from './openerItems.js';

/* ============ Easy things to change ============ */
export const SETTINGS = {
  hold: 1.65,          // seconds each item stays on show
  turn: 0.95,          // seconds one spin takes (hold + turn = 2.6s per item)
  ease: [0.5, -0.3, 0.22, 1.4], // cubic-bezier for the spin: winds up, then overshoots and settles
  bob: 6, sway: 1.3, bobSpeed: 2.1, // idle floating: pixels, degrees, speed
  hop: 24,             // how high an item jumps while it spins
  depth: 26,           // thickness of the fake 3D side
  tilt: 0.1,           // perspective shift during the spin
  points: 88,          // detail of the morphing outlines
  items: ITEMS,        // pass your own list to replace the artwork
};

/* ============ Maths ============ */
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/* Same curve as CSS cubic-bezier(x1, y1, x2, y2) */
function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; at(x1, x2, m) < x ? lo = m : hi = m; } return at(y1, y2, (lo + hi) / 2); };
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t, dark = 0) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t) * (1 - dark))).join()})`;

/* ============ Morphing ============
 * Every outline is resampled to the same number of points, all running clockwise and starting at
 * the top, so any shape can blend into any other simply by moving point to point. */
function sampler(svg, count) {
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.append(probe);
  return {
    sample(d) {
      probe.setAttribute('d', d); const len = probe.getTotalLength(); let pts = [];
      for (let i = 0; i < count; i++) { const p = probe.getPointAtLength(len * i / count); pts.push([p.x, p.y]); }
      const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % count]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (area < 0) pts.reverse();
      const mid = pts.reduce((s, p) => s + p[0], 0) / count, top = Math.min(...pts.map((p) => p[1])), size = Math.max(...pts.map((p) => p[1])) - top;
      let best = 0, score = Infinity; pts.forEach((p, i) => { const s = Math.abs(p[0] - mid) + (p[1] - top) * 2 + (p[1] > top + size / 2 ? 1e4 : 0); if (s < score) { score = s; best = i; } });
      pts = [...pts.slice(best), ...pts.slice(0, best)]; return new Float32Array(pts.flat());
    },
    done() { probe.remove(); },
  };
}
const blend = (a, b, t) => { let d = ''; for (let i = 0; i < a.length; i += 2) d += `${i ? 'L' : 'M'}${(a[i] + (b[i] - a[i]) * t).toFixed(1)} ${(a[i + 1] + (b[i + 1] - a[i + 1]) * t).toFixed(1)}`; return `${d}Z`; };

/* ============ Fixed artwork: the stand and the little effects ============ */
const RIM = 18; // scallops around the stand
const STAND = `<g class="op-stand"><ellipse class="op-floor" cx="0" cy="248" rx="128" ry="15"/>
  <path d="M-22 150Q-12 196-58 228Q-74 244 0 246Q74 244 58 228Q12 196 22 150Z" fill="#F48AB6"/><path d="M4 150H22Q12 196 58 228Q74 244 4 246Q30 200 4 150Z" fill="#D9608F" opacity=".55"/><ellipse cx="0" cy="196" rx="19" ry="8" fill="#FFD0E2"/>
  <ellipse cx="0" cy="138" rx="166" ry="30" fill="#E2709F"/><g class="op-rim"></g><ellipse cx="0" cy="126" rx="168" ry="30" fill="#FFB3D0"/><ellipse cx="0" cy="123" rx="158" ry="26" fill="#FFE3EE"/><ellipse class="op-shadow" cx="0" cy="124" rx="112" ry="16" fill="#C4557F" opacity=".3"/><path d="M-140 118Q-118 104-74 100" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/></g>`;
const star = (x, y, s, d) => `<path class="op-star" style="animation-delay:${d}s" d="M${x} ${y - s}Q${x + s * 0.16} ${y - s * 0.16} ${x + s} ${y}Q${x + s * 0.16} ${y + s * 0.16} ${x} ${y + s}Q${x - s * 0.16} ${y + s * 0.16} ${x - s} ${y}Q${x - s * 0.16} ${y - s * 0.16} ${x} ${y - s}Z"/>`;
const FX = {
  steam: [-44, 0, 44].map((x, i) => `<path class="op-steam" style="animation-delay:${-i * 0.9}s" d="M${x} -${88 + (i % 2) * 14}q-16-18 0-34t0-34"/>`).join(''),
  crumbs: [[-150, 40], [-138, -34], [150, 20], [136, -52], [-116, -84], [160, 70]].map(([x, y], i) => `<path class="op-crumb" style="animation-delay:${-i * 0.55}s" d="M${x - 5} ${y}l4-6 7 2 2 6-6 5z" fill="${['#E5A862', '#B9743A', '#F6D08F'][i % 3]}"/>`).join(''),
  sparkle: star(-146, -84, 15, 0) + star(150, -58, 19, -0.7) + star(128, 54, 11, -1.3) + star(-152, 34, 10, -1.8) + star(98, -142, 10, -0.4),
  drops: [[-118, -20], [122, 10], [-110, 54], [112, 70]].map(([x, y], i) => `<path class="op-drop" style="animation-delay:${-i * 0.6}s" d="M${x} ${y - 11}Q${x + 10} ${y + 3} ${x} ${y + 9}Q${x - 10} ${y + 3} ${x} ${y - 11}Z"/>`).join(''),
};

/* ============ The animation ============ */
let made = 0; // keeps ids unique when a page has several openers
export function createOpener(host, options = {}) {
  const o = { ...SETTINGS, ...options }, ease = cubicBezier(...o.ease), items = o.items, still = matchMedia('(prefers-reduced-motion: reduce)');
  const id = `op-side-${++made}`, most = Math.max(...items.map((it) => it.parts.length)), layers = Array.from({ length: 5 }, () => `<use href="#${id}"/>`).join('');
  host.innerHTML = `<svg class="opener" viewBox="-178 -186 356 456" aria-hidden="true">${STAND}
    <g class="op-back">${layers}</g><defs><g id="${id}">${'<path/>'.repeat(most)}</g></defs>
    <g class="op-front"><g class="op-parts">${'<path/>'.repeat(most)}</g>${items.map((it) => `<g class="op-detail" display="none">${it.detail}</g>`).join('')}</g>
    ${Object.entries(FX).map(([k, v]) => `<g class="op-fx op-${k}">${v}</g>`).join('')}</svg>`;
  const svg = host.firstChild, $ = (q) => svg.querySelector(q), front = $('.op-front'), back = $('.op-back'), uses = [...back.children], shadow = $('.op-shadow'), rim = $('.op-rim');
  const faces = [...$('.op-parts').children], sides = [...$(`#${id}`).children], details = [...svg.querySelectorAll('.op-detail')], fx = Object.fromEntries(Object.keys(FX).map((k) => [k, $(`.op-${k}`)]));
  rim.innerHTML = '<ellipse ry="13" fill="#FF8FBF"/>'.repeat(RIM);

  // prepare every outline once; missing parts shrink to a dot in the middle of the item
  const s = sampler(svg, o.points), shapes = items.map((it) => Array.from({ length: most }, (_, i) => { const p = it.parts[i]; return p ? { d: p[0], pts: s.sample(p[0]), col: rgb(p[1]) } : { d: '', pts: null, col: null }; })); s.done();
  const dot = new Float32Array(o.points * 2).fill(0), pair = (A, B, i) => { const a = A[i], b = B[i]; return [a.pts || dot, b.pts || dot, a.col || b.col || [0, 0, 0], b.col || a.col || [0, 0, 0]]; };

  let now = 0, next = 0, clock = 0, last = 0, raf = 0, spin = 0, turning = false;
  const setFx = (i) => { for (const k in fx) fx[k].classList.toggle('on', i >= 0 && items[i].fx.includes(k)); };
  const drawRim = (a) => [...rim.children].forEach((e, i) => { const q = a + i * Math.PI * 2 / RIM, z = Math.cos(q); e.setAttribute('cx', (Math.sin(q) * 158).toFixed(1)); e.setAttribute('cy', (138 + z * 27).toFixed(1)); e.setAttribute('rx', (4 + 25 * Math.abs(z)).toFixed(1)); e.setAttribute('display', z > -0.05 ? '' : 'none'); });
  const settle = (i) => { // exact artwork while an item is standing still
    shapes[i].forEach((p, k) => { faces[k].setAttribute('d', p.d); if (p.col) faces[k].setAttribute('fill', mix(p.col, p.col, 0)); }); details.forEach((e, k) => { e.setAttribute('display', k === i ? '' : 'none'); e.setAttribute('opacity', 1); }); back.setAttribute('display', 'none'); turning = false; setFx(i);
  };
  const glow = (i) => host.parentElement.style.setProperty('--glow', items[i].glow);

  /* One frame of the spin. t runs from 0 to 1. */
  function drawTurn(t, y, sway) {
    const e = ease(t), ang = e * Math.PI, half = ang < Math.PI / 2, a = half ? ang : ang - Math.PI; // past the edge we see the next item, not a mirrored one
    const cos = still.matches ? 1 : Math.cos(a), sin = still.matches ? 0 : Math.sin(a), m = smoothstep(0.2, 0.8, e), hue = smoothstep(0.36, 0.64, e), dark = Math.abs(sin) * 0.16, A = shapes[now], B = shapes[next];
    for (let i = 0; i < most; i++) { const [p, q, c, d] = pair(A, B, i), path = blend(p, q, m); faces[i].setAttribute('d', path); faces[i].setAttribute('fill', mix(c, d, hue, dark)); sides[i].setAttribute('d', path); sides[i].setAttribute('fill', mix(c, d, hue, 0.3)); }
    details.forEach((g, i) => { const v = i === now ? 1 - smoothstep(0.24, 0.46, e) : i === next ? smoothstep(0.54, 0.76, e) : 0; g.setAttribute('display', v > 0.01 ? '' : 'none'); g.setAttribute('opacity', v.toFixed(3)); });
    const hop = still.matches ? 0 : Math.sin(clamp(t) * Math.PI) * o.hop, squash = 1 + Math.sin(clamp(t) * Math.PI * 2) * 0.045, base = 118; // squash and stretch around the item's feet
    const mat = (dx) => `translate(${dx.toFixed(1)} ${(y - hop).toFixed(1)}) rotate(${sway.toFixed(2)}) translate(0 ${base}) matrix(${cos.toFixed(4)} ${(o.tilt * sin).toFixed(4)} 0 ${squash.toFixed(4)} 0 0) translate(0 ${-base})`;
    front.setAttribute('transform', mat(0)); const thick = -sin * o.depth; back.setAttribute('display', Math.abs(sin) > 0.03 ? '' : 'none'); uses.forEach((u, i) => u.setAttribute('transform', mat(thick * (1 - i / uses.length))));
    shadow.setAttribute('rx', (70 + 42 * Math.abs(cos) - hop * 0.5).toFixed(1)); drawRim(spin + e * Math.PI * 2 / RIM * 3);
  }

  function frame(ms) {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms; clock += dt; step(clock, ms / 1000);
  }
  function step(c, time) {
    const calm = still.matches ? 0 : 1, y = calm * (Math.sin(time * o.bobSpeed) * o.bob - o.bob), sway = calm * Math.sin(time * o.bobSpeed * 0.63) * o.sway;
    if (c < o.hold) { front.setAttribute('transform', `translate(0 ${y.toFixed(2)}) rotate(${sway.toFixed(2)})`); shadow.setAttribute('rx', (112 + y * 1.2).toFixed(1)); return; }
    if (!turning) { turning = true; next = (now + 1) % items.length; setFx(-1); glow(next); }
    const t = (c - o.hold) / o.turn; if (t < 1) return drawTurn(t, y, sway);
    drawTurn(1, y, sway); spin += Math.PI * 2 / RIM * 3; now = next; clock = 0; settle(now);
  }

  settle(0); glow(0); drawRim(0);
  return {
    play() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } },
    pause() { cancelAnimationFrame(raf); raf = 0; },
    show(i) { now = ((i % items.length) + items.length) % items.length; clock = 0; settle(now); glow(now); step(0, 0); },
    peek(i, t) { this.show(i); clock = o.hold + t * o.turn; step(clock, 0); }, // freeze one moment of a spin, handy when adjusting the look
  };
}
export const opener = createOpener(document.querySelector('#hero'));
opener.play();
