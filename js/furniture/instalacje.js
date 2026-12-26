// Electrical socket and towel hook — wall items (origin: bottom centre, wall face at z = −d/2), as in lazienka-3d.
// The sockets sit in the installation boxes from the construction photos and, like the furniture, can be dragged
// along the walls; a socket may sit inside the mirror (cut-out).
import * as THREE from 'three';
import { CM, box } from './common.js';
import { keep } from '../textures.js';

let M = null;
function mats() {
  if (M) return M;
  M = {
    white: new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.35 }),
    flap: new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2, roughness: 0.25, transmission: 0, clearcoat: 0.4 }),
    grey: new THREE.MeshStandardMaterial({ color: 0xd4d5d4, roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.6 }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}
const shadows = g => g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

// Bathroom socket with a hinged flap (IP44), 8.5 × 8.5 cm frame
export const socket = {
  id: 'gniazdo', name: 'Gniazdko z klapką (IP44)', wall: true, inMirror: true,
  dims: { w: 8.5, d: 2.2, h: 8.5 },
  build() {
    const m = mats(), g = new THREE.Group(), z0 = -1.1;
    box(g, 8.5, 8.5, 0.9, 0, 4.25, z0 + 0.45, m.white, { r: 0.6 });              // frame
    box(g, 6.6, 6.6, 0.5, 0, 4.25, z0 + 1.15, m.grey, { r: 0.4 });               // insert
    // flap closed over the socket, slightly domed, with a lift tab at the bottom
    box(g, 6.4, 6.2, 0.6, 0, 4.45, z0 + 1.7, m.flap, { r: 0.5 });
    box(g, 2.2, 0.5, 0.5, 0, 1.35, z0 + 1.9, m.flap, { r: 0.2 });
    box(g, 6.6, 0.5, 0.6, 0, 7.6, z0 + 1.6, m.white, { r: 0.2 });                // hinge strip
    shadows(g); return g;
  },
};

// IKEA BROGRUND hook, stainless steel (20524677; 3 × 4 × 7 cm, sold in pairs): brushed stadium-shaped plate on a dark
// adhesive pad, a strip bent down and out into a U that rises again at the front.
let STEEL = null;
// Towel hung on the hook by the loop sewn into one corner (variant), modelled on IKEA's GULVIAL product photo: from the
// corner one edge falls almost straight, the other spreads out sideways; the corner's own flap lies in front and ends
// in a slanted hem, and the hem at the back drops to a point. A 50 × 100 cm hand towel hangs ~76 cm and ~23 cm wide,
// a 30 × 50 cm guest towel (the small ones in the shower) ~40 cm and ~14 cm wide.
// 'gulvial' = IKEA GULVIAL hand towel 50 × 100, turquoise (606.245.33; colour sampled from IKEA's product photo).
const TOWELS = { gulvial: 0x7d9e91, bordowy: 0x6a1d2a, zielony: 0x9ccc5c, bialy: 0xf1efe8, szary: 0x8c8e8e };
// per size: hanging length, reach left and right of the loop, fold depth (cm / factor)
const TSIZE = { duzy: { L: 76, l: 18, r: 5, f: 1 }, maly: { L: 40, l: 10.5, r: 3.5, f: 0.6 } };
const tsize = k => TSIZE[k] || TSIZE.duzy;
let TERRY = null; const TMAT = {};
function terryTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, 256, 512);
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); // deterministic loops
  for (let i = 0; i < 9000; i++) { const v = 160 + rnd() * 95 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * 256, rnd() * 512, 2, 2); }
  for (const v of [470]) { x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(0, v, 256, 24); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(0, v + 4, 256, 2); x.fillRect(0, v + 18, 256, 2); } // woven border at the hem
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return keep(t);
}
const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
// one layer of cloth: edges xl(v)..xr(v), hem at depth len(u) below the loop, depth off the wall z(u, v) (all in cm)
function sheet(mat, xl, xr, len, z, nu = 22, nv = 40) {
  const geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);                                // v: 0 at the loop, 1 at the hem
    p.setXYZ(i, (xl(v) + (xr(v) - xl(v)) * u) * CM, (0.8 - v * len(u)) * CM, z(u, v) * CM);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
function towel(zw, colour, size) {
  const { L: TL, l: TWL, r: TWR, f } = tsize(size);
  TERRY ??= terryTexture();
  TMAT[colour] ??= keep(new THREE.MeshStandardMaterial({ color: TOWELS[colour], map: TERRY, bumpMap: TERRY, bumpScale: 2, roughness: 0.95, side: THREE.DoubleSide }));
  const g = new THREE.Group(), mat = TMAT[colour];
  // off the wall: the loop sits on the hook's tip (~3.5 cm out), the cloth settles against the tiles within ~20 cm;
  // soft vertical folds that deepen downwards, their troughs never behind the wall face
  const lean = v => 2.6 * (1 - sm(0, 0.28 / Math.sqrt(f), v));
  const folds = (u, v, k) => f * (0.8 + 2.4 * v) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (u * k + 0.15 + 0.12 * v))) ** 1.6 * sm(0.02, 0.25, v); // narrow ridges, wide troughs
  // back layer: the long edge on the right falls straight, the left one spreads out; the hem drops to a point at the left
  g.add(sheet(mat, v => -(1.5 + (TWL - 1.5) * sm(0, 0.4, v)), v => 1 + (TWR - 1) * sm(0, 0.3, v),
    u => TL * (1 - 0.13 * u + 0.05 * Math.exp(-(((u - 0.78) / 0.1) ** 2))),
    (u, v) => zw + 0.5 + lean(v) + folds(u, v, 2.6), 40, 48));
  // front flap (the corner with the loop folded forward): narrower, ends in a hem slanting up to the left
  g.add(sheet(mat, v => -(1 + (TWL * 0.62 - 1) * sm(0, 0.45, v)), v => 1.6 + (TWR + 1.2 - 1.6) * sm(0, 0.35, v),
    u => TL * (0.66 + 0.2 * u),
    (u, v) => zw + 0.5 + lean(v) + 0.8 + 1.6 * f * sm(0.05, 0.4, v) + folds(u, v, 1.6) * 0.9, 30, 36));
  // hanging loop over the hook tip
  const loop = new THREE.Mesh(new THREE.TorusGeometry(1.1 * CM, 0.18 * CM, 6, 16, Math.PI), mat);
  loop.rotation.y = Math.PI / 2; loop.position.set(0, 1.6 * CM, (zw + 2.8) * CM); loop.scale.set(1, 1.4, 1); g.add(loop);
  return g;
}
export const hook = {
  id: 'brogrund-hak', name: 'Haczyk IKEA BROGRUND, stal nierdzewna', wall: true,
  dims: { w: 3, d: 4, h: 7 },
  variants: [{ key: 'recznik', label: 'Ręcznik', def: 'brak', opts: [['brak', 'Bez'], ['gulvial', 'IKEA GULVIAL turkusowy'], ['bordowy', 'Bordowy'], ['zielony', 'Zielony'], ['bialy', 'Biały'], ['szary', 'Szary']] },
    { key: 'rozmiar', label: 'Rozmiar ręcznika', def: 'duzy', opts: [['duzy', 'Do rąk 50 × 100'], ['maly', 'Mały 30 × 50']] }],
  // with a towel the hook also guards the space the towel hangs in
  collide: l => (l.recznik && l.recznik !== 'brak')
    ? (t => [{ x: 0, z: 0, w: 3, d: 4, y0: 0, y1: 7 }, { x: (t.r - t.l) / 2, z: 0, w: t.l + t.r, d: 4, y0: -t.L + 1, y1: 0 }])(tsize(l.rozmiar))
    : [{ x: 0, z: 0, w: 3, d: 4, y0: 0, y1: 7 }],
  build({ recznik = 'brak', rozmiar = 'duzy' } = {}) {
    STEEL ??= keep(new THREE.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.32, metalness: 0.9 }));
    const g = new THREE.Group(), zw = -2, m = mats();
    const stadium = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - r); s.absarc(0, h - r, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; };
    const plate = (w, h, t, mat, z, y0) => {
      const geo = new THREE.ExtrudeGeometry(stadium(w, h, w / 2), { depth: t, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 16 });
      geo.scale(CM, CM, CM); const o = new THREE.Mesh(geo, mat); o.position.set(0, y0 * CM, z * CM); g.add(o);
    };
    plate(2.8, 4.6, 0.2, m.dark, zw, 2.3);         // adhesive pad
    plate(3, 4.9, 0.3, STEEL, zw + 0.25, 2.1);     // brushed plate
    // bent strip: from the plate bottom down, round the U and up to the tip
    const pts = [[3.2, 0.5], [1.4, 0.9], [0.5, 1.7], [0.35, 2.6], [0.9, 3.4], [2.0, 3.75], [2.8, 3.8]].map(([y, z]) => new THREE.Vector3(0, y, zw + z));
    const cv = new THREE.CatmullRomCurve3(pts), n = 18;
    for (let i = 0; i < n; i++) {
      const a = cv.getPoint(i / n), b = cv.getPoint((i + 1) / n), len = a.distanceTo(b), w = 2.5 - 0.4 * (i / n);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(w * CM, (len + 0.05) * CM, 0.45 * CM), STEEL);
      seg.position.set(0, (a.y + b.y) / 2 * CM, (a.z + b.z) / 2 * CM);
      seg.rotation.x = Math.atan2(b.z - a.z, b.y - a.y); g.add(seg);
    }
    shadows(g);
    if (TOWELS[recznik]) g.add(towel(zw, recznik, rozmiar));
    return g;
  },
};

// IKEA BROGRUND toilet-roll holder, stainless steel (00328540; 14 × 9 × 6 cm W × D × H, IKEA product page). From the
// product photos: brushed stadium-shaped wall plate on a dark pad at one end, a flat upright strip running out from
// the wall, and a round rod parallel to the wall with a domed end cap; the roll slides on from the free end.
// With a roll (Ø 12 × 10 cm, cardboard core) whose loose end hangs ~14 cm down the front (paper over the top).
const TP = { W: 14, D: 9, H: 6, rodY: 2.4, rodZ: 7.6, R: 5.8, core: 2.2, w: 9.8, tail: 14 };
let PAPER = null;
function paperMats() {
  if (PAPER) return PAPER;
  // embossed quilting on the sheet; end face: wound layers round the cardboard core
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return keep(t); };
  const sheet = tex(256, 256, (x, w, h) => {
    x.fillStyle = '#f6f5f1'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(170,170,162,0.2)'; x.lineWidth = 1.5;
    for (let i = -h; i < w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); }
  });
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping; sheet.repeat.set(2, 3);
  const end = tex(256, 256, (x, w) => {
    const c = w / 2; x.fillStyle = '#efeee9'; x.fillRect(0, 0, w, w);
    for (let r = c * TP.core / TP.R; r < c; r += 2.2) { x.strokeStyle = `rgba(150,148,140,${0.12 + 0.1 * ((r * 7) % 3) / 3})`; x.lineWidth = 1; x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); }
    x.fillStyle = '#a7865a'; x.beginPath(); x.arc(c, c, c * TP.core / TP.R, 0, 7); x.fill(); // cardboard core
  });
  PAPER = {
    side: keep(new THREE.MeshStandardMaterial({ map: sheet, color: 0xffffff, roughness: 0.95 })),
    tail: keep(new THREE.MeshStandardMaterial({ map: sheet, color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide })),
    end: keep(new THREE.MeshStandardMaterial({ map: end, color: 0xe4e6e8, roughness: 0.95 })), // a touch cooler: bare white turned peach under the warm spots
    core: keep(new THREE.MeshStandardMaterial({ color: 0x8e6e45, roughness: 0.9, side: THREE.BackSide })),
  };
  return PAPER;
}
export const tpHolder = {
  id: 'brogrund-papier', name: 'Uchwyt na papier toaletowy IKEA BROGRUND, stal nierdzewna', wall: true,
  dims: { w: TP.W, d: TP.D, h: TP.H },
  variants: [{ key: 'rolka', label: 'Rolka papieru', def: 'tak', opts: [['tak', 'Z rolką (odwinięty kawałek)'], ['nie', 'Bez rolki']] }],
  // the roll sticks out beyond the holder and its loose end hangs below it
  collide: l => (l.rolka ?? 'tak') === 'tak'
    ? [{ x: 0, z: 0, w: TP.W, d: TP.D, y0: 0, y1: TP.H },
      { x: -0.7, z: -TP.D / 2 + TP.rodZ, w: TP.w, d: 2 * TP.R, y0: TP.rodY - TP.R, y1: TP.rodY + TP.R },
      { x: -0.7, z: -TP.D / 2 + TP.rodZ + TP.R - 0.5, w: TP.w, d: 1, y0: TP.rodY - TP.tail, y1: TP.rodY }]
    : [{ x: 0, z: 0, w: TP.W, d: TP.D, y0: 0, y1: TP.H }],
  build({ rolka = 'tak' } = {}) {
    STEEL ??= keep(new THREE.MeshStandardMaterial({ color: 0xc4c6c8, roughness: 0.32, metalness: 0.9 }));
    const g = new THREE.Group(), m = mats(), z0 = -TP.D / 2, px = TP.W / 2 - 1.6; // plate / strip at the +x end
    // wall plate: stadium 3.2 × 6 on a dark pad
    const st = new THREE.Shape(), pw = 3.2, ph = TP.H; st.moveTo(-pw / 2, 0); st.lineTo(pw / 2, 0); st.lineTo(pw / 2, ph - pw / 2); st.absarc(0, ph - pw / 2, pw / 2, 0, Math.PI, false); st.lineTo(-pw / 2, 0);
    for (const [t, mat, z, s] of [[0.2, m.dark, z0, 0.92], [0.35, STEEL, z0 + 0.2, 1]]) {
      const geo = new THREE.ExtrudeGeometry(st, { depth: t, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 16 });
      geo.scale(s * CM, s * CM, CM); const o = new THREE.Mesh(geo, mat); o.position.set(px * CM, (ph * (1 - s) / 2) * CM, z * CM); g.add(o);
    }
    // upright strip out from the plate to the rod, rounded front end
    box(g, 0.35, 3.2, TP.rodZ + 0.4, px, TP.rodY + 0.2, z0 + 0.5 + (TP.rodZ - 0.5) / 2, STEEL, { r: 0.15 });
    const bend = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * CM, 1.6 * CM, 0.35 * CM, 24), STEEL); bend.rotation.z = Math.PI / 2; bend.position.set(px * CM, (TP.rodY + 0.2) * CM, (z0 + TP.rodZ) * CM); g.add(bend);
    // rod with the domed end cap, fixing screw head on the strip
    const rl = px - (-TP.W / 2 + 0.6), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * CM, 0.8 * CM, rl * CM, 24), STEEL);
    rod.rotation.z = Math.PI / 2; rod.position.set((px - rl / 2) * CM, TP.rodY * CM, (z0 + TP.rodZ) * CM); g.add(rod);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.05 * CM, 1.05 * CM, 0.6 * CM, 28), STEEL); cap.rotation.z = Math.PI / 2; cap.position.set((-TP.W / 2 + 0.3) * CM, TP.rodY * CM, (z0 + TP.rodZ) * CM); g.add(cap);
    const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * CM, 0.45 * CM, 0.15 * CM, 20), m.dark); scr.rotation.z = Math.PI / 2; scr.position.set((px + 0.25) * CM, TP.rodY * CM, (z0 + TP.rodZ) * CM); g.add(scr);
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    if (rolka !== 'tak') return g;
    // roll on the rod: wound paper (side + end faces), cardboard core inside
    const P = paperMats(), rx = px - 1.1 - TP.w / 2, roll = new THREE.Group(); roll.position.set(rx * CM, TP.rodY * CM, (z0 + TP.rodZ) * CM); g.add(roll);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(TP.R * CM, TP.R * CM, TP.w * CM, 48, 1, true), P.side); side.rotation.z = Math.PI / 2; roll.add(side);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(TP.core * CM, TP.core * CM, TP.w * CM, 32, 1, true), P.core); core.rotation.z = Math.PI / 2; roll.add(core);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.RingGeometry(TP.core * CM, TP.R * CM, 48, 1), P.end);
      e.rotation.y = s * Math.PI / 2; e.position.x = s * TP.w / 2 * CM; roll.add(e);
    }
    // loose end: leaves the roll at its front and hangs down, slightly wavy, torn along the perforation
    const nu = 8, nv = 16, pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, x = (u - 0.5) * TP.w, y = -v * TP.tail + (j === nv ? 0.25 * Math.sin(u * 23) : 0);
      const z = TP.R + 0.05 + 0.35 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * 3.1)) + 0.4 * v * v;
      pos.push(x * CM, y * CM, z * CM); uv.push(u * TP.w / 10, v * TP.tail / 10);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
    const tail = new THREE.Mesh(tg, P.tail); tail.castShadow = tail.receiveShadow = true; roll.add(tail);
    side.castShadow = side.receiveShadow = true;
    return g;
  },
};
