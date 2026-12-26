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
