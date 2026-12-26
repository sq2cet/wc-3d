// IKEA ENHET wall cabinet with a door, white, 60 × 32 × 75 cm (40623025; depth 31.6 cm, IKEA product page). From the
// product photo: plain overlay door without a handle (gripped by its lower edge, which stops short of the carcass
// bottom), white carcass. Two shelves inside (assumption). Door hinges on either side (variant); the owner wants it to
// open to the right. Origin: bottom centre, wall face at z = −d/2.
import * as THREE from 'three';
import { box, joint } from './common.js';
import { keep } from '../textures.js';

const W = 60, D = 31.6, H = 75, P = 1.6, DT = 1.6, CD = D - DT; // carcass depth behind the door
let M = null;
function mats() {
  if (M) return M;
  M = {
    white: new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: 0.5 }),
    inside: new THREE.MeshStandardMaterial({ color: 0xeaeae6, roughness: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xbfc1c3, roughness: 0.35, metalness: 0.8 }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

export const enhet = {
  id: 'enhet-60x32x75', name: 'Szafka wisząca IKEA ENHET 60 × 32 × 75, biała', wall: true,
  dims: { w: W, d: D, h: H },
  variants: [{ key: 'strona', label: 'Kierunek otwierania drzwiczek', def: 'prawa', opts: [['prawa', 'Zawiasy z prawej (otwiera się w prawo)'], ['lewa', 'Zawiasy z lewej (otwiera się w lewo)']] }],
  actions: [{ key: 'drzwi', label: 'Drzwiczki', on: 'Otwórz', off: 'Zamknij' }],
  build({ strona = 'prawa' } = {}) {
    const m = mats(), g = new THREE.Group(), zw = -D / 2, zc = zw + CD / 2;
    // carcass: sides, top, bottom, back; two shelves
    for (const s of [-1, 1]) box(g, P, H, CD, s * (W / 2 - P / 2), H / 2, zc, m.white, { r: 0.1 });
    for (const y of [P / 2, H - P / 2]) box(g, W - 2 * P, P, CD, 0, y, zc, m.white);
    box(g, W - 2 * P, H - 2 * P, 0.4, 0, H / 2, zw + 0.2, m.inside);
    for (const y of [H / 3, 2 * H / 3]) box(g, W - 2 * P - 0.2, 1.6, CD - 2.5, 0, y, zc + 0.6, m.inside);
    // overlay door on two clip hinges; its lower edge stops 1 cm short of the bottom (finger grip, no handle)
    const dir = strona === 'lewa' ? 1 : -1, hx = -dir * W / 2;
    const dj = joint(g, hx, 0, zw + CD, { key: 'drzwi', dir, max: 110 });
    box(dj, W - 0.3, H - 1.2, DT, dir * W / 2, 1 + (H - 1.2) / 2, DT / 2, m.white, { r: 0.12 });
    for (const y of [10, H - 10]) {                                   // hinge cups + arms inside
      box(dj, 3.5, 5, 1.2, dir * 3, y, -0.6, m.metal, { r: 0.3 });
      box(g, 1.2, 5, 4, -dir * (W / 2 - P - 0.6), y, zw + CD - 2.5, m.metal, { r: 0.2 });
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return g;
  },
};
