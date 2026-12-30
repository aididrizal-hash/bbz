/* Artwork for the opening screen.
 *
 * Every item is a small flat illustration drawn on a 400 x 440 board. (0, 0) is the middle of the
 * item and y = 118 is where it stands. An item has:
 *
 *   name     for your own reference
 *   glow     background tint while the item is showing
 *   fx       extra motion: any of 'steam', 'crumbs', 'sparkle', 'drops'
 *   parts    up to 8 solid shapes [path, colour], back to front. Part 1 of one item morphs into
 *            part 1 of the next, part 2 into part 2, and so on. Each part must be ONE closed path.
 *   detail   plain SVG drawn on top (highlights, chips, sprinkles). It cross-fades mid-turn.
 *
 * To add an item: copy a block in ITEMS, change its shapes, done. Order in the list = order shown.
 */

/* ---- Shape helpers: each returns the `d` of one closed path ---- */
const n1 = (v) => Math.round(v * 10) / 10;
export const ellipse = (x, y, rx, ry = rx) => `M${n1(x)} ${n1(y - ry)}A${rx} ${ry} 0 0 1 ${n1(x)} ${n1(y + ry)}A${rx} ${ry} 0 0 1 ${n1(x)} ${n1(y - ry)}Z`;
export const box = (x, y, w, h, r = 12) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/* Closed smooth curve through a list of points */
export const smooth = (pts) => { const n = pts.length, p = (i) => pts[(i + n) % n]; let d = `M${n1(p(0)[0])} ${n1(p(0)[1])}`; for (let i = 0; i < n; i++) { const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`; } return `${d}Z`; };
/* Wobbly round shape: crispy edges, dough, cream. turn is in degrees */
export const blob = (x, y, rx, ry, turn = 0, bumps = 7, amp = 0.05) => { const n = bumps * 4, t = turn * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return smooth(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + amp * Math.sin(a * bumps) + amp * 0.5 * Math.sin(a * 3 + 1), px = Math.cos(a) * rx * k, py = Math.sin(a) * ry * k; return [x + px * c - py * s, y + px * s + py * c]; })); };
/* Icing: flat rounded top with drips along the bottom. drops = drip lengths from right to left */
export const icing = (x, y, w, h, drops, r = 18) => { const dw = w / drops.length; let d = `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}`; drops.forEach((l, i) => { const xr = x + w - i * dw, yb = y + h + l; d += `V${n1(yb)}A${n1(dw / 2)} ${n1(dw / 2)} 0 0 1 ${n1(xr - dw)} ${n1(yb)}`; }); return `${d}V${y + r}Q${x} ${y} ${x + r} ${y}Z`; };

/* ---- Detail helpers: each returns SVG markup ---- */
const S = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, col, w = 5, more = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const shine = (d, w = 8, o = 0.5) => line(d, '#fff', w, `opacity="${o}"`);
const dots = (list, cols, r = 4) => list.map(([x, y, q], i) => `<circle cx="${x}" cy="${y}" r="${q || r}" fill="${cols[i % cols.length]}"/>`).join('');
const sprinkles = (list, cols) => list.map(([x, y, t], i) => `<rect x="${x - 6}" y="${y - 2}" width="12" height="4.500" rx="2.200" fill="${cols[i % cols.length]}" transform="rotate(${t} ${x} ${y})"/>`).join('');
const berry = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 26C-24 12-26-8-13-15-6-19 6-19 13-15 26-8 24 12 0 26Z" fill="#E8354F"/><path d="M0 26C24 12 26-8 13-15 10-17 7-18 4-18 14-6 12 12 0 26Z" fill="#C41F3C"/><path d="M-13-15Q-6-24 0-17 6-24 13-15 6-8 0-13-6-8-13-15Z" fill="#6DB04C"/>${dots([[-9, -3, 1.8], [0, 1, 1.8], [9, -3, 1.8], [-5, 9, 1.8], [5, 9, 1.8]], ['#FFD9A0'])}</g>`;
const cherry = (x, y) => `${line(`M${x} ${y - 14}Q${x + 5} ${y - 38} ${x + 22} ${y - 44}`, '#5E8C3E', 4)}<circle cx="${x}" cy="${y}" r="17" fill="#E02845"/><path d="M${x + 3} ${y + 17}A17 17 0 0 0 ${x + 9} ${y - 14}Q${x + 13} ${y + 4} ${x + 3} ${y + 17}Z" fill="#B5142F"/>${shine(`M${x - 9} ${y - 5}Q${x - 7} ${y - 10} ${x - 2} ${y - 11}`, 4, 0.8)}`;
const swirl = (x, y, r, col, w = 9) => { let d = ''; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 5.2, q = r * (1 - i / 66); d += `${i ? 'L' : 'M'}${n1(x + Math.cos(a) * q)} ${n1(y + Math.sin(a) * q * 0.94)}`; } return line(d, col, w); };
const cube = (x, y, s, t) => `<g transform="translate(${x} ${y}) rotate(${t})"><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="8" fill="#fff" opacity=".5"/><path d="M${-s / 2 + 7} ${s / 2 - 12}V${-s / 2 + 7}H${s / 2 - 12}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/></g>`;
const CANDY = ['#FF66C4', '#FFD65C', '#7CC8F0', '#8FD6A6', '#FFFFFF'];

export const ITEMS = [
  {
    name: 'Baked by Zatil logo', glow: '#FFC2E2', fx: ['sparkle'],
    parts: [[ellipse(0, -14, 128), '#0D070A'], [ellipse(0, -14, 122), '#FF66C4'], [ellipse(0, -14, 112), '#0D070A'], [ellipse(-6, -22, 58, 66), '#FF66C4']],
    detail: '<image href="./assets/logo.png" x="-128" y="-142" width="256" height="256"/>',
  },
  {
    name: 'Layered frosted cake', glow: '#FFD3DF', fx: ['sparkle'],
    parts: [[box(-112, 24, 224, 94, 16), '#F6C78C'], [icing(-116, 12, 232, 18, [16, 30, 10, 26, 14, 34, 12, 24], 20), '#FF8FBF'], [box(-76, -66, 152, 80, 14), '#8B4B2E'], [icing(-80, -78, 160, 16, [14, 28, 8, 24, 12, 20], 20), '#FFF4E8'], [ellipse(-42, -84, 20, 17), '#FFFFFF'], [ellipse(42, -84, 20, 17), '#FFFFFF']],
    detail: `${S('M72 24H96Q112 24 112 40V102Q112 118 96 118H72Z', '#B8703A', 'opacity=".22"')}${line('M-106 84H106', '#FFF4E8', 10)}${line('M-106 93H106', '#E9A55F', 3, 'opacity=".6"')}${S('M50-50H62Q76-50 76-36V12H50Z', '#3A1A10', 'opacity=".25"')}${line('M-70-18H70', '#FFD3E3', 8)}${shine('M-98 26H-58', 7)}${shine('M-62-64H-34', 6, 0.9)}${sprinkles([[-84, 28, 20], [-40, 36, -30], [-8, 24, 50], [32, 38, 10], [70, 26, -40], [92, 38, 30]], ['#fff', '#FFD65C', '#C9F0FF'])}${berry(0, -98, 1.15)}${berry(-46, -92, 0.72)}${berry(46, -92, 0.72)}`,
  },
  {
    name: 'Pisang goreng', glow: '#FFE2A6', fx: ['steam', 'crumbs'],
    parts: [[ellipse(0, 88, 142, 30), '#8CC7EE'], [ellipse(0, 80, 128, 24), '#DDF1FD'], [blob(-46, 42, 86, 30, -14, 9, 0.05), '#D98524'], [blob(50, 48, 82, 29, 16, 9, 0.05), '#E69A2E'], [blob(-6, 16, 92, 31, -5, 10, 0.05), '#F2AE3D'], [blob(12, -30, 80, 30, 17, 9, 0.055), '#F8BF52']],
    detail: `${line('M-128 92Q0 124 128 92', '#5FA8D8', 5, 'opacity=".6"')}<g transform="rotate(17 12 -30)"><ellipse cx="78" cy="-30" rx="15" ry="24" fill="#FFF0BE"/><ellipse cx="78" cy="-30" rx="8" ry="14" fill="#F8DB8A"/>${dots([[76, -36, 1.6], [80, -29, 1.6], [76, -23, 1.6]], ['#7A4A20'])}${shine('M-46-44Q0-58 46-46', 7, 0.55)}${line('M-40-20Q-18-12 2-17M20-16Q34-12 46-18', '#D98524', 4)}</g>${shine('M-78 6Q-30-8 28-4', 6, 0.45)}${line('M-66 28Q-20 38 24 32', '#D98524', 4)}<ellipse cx="-124" cy="60" rx="11" ry="19" fill="#FFF0BE" transform="rotate(-14 -124 60)"/>${shine('M66 40Q96 42 114 56', 5, 0.4)}${dots([[-52, 48], [-90, 50, 3], [-20, 22, 3], [40, 10, 3], [60, 62], [96, 66, 3], [-36, -34, 3], [22, -44, 3], [50, -14, 3], [-60, 20, 3], [10, 40, 3]], ['#FFD98A', '#C97418'], 3.5)}${sprinkles([[-8, -36, 20], [30, -30, -30], [-28, 8, 60], [50, -4, 15]], ['#fff'])}`,
  },
  {
    name: 'Chocolate chip cookies', glow: '#FFDDB8', fx: ['crumbs', 'steam'],
    parts: [[blob(-58, 40, 76, 74, 10, 8, 0.03), '#C98442'], [blob(66, 46, 72, 70, 40, 8, 0.03), '#D08C48'], [blob(4, -4, 100, 98, 0, 10, 0.025), '#B9743A'], [blob(2, -10, 95, 92, 0, 10, 0.03), '#E5A862'], [blob(-6, -20, 66, 58, 20, 7, 0.05), '#F0BC7C']],
    detail: `${[[-100, 74, 11, 9], [-112, 40, 9, 8], [112, 62, 11, 9], [98, 88, 10, 8], [-52, -44, 17, 14], [18, -64, 14, 12], [50, -26, 18, 15], [-8, -10, 18, 15], [-60, 14, 15, 13], [34, 32, 17, 14], [-20, 48, 14, 11], [72, 14, 10, 9]].map(([x, y, a, b], i) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#4A2416" transform="rotate(${i * 37} ${x} ${y})"/><ellipse cx="${x - a * 0.25}" cy="${y - b * 0.35}" rx="${a * 0.45}" ry="${b * 0.3}" fill="#8A5136"/>`).join('')}${line('M-30-74Q-22-60-34-52M-28 18Q-12 24-4 16M62-58Q58-46 66-40M4 68Q18 60 28 66', '#C98442', 4)}${shine('M-78-42Q-66-72-36-88', 8, 0.5)}${dots([[-40, -20], [8, -40], [30, 4], [-34, 34], [58, 42], [-74, -10]], ['#FFE0B0'], 3.5)}`,
  },
  {
    name: 'Fudgy brownies', glow: '#EFC9B4', fx: ['steam', 'crumbs'],
    parts: [[box(-116, 44, 122, 74, 10), '#5B2C1B'], [box(-4, 44, 122, 74, 10), '#4B2215'], [smooth([[-116, 50], [-94, 24], [0, 20], [98, 24], [118, 50], [0, 60]]), '#7C452D'], [box(-66, -40, 132, 78, 10), '#5B2C1B'], [smooth([[-68, -34], [-44, -64], [0, -67], [46, -64], [68, -34], [0, -26]]), '#8A4F34'], [icing(-52, -58, 104, 14, [18, 38, 14, 30, 10], 14), '#35160D']],
    detail: `${line('M-104 80H-12M8 82H106M-56 8H56', '#7C452D', 5, 'opacity=".75"')}${line('M-2 58V112', '#35160D', 5)}${S('M92 48H108Q118 48 118 58V108Q118 118 108 118H92Z', '#200C06', 'opacity=".3"')}${line('M-92 38L-74 32-60 40M72 32L88 40M-50-46L-58-38M56-48L60-40', '#B47A58', 3.5)}${shine('M-34-52H-4', 6, 0.55)}<path d="M-14-64Q-24-84-4-86 6-94 14-84 32-82 22-66 6-54-14-64Z" fill="#E3B277"/>${line('M4-86Q0-74 4-62M-10-76Q-2-74 0-68M18-78Q10-74 8-68', '#B47C42', 3.5)}${dots([[-96, 66], [-70, 98], [-34, 68, 5], [-26, 100], [28, 70], [58, 100, 5], [86, 72], [-44, 20], [-20, 24, 5], [30, 22], [48, -2]], ['#8A4F34', '#2B1009'], 4)}${dots([[-34, -60, 2.5], [40, -56, 2.5], [-84, 30, 2.5], [84, 30, 2.5], [50, -46, 2]], ['#fff'])}`,
  },
  {
    name: 'Artisan bread loaf', glow: '#FFE0B5', fx: ['steam', 'crumbs'],
    parts: [[smooth([[-134, 76], [-128, 16], [-78, -36], [0, -52], [78, -36], [128, 16], [134, 76], [96, 114], [0, 119], [-96, 114]]), '#B8692B'], [smooth([[-122, 60], [-114, 14], [-70, -30], [0, -44], [72, -30], [116, 14], [122, 58], [84, 88], [0, 94], [-84, 88]]), '#D98C42'], [smooth([[-94, 30], [-68, -22], [-50, -24], [-60, 22], [-74, 56], [-90, 58]]), '#F7DCAA'], [smooth([[-34, 34], [-10, -36], [10, -36], [2, 24], [-12, 64], [-30, 64]]), '#F7DCAA'], [smooth([[28, 34], [48, -28], [68, -22], [62, 26], [50, 60], [32, 62]]), '#F7DCAA']],
    detail: `${line('M-88 50Q-78 14-58-16M-28 56Q-16 12 0-28M36 54Q44 14 58-18', '#E4B470', 4)}${line('M-94 34Q-84-2-66-22M-34 38Q-26 0-10-34M28 38Q34 2 48-26', '#8E4A1A', 4, 'opacity=".55"')}${shine('M-106 12Q-96-10-80-20', 8, 0.45)}${shine('M84-14Q98-4 104 12', 7, 0.35)}${dots([[-44, 6, 2.5], [-50, 40, 2], [14, 0, 2.5], [18, 44, 2.5], [84, 24, 2.5], [92, 48, 2], [-104, 40, 2.5], [-6, 78, 2.5], [60, 76, 2], [-62, 74, 2]], ['#FFF6E2'])}<g transform="translate(104 66) rotate(24)">${line('M0 44Q4 0 0-46', '#C99A3A', 4)}${[-40, -24, -8, 8].map((y) => `<ellipse cx="-8" cy="${y}" rx="6" ry="12" fill="#F0C55C" transform="rotate(-28 -8 ${y})"/><ellipse cx="9" cy="${y}" rx="6" ry="12" fill="#E3B043" transform="rotate(28 9 ${y})"/>`).join('')}</g>`,
  },
  {
    name: 'Glazed cinnamon rolls', glow: '#FFDCC0', fx: ['steam', 'sparkle'],
    parts: [[blob(-66, 54, 70, 64, 0, 7, 0.02), '#D2904C'], [blob(66, 54, 70, 64, 0, 7, 0.02), '#C98442'], [blob(0, -28, 80, 74, 0, 8, 0.02), '#E3A35C'], [blob(-68, 44, 50, 42, 20, 6, 0.09), '#FFF7EC'], [blob(68, 44, 50, 42, 50, 6, 0.09), '#FFF7EC'], [blob(0, -38, 60, 50, 10, 7, 0.09), '#FFFCF6']],
    detail: `${swirl(-66, 50, 42, '#A8602C', 8)}${swirl(66, 50, 42, '#A8602C', 8)}${swirl(0, -32, 52, '#B56A30', 10)}${line('M-50-50Q-34-78 4-80M-104 34Q-96 14-72 10M34 36Q42 16 66 12', '#FFFFFF', 11)}${line('M-22 0Q-4 14 18 8M-84 78Q-70 86-54 80M50 80Q66 88 84 78', '#FFFFFF', 9)}${line('M-30 14V30M22 18V30', '#FFFCF6', 11)}${shine('M-70-50Q-62-78-40-90', 6, 0.45)}${dots([[-20, -60, 2.5], [24, -52, 2.5], [34, -20, 2.5], [-40, -14, 2.5], [-76, 28, 2.5], [84, 30, 2.5], [54, 66, 2.5], [-50, 60, 2.5]], ['#A8602C'])}`,
  },
  {
    name: 'Latte art coffee', glow: '#FFD0DA', fx: ['steam'],
    parts: [[ellipse(0, 98, 134, 22), '#FFE7EF'], [ellipse(104, 14, 46, 42), '#F27BA9'], [ellipse(102, 14, 26, 23), '#FFD0DA'], [smooth([[-102, -36], [-98, 20], [-72, 76], [-34, 98], [34, 98], [72, 76], [98, 20], [102, -36], [0, -48]]), '#FF9CC2'], [ellipse(0, -38, 103, 33), '#FFD6E5'], [ellipse(0, -36, 92, 26), '#8A4F2C'], [ellipse(0, -36, 82, 21), '#B97A45']],
    detail: `${line('M-122 104Q0 132 122 104', '#F3B3CB', 5)}${S('M58 88Q86 66 96 6Q88-14 72-14 78 50 58 88Z', '#D9588C', 'opacity=".35"')}${shine('M-84 2Q-80 40-60 66', 10, 0.55)}<g fill="#FFF6E8"><path d="M0-19C-34-26-46-38-34-46-22-52-8-48 0-42 8-48 22-52 34-46 46-38 34-26 0-19Z"/></g>${line('M-20-40Q0-28 20-40M-12-46Q0-38 12-46', '#C98C55', 3.5)}${line('M0-50V-22', '#C98C55', 2.5)}<g transform="translate(-4 38)"><path d="M0 20C-24 6-22-14-8-14-3-14 0-10 0-7 0-10 3-14 8-14 22-14 24 6 0 20Z" fill="#fff" opacity=".85"/></g><g transform="translate(-98 88) rotate(-12)"><ellipse rx="17" ry="11" fill="#6B3A20"/><path d="M-15 1Q0-7 15 1" fill="none" stroke="#3E1D0E" stroke-width="3.500"/></g><g transform="translate(-68 103) rotate(14)"><ellipse rx="15" ry="10" fill="#7C462A"/><path d="M-13 1Q0-6 13 1" fill="none" stroke="#3E1D0E" stroke-width="3.500"/></g>`,
  },
  {
    name: 'Buttercream cupcake', glow: '#E3DBFA', fx: ['sparkle'],
    parts: [[smooth([[-84, 26], [-74, 70], [-60, 114], [0, 119], [60, 114], [74, 70], [84, 26], [0, 20]]), '#7CC8F0'], [blob(0, 14, 104, 34, 0, 8, 0.04), '#FF8FBF'], [blob(0, -22, 84, 32, 0, 7, 0.045), '#FFA5CB'], [blob(0, -56, 60, 28, 0, 6, 0.05), '#FFBBD8'], [blob(0, -86, 36, 24, 0, 5, 0.05), '#FFD0E4']],
    detail: `${[-62, -38, -13, 13, 38, 62].map((x) => line(`M${x} 48L${n1(x * 0.8)} 112`, '#4FA3D6', 5)).join('')}${line('M-84 30Q-40 58 0 54 42 58 86 28M-66-8Q-30 14 4 8 40 12 70-12M-44-44Q-14-26 12-30 34-28 48-48M-22-76Q0-64 24-78', '#E8669F', 5, 'opacity=".55"')}${shine('M-84 2Q-74-10-58-12', 8, 0.7)}${shine('M-64-32Q-56-42-42-44', 7, 0.7)}${shine('M-42-64Q-36-72-26-74', 6, 0.7)}${sprinkles([[-54, 18, 30], [-14, 30, -20], [30, 24, 50], [66, 10, -30], [-36, -14, -50], [6, -8, 20], [44, -20, 70], [-24, -48, 40], [22, -52, -30], [58, -26, 10], [-70, 24, 80]], CANDY)}${cherry(0, -114)}`,
  },
  {
    name: 'Iced drink', glow: '#CFEBD8', fx: ['drops'],
    parts: [[smooth([[26, -140], [38, -138], [20, 0], [8, 90], [-4, 90], [10, -10]]), '#FF66C4'], [smooth([[-82, -88], [-76, 0], [-64, 100], [-50, 117], [50, 117], [64, 100], [76, 0], [82, -88], [0, -90]]), '#DDF3FB'], [smooth([[-72, 22], [-66, 66], [-60, 98], [-46, 108], [46, 108], [60, 98], [66, 66], [72, 22], [0, 26]]), '#F0587F'], [smooth([[-76, -30], [-72, 6], [-70, 34], [-30, 26], [0, 38], [36, 24], [70, 34], [73, 0], [76, -30], [0, -34]]), '#FFF3E6'], [smooth([[-79, -62], [-77, -34], [-74, -12], [-34, -22], [4, -8], [40, -22], [75, -12], [77, -36], [79, -62], [0, -66]]), '#8DBB62'], [ellipse(74, -84, 34, 34), '#FFD93D']],
    detail: `<circle cx="74" cy="-84" r="27" fill="#FFF3AE"/>${line('M74-108V-60M50-84H98M57-101L91-67M91-101L57-67', '#FFD93D', 4)}${line('M31-136L20-60', '#FF9BD9', 5)}${line('M19-54L8 70', '#fff', 11, 'opacity=".28"')}${cube(-38, -42, 40, -14)}${cube(4, -56, 36, 12)}${cube(42, -30, 38, 24)}${cube(-22, 6, 36, 18)}${cube(28, 18, 34, -10)}${S('M-70-70Q-60 40-50 104L-42 106Q-54 30-60-72Z', '#fff', 'opacity=".65"')}${S('M66-60Q60 40 50 106L42 108Q54 30 58-60Z', '#2F6B7A', 'opacity=".12"')}<ellipse cx="0" cy="-89" rx="82" ry="12" fill="none" stroke="#fff" stroke-width="5" opacity=".85"/>${dots([[-62, 40, 5], [-56, 78, 4], [60, 60, 5], [64, 20, 4], [-68, -8, 4], [54, 92, 4]], ['#fff'])}${berry(-34, 78, 0.62)}${berry(24, 88, 0.55)}`,
  },
  {
    name: 'Whipped cream milkshake', glow: '#FFD9E8', fx: ['sparkle', 'drops'],
    parts: [[smooth([[-38, -148], [-26, -150], [2, -60], [14, 0], [2, 4], [-10, -50]]), '#7CC8F0'], [ellipse(0, 106, 62, 13), '#D8EFF9'], [smooth([[-74, -48], [-70, 10], [-42, 60], [-14, 82], [-14, 104], [14, 104], [14, 82], [42, 60], [70, 10], [74, -48], [0, -54]]), '#E6F6FC'], [smooth([[-66, -44], [-62, 6], [-38, 52], [-10, 74], [10, 74], [38, 52], [62, 6], [66, -44], [0, -50]]), '#FF9CC2'], [blob(0, -54, 84, 27, 0, 7, 0.06), '#FFF8EF'], [blob(-2, -82, 60, 25, 0, 6, 0.06), '#FFFFFF'], [blob(2, -108, 34, 20, 0, 5, 0.06), '#FFF8EF']],
    detail: `${line('M-34-144L-20-104', '#D5F0FF', 5)}${line('M-58-30Q-46-14-50 6-52 18-40 28M58-30Q48-10 52 8 48 24 38 34M-6-28Q8-4-6 14-14 30 2 48', '#6B3320', 8)}${shine('M-60-20Q-56 20-34 48', 8, 0.65)}${line('M-70-46Q-34-28 0-34 38-28 72-48M-50-72Q-16-58 8-64 34-60 50-78', '#E9D8CC', 5)}${line('M-44-94Q-24-84-14-92-6-76 6-88 20-74 28-90 40-86 48-94', '#6B3320', 7)}${shine('M-68-62Q-60-70-46-70', 6, 0.95)}${sprinkles([[-34, -60, 20], [-4, -50, -40], [30, -58, 30], [54, -58, -20], [-22, -104, 50], [26, -106, -30]], CANDY)}${cherry(4, -134)}${line('M-44 108Q0 118 44 108', '#A9D8EA', 4)}`,
  },
];
