// WC fixtures: wall-hung WC on a tiled frame box (hinged seat and lid, working flush buttons with a swirling flush)
// and the mirror set flush into the tiles.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CM, shadows, joint } from './common.js';
import { wallTileTexture, keep } from '../textures.js';
import { ROOM } from '../config.js';

// ---------- shared materials ----------
let M = null;
function mats() {
  if (M) return M;
  const t = wallTileTexture(ROOM.finish?.wallTile);
  M = {
    // box-in clad with the same wall tiles; UVs in metres (see tiledBox)
    tile: new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 1.2, roughness: t.rough, envMapIntensity: 0.6 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0xf8f8f6, roughness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.06 }),
    throat: new THREE.MeshStandardMaterial({ color: 0x8d989a, roughness: 0.2 }),
    seat: new THREE.MeshPhysicalMaterial({ color: 0xf6f6f4, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.1 }),
    buffer: new THREE.MeshStandardMaterial({ color: 0xdadad6, roughness: 0.5 }),
    gap: new THREE.MeshStandardMaterial({ color: 0x9a9a98, roughness: 0.6 }),
    plate: new THREE.MeshPhysicalMaterial({ color: 0xf6f6f4, roughness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.15 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8eaec, roughness: 0.08, metalness: 1 }),
    joint: new THREE.MeshStandardMaterial({ color: 0xc9c9c5, roughness: 0.8 }), // 2 mm grout around the flush mirror
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

// Box in cm whose UVs are in metres on every face, starting at the face's lower-left corner — tiles keep their real size
// and the box edges fall on tile joints (box width 60 = one tile).
function tiledBox(w, h, d, mat) {
  const g = new THREE.BoxGeometry(w * CM, h * CM, d * CM), uv = g.attributes.uv;
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // groups: +x, -x, +y, -y, +z, -z
  g.groups.forEach((gr, gi) => {
    const [su, sv] = size[gi];
    for (let v = gi * 4; v < gi * 4 + 4; v++) uv.setXY(v, uv.getX(v) * su * CM, uv.getY(v) * sv * CM);
  });
  uv.needsUpdate = true;
  return new THREE.Mesh(g, mat);
}

// ---------- bowl geometry helpers (cm; plan x across, z from the box face into the room) ----------
// Plan outline: superellipse around (0, cz) with half-width a, rear reach br and front reach bf; a high rear exponent
// gives the squarish back against the wall, a lower front one the rounded nose. th = 0 → +x, th = π/2 → front tip.
const N = 72; // points around every ring
function pt(S, th, grow = 0) {
  const c = Math.cos(th), s = Math.sin(th), front = s >= 0, n = front ? S.nf : S.nr;
  return [(S.cx || 0) + (S.a + grow) * Math.sign(c) * Math.abs(c) ** (2 / n), S.cz + ((front ? S.bf : S.br) + grow) * Math.sign(s) * Math.abs(s) ** (2 / n)];
}
const lerp = (a, b, t) => a + (b - a) * t;
const lerpS = (A, B, t) => Object.fromEntries(Object.keys(A).map(k => [k, lerp(A[k], B[k], t)]));
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// ring of N points [x, y, z] (outline grown by `grow`, then scaled by k about its centre); yOf: height or (x, z) => height
const ring = (S, yOf, grow = 0, k = 1) => Array.from({ length: N }, (_, i) => {
  const [x, z] = pt(S, (i / N) * Math.PI * 2, grow), cx = S.cx || 0, xs = cx + (x - cx) * k, zs = S.cz + (z - S.cz) * k;
  return [xs, typeof yOf === 'number' ? yOf : yOf(xs, zs), zs];
});
// Surface through consecutive rings (closed around). Faces point outwards for rings running downwards with the angle
// going +x → +z; flip for surfaces seen from the inside or rings running inwards. uv: duplicate the seam and add UVs
// (u around, v along the rings).
function loft(rings, flip = false, uv = false) {
  const cols = uv ? N + 1 : N, pos = [], uvs = [], idx = [];
  rings.forEach((r, j) => { for (let i = 0; i < cols; i++) { const p = r[i % N]; pos.push(p[0] * CM, p[1] * CM, p[2] * CM); uvs.push(i / N, j / (rings.length - 1)); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * cols + i, b = j * cols + (uv ? i + 1 : (i + 1) % N), c = a + cols, d = b + cols;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function outlineShape(S, dz, grow = 0) { // THREE.Shape of an outline, plan z shifted by −dz (hinge frame)
  const s = new THREE.Shape();
  for (let i = 0; i < N; i++) { const [x, z] = pt(S, (i / N) * Math.PI * 2, grow); if (i) s.lineTo(x, z - dz); else s.moveTo(x, z - dz); }
  s.closePath(); return s;
}
// flat part with rounded edges, thickness t along local +z from 0 — seat, lid
function plate(shape, t, bev, mat) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.05, t - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 1 });
  g.translate(0, 0, bev); g.scale(CM, CM, CM); return new THREE.Mesh(g, mat);
}

// ---------- Geberit AquaClean Alba on a Duofix Sigma frame (112 cm) ----------
// Bowl 146.350.01.1: 37.5 W × 56.5 D (Geberit product sheet). Rimless bowl, rim at ~40 cm (standard mounting), seat and
// lid hinged at the back. Frame box-in only around the frame (owner): 60 W × 120 H (one Naos tile) × 20 D, clad with
// the wall tiles. Flush plate Sigma30 white / gloss chrome / white (115.883.KJ.1): 24.6 × 16.4 × 1.2 cm, front
// actuation; centre ~100 cm above the floor (assumed, typical for the 112 cm frame).
// box-in: 70 cm as in the bathroom, then 5 cm narrower on the vanity side (+x) in the WC (owner) → 65 cm, so the bowl,
// the frame and the flush plate sit BX off the box-in's centre (the item's origin is the box-in's centre)
const BOX = { w: 65, h: 120, d: 20 }, BX = 2.5, BOWL = { w: 37.5, d: 56.5 }, PLATE = { w: 24.6, h: 16.4, t: 1.2, y: 100 };
const RIM = 40, REAR_BOTTOM = 10.5, FRONT_BOTTOM = 24, WATER = 25;
const HZ = 9.5, HY = RIM + 0.3, SEAT_T = 2.2, LID_T = 2.4; // hinge axis (plan z, height), seat and lid thickness
const OUT = { a: BOWL.w / 2, cz: 22, br: 22, bf: BOWL.d - 22, nr: 5, nf: 2.4 };   // outer top outline (z 0 … 56.5)
// TurboFlush interior (Geberit photos): wide opening with a thin rim, asymmetric bowl — long gentle slope from the front,
// steep back wall, water spot at the back and slightly off-centre, where the swirl ends
const OPEN = { a: 16.4, cz: 29, br: 16.5, bf: 24.6, nr: 3.2, nf: 2.3, cx: 0 };    // bowl opening (z 12.5 … 53.6)
const SPOT = { a: 6.5, cz: 19.5, br: 6, bf: 7.5, nr: 2, nf: 2, cx: 2 };          // water surface
const SEAT = { a: 18.3, cz: 27, br: 17, bf: 29, nr: 3, nf: 2.4 }, HOLE = { a: 14, cz: 31, br: 16, bf: 19.5, nr: 2.6, nf: 2.2 };
const LID = { a: 18.45, cz: 27, br: 17, bf: 29.3, nr: 3, nf: 2.4 };
const yb = z => lerp(REAR_BOTTOM, FRONT_BOTTOM, smooth(0, 1, z / BOWL.d)); // underside: low at the wall, rising to the nose
const TOP = HY + SEAT_T + 0.15 + LID_T;

function bowlBody(m) {
  const g = new THREE.Group(), add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); g.add(o); return o; };
  // outer body: rounded top edge, sides tapering a little, rounded underside closing in the middle
  const r = 1.2, rings = [];
  for (const a of [0, 30, 60, 90]) rings.push(ring(OUT, RIM - r * (1 - Math.cos(a * Math.PI / 180)), -r * (1 - Math.sin(a * Math.PI / 180))));
  const side = (f, k = 1) => {
    const si = 2.6 * Math.min(1, f / 0.85) ** 1.5, S = { ...OUT, a: OUT.a - si, bf: OUT.bf - si }; // the back stays on the wall
    return ring(S, (x, z) => lerp(RIM - r, yb(z), f), 0, k);
  };
  for (const f of [0.15, 0.3, 0.45, 0.6, 0.72, 0.82]) rings.push(side(f));
  for (const [f, k] of [[0.89, 0.95], [0.94, 0.85], [0.975, 0.68], [0.993, 0.4], [1, 0.001]]) rings.push(side(f, k));
  add(loft(rings), m.ceramic);
  // flat top between the outer edge and the opening (rear part = the shelf under the hinges)
  add(loft([ring(OUT, RIM, -r), ring(OPEN, RIM)], true), m.ceramic);
  // inside: short vertical lip (rimless), then the bowl dropping steeply and flattening towards the water
  const lip = [ring(OPEN, RIM), ring(OPEN, RIM - 0.6, -0.25), ring(OPEN, RIM - 2.5, -0.5)];
  const inner = [], O5 = { ...OPEN, a: OPEN.a - 0.5, br: OPEN.br - 0.5, bf: OPEN.bf - 0.5 };
  for (let i = 1; i <= 10; i++) { const t = i / 10; inner.push(ring(lerpS(O5, SPOT, t), lerp(RIM - 2.5, WATER, 1 - (1 - t) ** 2))); }
  add(loft([...lip, ...inner], true), m.ceramic);
  // throat under the water (darker — depth)
  add(loft([ring(SPOT, WATER), ring(SPOT, WATER - 3, 0, 0.75), ring(SPOT, WATER - 8, 0, 0.45), ring(SPOT, WATER - 9, 0, 0.001)], true), m.throat);
  // seat hinge pins standing on the shelf (chrome, as on Geberit bowls)
  for (const x of [-11, 11]) { const h = add(new THREE.CylinderGeometry(0.75 * CM, 0.9 * CM, 1.2 * CM, 20), m.chrome); h.position.set(x * CM, (RIM + 0.6) * CM, (HZ - 1.5) * CM); }
  return g;
}

// Water: a disc in the water spot (radial rings → vortex dip) with a spiral overlay, and a film on the bowl walls with
// streaks running round and down — both only visible while flushing.
function flushParts() {
  const rings = [];
  for (let i = 0; i <= 8; i++) rings.push(ring(SPOT, WATER + 0.05, 0, 1 - i / 8 + 0.001));
  const disc = loft(rings, true), p = disc.attributes.position, rr = new Float32Array(p.count), uv = [];
  for (let v = 0; v < p.count; v++) {
    rr[v] = 1 - Math.floor(v / N) / 8; // ring radius fraction
    uv.push(0.5 + (p.getX(v) / CM - SPOT.cx) / 20, 0.5 + (p.getZ(v) / CM - SPOT.cz) / 20);
  }
  disc.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const water = new THREE.Mesh(disc, new THREE.MeshPhysicalMaterial({ color: 0x9fcad6, roughness: 0.03, transparent: true, opacity: 0.5, depthWrite: false }));
  const swTex = spiralTexture(); swTex.center.set(0.5, 0.5);
  const swirl = new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ map: swTex, color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  // film on the bowl walls (slightly inside them)
  const film = [], O7 = { ...OPEN, a: OPEN.a - 0.7, br: OPEN.br - 0.7, bf: OPEN.bf - 0.7 };
  for (let i = 0; i <= 10; i++) { const t = i / 10; film.push(ring(lerpS(O7, SPOT, t), lerp(RIM - 2.3, WATER + 0.15, 1 - (1 - t) ** 2), -0.12)); }
  const stTex = streakTexture();
  const sheet = new THREE.Mesh(loft(film, true, true), new THREE.MeshStandardMaterial({ map: stTex, color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  sheet.visible = swirl.visible = false;
  for (const o of [water, swirl, sheet]) o.renderOrder = 2;
  return { water, swirl, sheet, swTex, stTex, base: Float32Array.from(p.array), rr };
}

export const wc = {
  id: 'geberit-alba',
  name: 'WC Geberit AquaClean Alba + stelaż Sigma, przycisk Sigma30',
  dims: { w: BOX.w, d: BOX.d + BOWL.d, h: BOX.h },
  collide: [
    { x: 0, z: -(BOX.d + BOWL.d) / 2 + BOX.d / 2, w: BOX.w, d: BOX.d, y0: 0, y1: BOX.h },
    { x: BX, z: -(BOX.d + BOWL.d) / 2 + BOX.d + BOWL.d / 2, w: BOWL.w, d: BOWL.d, y0: REAR_BOTTOM, y1: TOP },
  ],
  actions: [
    { key: 'klapa', label: 'Klapa', on: 'Otwórz', off: 'Zamknij' },
    { key: 'deska', label: 'Deska', on: 'Podnieś', off: 'Opuść' },
  ],
  presses: [{ key: 'maly', label: 'Mały przycisk (mniej wody)' }, { key: 'duzy', label: 'Duży przycisk (pełne spłukanie)' }],
  build() {
    const m = mats(), g = new THREE.Group(), D = BOX.d + BOWL.d, back = -D / 2, face = back + BOX.d;
    // tiled box-in with the flush plate
    const bx = tiledBox(BOX.w, BOX.h, BOX.d, m.tile); bx.position.set(0, BOX.h / 2 * CM, (back + BOX.d / 2) * CM); g.add(bx);
    const pg = new THREE.Group(); pg.position.set(BX * CM, PLATE.y * CM, face * CM); g.add(pg);
    const btn = sigma30(pg, m);
    // bowl: group whose origin is on the box face, plan z pointing into the room
    const b = new THREE.Group(); b.position.set(BX * CM, 0, face * CM); g.add(b);
    b.add(bowlBody(m));
    // seat (ring) and lid on one hinge axis; the seat lies under the lid (app keeps seat ≤ lid)
    const sj = joint(b, 0, HY, HZ, { key: 'deska', axis: 'x', max: 95, def: 0, under: 'klapa', grip: 30 });
    const seatShape = outlineShape(SEAT, HZ); seatShape.holes.push(outlineShape(HOLE, HZ));
    const seat = plate(seatShape, SEAT_T, 0.6, m.seat); seat.position.z = -SEAT_T * CM; sj.add(seat);
    for (const [x, z] of [[-14, 20], [14, 20], [-13, 44], [13, 44]]) { // buffers under the seat
      const bu = new THREE.Mesh(new THREE.CylinderGeometry(1 * CM, 1 * CM, 0.3 * CM, 16), m.buffer); bu.rotation.x = Math.PI / 2; bu.position.set(x * CM, (z - HZ) * CM, 0.12 * CM); sj.add(bu);
    }
    const lj = joint(b, 0, HY, HZ, { key: 'klapa', axis: 'x', max: 95, def: 0, grip: 30 });
    const lid = plate(outlineShape(LID, HZ), LID_T, 0.9, m.seat); lid.position.z = -(SEAT_T + 0.15 + LID_T) * CM; lj.add(lid);
    shadows(g);
    // water and flushing
    const W = flushParts(); b.add(W.water, W.swirl, W.sheet);
    const fl = { t0: 0, dur: 0, amp: 0, key: null, press: 0, last: 0, ang: 0 };
    const start = key => {
      const now = Date.now(); fl.key = key; fl.press = now;
      if (fl.dur && now - fl.t0 < fl.dur * 0.7) return; // still flushing: the button just clicks
      Object.assign(fl, { t0: now, dur: key === 'duzy' ? 6500 : 4200, amp: key === 'duzy' ? 1 : 0.6 });
      W.sheet.visible = W.swirl.visible = true;
    };
    g.userData.press = { maly: () => start('maly'), duzy: () => start('duzy') };
    g.userData.flushing = () => fl.dur > 0;
    const pos = W.water.geometry.attributes.position;
    g.userData.tick = t => {
      const dt = fl.last ? Math.min(0.1, (t - fl.last) / 1000) : 0; fl.last = t;
      for (const [k, o] of Object.entries(btn)) o.position.z = o.userData.z0 - (fl.key === k && t - fl.press < 280 ? 0.22 * CM : 0);
      if (!fl.dur) return;
      const p = (t - fl.t0) / fl.dur, bump = (a, b2, c, d) => smooth(a, b2, p) * (1 - smooth(c, d, p));
      if (p >= 1) { // back to still water
        fl.dur = 0; W.sheet.visible = W.swirl.visible = false; pos.array.set(W.base); pos.needsUpdate = true; return;
      }
      const film = bump(0.02, 0.12, 0.45, 0.8) * fl.amp, vort = bump(0.12, 0.38, 0.55, 0.9) * fl.amp;
      W.sheet.material.opacity = 0.95 * film;
      W.stTex.offset.x -= dt * (0.25 + 0.35 * film); // streaks run round the bowl …
      W.stTex.offset.y += dt * (0.5 + 0.6 * film);   // … and down into the water
      fl.ang += dt * (1.2 + 9 * vort);
      W.swTex.rotation = -fl.ang;
      W.swirl.material.opacity = Math.min(0.9, 0.35 * film + 0.9 * vort);
      // vortex: the surface dips towards the middle
      for (let v = 0; v < pos.count; v++) pos.setY(v, W.base[v * 3 + 1] - 2.8 * vort * (1 - W.rr[v]) ** 2 * CM);
      pos.needsUpdate = true;
    };
    return g;
  },
};

// Sigma30: rounded white plate, two rectangular buttons (small = part flush on the left, large = full flush on the right)
// set in a little proud, and the thin gloss-chrome strip running across the whole plate at mid-height. Origin = plate
// centre on the wall face, +z out of the wall. Returns the buttons (they carry userData.press for clicking).
function sigma30(parent, m) {
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const ext = (shape, t, mat, bev = 0.15) => { const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, bev); g.scale(CM, CM, CM); return new THREE.Mesh(g, mat); };
  parent.add(ext(rr(PLATE.w - 0.3, PLATE.h - 0.3, 1), PLATE.t - 0.5, m.plate));
  const by = 9.6, bt = 0.25, z = (PLATE.t - 0.2) * CM, out = {};
  for (const [key, cx, bw] of [['maly', -5.2, 6.2], ['duzy', 4.3, 12.6]]) {
    const gap = ext(rr(bw + 0.3, by + 0.3, 0.5), 0.02, m.gap, 0); gap.position.set(cx * CM, 0, z - 0.02 * CM); parent.add(gap);
    const b = new THREE.Group(); b.position.set(cx * CM, 0, z); b.userData.z0 = z; b.userData.press = key; parent.add(b);
    b.add(ext(rr(bw - 0.2, by - 0.2, 0.4), bt, m.plate, 0.1));
    // the chrome strip runs across both buttons (moves with them)
    const strip = new THREE.Mesh(new THREE.BoxGeometry((bw - 0.2) * CM, 0.35 * CM, 0.1 * CM), m.chrome); strip.position.z = (bt + 0.25) * CM; b.add(strip);
    out[key] = b;
  }
  for (const x of [-(PLATE.w / 2 - 1.2), PLATE.w / 2 - 1.2]) { // strip ends on the plate frame
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8 * CM, 0.35 * CM, 0.1 * CM), m.chrome); s.position.set(x * CM, 0, (PLATE.t - 0.5 + 0.35) * CM); parent.add(s);
  }
  return out;
}

// ---------- mirror set flush into the tiles, any size ----------
// Glued into the wall in the plane of the tiles (not hanging), 2 mm joint all round. Size chosen in the panel (owner:
// 200 × 80, horizontal). Real reflection (Reflector) rendered at the screen's resolution, multisampled.
// set by the app: called before a mirror renders its reflection, returns an undo function
export const mirrorHooks = { before: null };

export const mirror = {
  id: 'lustro',
  name: 'Lustro w licu płytek',
  cutouts: true, // a socket or thermostat may sit in a cut-out of the mirror
  wall: true,
  dims: { w: 200, d: 0.3, h: 80 },
  // collision solid 1.5 cm in front of the tiles (the 3 mm plate alone is below the collision tolerance), so the
  // mirror cannot slide behind the WC box-in or the vanity; `this` is the item's own def copy (size may change)
  collide() { return [{ x: 0, z: 0.6, w: this.dims.w, d: 1.5, y0: 0, y1: this.dims.h }]; },
  size: { w: [40, 300], h: [40, 250], presets: [[200, 80], [160, 80], [120, 80], [100, 70], [80, 200]] },
  build({ w = 200, h = 80 } = {}) {
    const m = mats(), g = new THREE.Group(), d = 0.3;
    const jt = new THREE.Mesh(new THREE.PlaneGeometry(w * CM, h * CM), m.joint);
    jt.position.set(0, h / 2 * CM, (-d / 2 + 0.03) * CM); jt.receiveShadow = true; g.add(jt);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rf = new Reflector(new THREE.PlaneGeometry((w - 0.4) * CM, (h - 0.4) * CM), {
      // Reflector blends `color` as an overlay: 0x808080 leaves the image as is, near-white washed it out to a white haze;
      // slightly below mid-grey = silver mirror (~94 %) with a hint of the glass's green
      color: 0x777b7a, clipBias: 0.002, multisample: 4,
      textureWidth: Math.round(window.innerWidth * dpr), textureHeight: Math.round(window.innerHeight * dpr),
    });
    // stencil in the reflection's target too: the landscape and the corridor are drawn only through the window / door
    // masks; without a stencil buffer the test always passes and they covered the whole reflection
    rf.getRenderTarget().stencilBuffer = true;
    rf.position.set(0, h / 2 * CM, (-d / 2 + 0.06) * CM);
    rf.userData.dispose = () => rf.dispose(); // render target is freed with the model
    // the reflection is rendered with the whole room shown (app sets mirrorHooks.before = room.revealAll)
    const render = rf.onBeforeRender;
    rf.onBeforeRender = function (...a) { const undo = mirrorHooks.before?.(); render.apply(this, a); undo?.(); };
    g.add(rf);
    return g;
  },
};

// ---------- procedural textures ----------
// Spiral arms of the vortex (white on transparent), rotated about the centre while flushing
function spiralTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.lineCap = 'round';
  x.fillStyle = 'rgba(70,165,200,0.7)'; x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); x.fill(); // churned turquoise water
  for (let arm = 0; arm < 9; arm++) for (let k = 0; k < 3; k++) {
    x.beginPath();
    for (let i = 0; i <= 80; i++) { const r = (i / 80) * S * 0.5, a = arm / 9 * Math.PI * 2 + k * 0.1 + Math.log(1 + r / 14) * 1.7;
      const px = S / 2 + r * Math.cos(a), py = S / 2 + r * Math.sin(a); if (i) x.lineTo(px, py); else x.moveTo(px, py); }
    x.strokeStyle = k === 1 ? 'rgba(30,105,140,0.6)' : `rgba(225,248,255,${0.75 - k * 0.2})`; x.lineWidth = [7, 10, 3][k]; x.stroke(); // foam / trough
  }
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.18); g.addColorStop(0, 'rgba(15,70,100,0.95)'); g.addColorStop(1, 'rgba(15,70,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S); // dark eye of the vortex
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Water streaks on the bowl walls: slanted strokes, tiling both ways (u round the bowl, v down)
function streakTexture() {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.lineCap = 'round';
  x.fillStyle = 'rgba(80,170,205,0.55)'; x.fillRect(0, 0, W, H); // sheet of turquoise water swirling round the bowl
  for (let i = 0; i < 110; i++) {
    const u = (i * 97) % W, v = (i * 53) % H, len = 60 + (i * 31) % 90, a = 0.3 + ((i * 17) % 10) / 30;
    x.strokeStyle = i % 3 ? `rgba(230,250,255,${a})` : `rgba(30,110,150,${a * 0.8})`; x.lineWidth = 3 + (i % 5); // highlights / ripples
    for (const du of [-W, 0, W]) for (const dv of [-H, 0, H]) { x.beginPath(); x.moveTo(u + du, v + dv); x.lineTo(u + du - len * 0.8, v + dv + len * 0.6); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}
