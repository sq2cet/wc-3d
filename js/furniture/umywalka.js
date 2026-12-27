// IKEA ÄNGSJÖN / BACKSJÖN wash-basin and cabinet with 2 drawers, 60 × 48 × 69 cm, high-gloss white (owner; default) or
// oak effect (s29629444).
// Wall-hung: ÄNGSJÖN cabinet 60 × 48 × 63 with inset drawer fronts (milled finger grip along the top edge) on
// full-extension runners; BACKSJÖN basin 60 × 48, 6 cm thick, bowl sloping to the drain at the back, tap hole behind it.
// The upper drawer has a U-shaped cut-out at the back for the trap (IKEA cut-away photo). Assembly instructions
// AA-2381347 (cabinet) and AA-2356738 (basin): suspension rail 130 mm below the top, pipe hole Ø 35 mm 245 mm below
// the top. High-gloss white: the same cabinet in IKEA's white finish (integrated handles = the same milled grip; ikea.com
// product pages). Oak texture from IKEA's close-up product photo (flattened lighting, assets/meble/angsjon-dab.jpg).
import * as THREE from 'three';
import { CM, box, joint } from './common.js';
import { keep } from '../textures.js';

const W = 60, D = 48, CH = 63, BT = 6, H = CH + BT; // cabinet height, basin thickness
const P = 1.6, GAP = 0.3, FT = 1.8;                  // panel and front thickness, gaps round the fronts
const N = 64;
let M = null;
function mats() {
  if (M) return M;
  const t = new THREE.TextureLoader().load('assets/meble/angsjon-dab.jpg');
  // the photo covers ~76 × 35 cm of a front; box UVs run 0.5 m per unit (common.js fitUV)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(0.5 / 0.76, 0.5 / 0.35); t.anisotropy = 8;
  M = {
    oak: new THREE.MeshStandardMaterial({ map: keep(t), roughness: 0.62, envMapIntensity: 0.5 }),
    shade: new THREE.MeshStandardMaterial({ map: t, color: 0xb9a48a, roughness: 0.7, envMapIntensity: 0.4 }), // grip groove / inside
    gloss: new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 0.6 }), // high-gloss white
    glossShade: new THREE.MeshStandardMaterial({ color: 0xdcdcd8, roughness: 0.45, envMapIntensity: 0.4 }), // its grip groove / inside
    basin: new THREE.MeshPhysicalMaterial({ color: 0xf7f7f5, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    rail: new THREE.MeshStandardMaterial({ color: 0xc8cacb, roughness: 0.35, metalness: 0.8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.08, metalness: 1 }),
    hole: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0xf1f1ef, roughness: 0.45 }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

// rounded-rectangle ring of the bowl (superellipse), [x, y, z] in cm
function rr(hw, zf, zb, y, n = 7, grow = 0) {
  const cz = (zf + zb) / 2, hd = (zf - zb) / 2;
  return Array.from({ length: N }, (_, i) => {
    const th = i / N * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    return [(hw + grow) * Math.sign(c) * Math.abs(c) ** (2 / n), y, cz + (hd + grow) * Math.sign(s) * Math.abs(s) ** (2 / n)];
  });
}
function loft(rings, flip) {
  const pos = [], idx = [];
  rings.forEach(r => r.forEach(p => pos.push(p[0] * CM, p[1] * CM, p[2] * CM)));
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// BACKSJÖN: slab with the bowl opening; bowl walls: gentle front slope, steep back, lowest point at the drain
// (the 60 cm model: bowl as on the 80 cm one, 10 cm narrower on each side — IKEA photos)
const BOWL = [[23, 20, -12, H], [22.6, 19.6, -11.8, H - 0.7], [21.4, 16.5, -11.6, H - 3.5], [19, 11, -11.5, H - 7], [16, 5, -11.4, H - 10], [13.5, 1, -11.3, H - 11.6]];
const DRAIN = { z: -8.5, y: H - 12.4 }; // trap runs down inside the upper drawer's cut-out
function basin(g, m) {
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, -D / 2); sh.lineTo(W / 2, -D / 2); sh.lineTo(W / 2, D / 2); sh.lineTo(-W / 2, D / 2); sh.lineTo(-W / 2, -D / 2);
  const hole = new THREE.Path(); rr(...BOWL[0]).forEach(([x, , z], i) => i ? hole.lineTo(x, z) : hole.moveTo(x, z)); hole.closePath(); sh.holes.push(hole);
  const slab = new THREE.ExtrudeGeometry(sh, { depth: BT - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2, curveSegments: 4 });
  slab.translate(0, 0, 0.3); slab.rotateX(Math.PI / 2); slab.scale(CM, CM, CM); // shape y → +z, extrusion downwards from the top
  const s = new THREE.Mesh(slab, m.basin); s.position.y = H * CM; g.add(s);
  // bowl inside (seen from inside) and its underside (inside the cabinet)
  const inner = BOWL.map(b => rr(...b)); inner.push(rr(3, DRAIN.z + 3, DRAIN.z - 3, DRAIN.y), rr(0.01, DRAIN.z + 0.01, DRAIN.z - 0.01, DRAIN.y));
  g.add(new THREE.Mesh(loft(inner, true), m.basin));
  const under = BOWL.slice(2).map(([hw, zf, zb, y]) => rr(hw, zf, zb, y - 1.4, 7, 1.2)); under.unshift(rr(23.8, 20.8, -12.6, CH + 0.4));
  under.push(rr(4, DRAIN.z + 4, DRAIN.z - 4, DRAIN.y - 1.6), rr(0.01, DRAIN.z + 0.01, DRAIN.z - 0.01, DRAIN.y - 1.6));
  g.add(new THREE.Mesh(loft(under, false), m.basin));
  // drain (pop-up), overflow in the back wall, tap hole on the deck
  const dr = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * CM, 3.3 * CM, 0.4 * CM, 40), m.chrome); dr.position.set(0, (DRAIN.y + 0.25) * CM, DRAIN.z * CM); g.add(dr);
  const ov = new THREE.Mesh(new THREE.CircleGeometry(0.9 * CM, 24), m.hole); ov.position.set(0, (H - 2.6) * CM, (BOWL[2][2] + 0.25) * CM); g.add(ov);
  const ovr = new THREE.Mesh(new THREE.RingGeometry(0.9 * CM, 1.3 * CM, 24), m.chrome); ovr.position.copy(ov.position); ovr.position.z += 0.01 * CM; g.add(ovr);
  const th = new THREE.Mesh(new THREE.CircleGeometry(1.75 * CM, 32), m.hole); th.rotation.x = -Math.PI / 2; th.position.set(0, (H + 0.02) * CM, -18 * CM); g.add(th);
  // trap: down from the drain, then back into the wall (through the upper drawer's cut-out)
  const pipe = (len, x, y, z, rx = 0) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * CM, 1.6 * CM, len * CM, 20), m.pipe); p.position.set(x * CM, y * CM, z * CM); p.rotation.x = rx; g.add(p); };
  pipe(DRAIN.y - 1.6 - 44, 0, (DRAIN.y - 1.6 + 44) / 2, DRAIN.z);
  pipe(D / 2 + DRAIN.z, 0, 44, (-D / 2 + DRAIN.z) / 2, Math.PI / 2);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
}

// Hansgrohe Talis E 110 single-lever basin mixer (71710000, chrome; retailer data: height 191 mm, outlet 104 mm above
// the deck, spout reach 112 mm, oval base) with a pop-up rod. Tapered soft-oval body, flat spout tapering towards the
// aerator, paddle lever on top. Origin: the tap hole on the basin deck, spout towards +z. Shape between the published
// dimensions is approximated from product photos.
function ovalRing(hw, hh, cx, cy, z, n = 3.2) { // ring in the x–y plane (for the spout)
  return Array.from({ length: N }, (_, i) => {
    const th = i / N * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    return [cx + hw * Math.sign(c) * Math.abs(c) ** (2 / n), cy + hh * Math.sign(s) * Math.abs(s) ** (2 / n), z];
  });
}
function talisE(g, m, x, y, z) {
  const t = new THREE.Group(); t.position.set(x * CM, y * CM, z * CM); g.add(t);
  const body = [[2.55, 3.0, 0], [2.55, 3.0, 0.3], [2.45, 2.85, 4], [2.25, 2.6, 10], [2.1, 2.45, 14.6], [2.0, 2.35, 15.1], [1.6, 1.9, 15.4], [0.01, 0.01, 15.45]];
  t.add(new THREE.Mesh(loft(body.map(([hw, hd, yy]) => rr(hw, hd, -hd, yy, 3.4)), true), m.chrome));
  // spout: from the body front, slightly falling, outlet underside at 104 mm, 112 mm from the axis
  const sp = [[1.75, 0.95, 12.6, 1.2], [1.7, 0.92, 12.45, 4], [1.55, 0.85, 12.1, 8], [1.4, 0.78, 11.8, 11.3], [1.3, 0.72, 11.75, 11.9], [0.01, 0.01, 11.75, 11.95]];
  t.add(new THREE.Mesh(loft(sp.map(([hw, hh, yy, zz]) => ovalRing(hw, hh, 0, yy, zz)), true), m.chrome));
  const aer = new THREE.Mesh(new THREE.CircleGeometry(0.75 * CM, 24), new THREE.MeshStandardMaterial({ color: 0x9a9c9e, roughness: 0.5, metalness: 0.6 }));
  aer.rotation.x = Math.PI / 2; aer.position.set(0, 11.05 * CM, 11.2 * CM); aer.scale.set(1, 0.8, 1); t.add(aer); // aerator, 104 mm + chrome
  // lever: paddle hinged at the back of the top, pointing forwards over the spout and rising to the 191 mm overall
  // height (owner: it pointed the wrong way); lifting its front end opens the water
  const lv = new THREE.Group(); lv.position.set(0, 15.2 * CM, -1.0 * CM); lv.rotation.x = -0.55; t.add(lv);
  const blade = [[1.25, 0.55, 0, -0.6], [1.2, 0.5, 0, 1.5], [1.05, 0.42, 0, 4], [0.92, 0.37, 0, 6.1], [0.86, 0.34, 0, 6.5], [0.01, 0.01, 0, 6.55]];
  lv.add(new THREE.Mesh(loft(blade.map(([hw, hh, yy, zz]) => ovalRing(hw, hh, 0, yy, zz, 4)), true), m.chrome));
  // pop-up rod behind the body
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * CM, 0.3 * CM, 4.5 * CM, 16), m.chrome); rod.position.set(0, 2.25 * CM, -4.3 * CM); t.add(rod);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.55 * CM, 16, 10), m.chrome); knob.position.set(0, 4.6 * CM, -4.3 * CM); t.add(knob);
  t.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  lv.userData.press = 'kran'; // click the lever: water on / off
  return { lever: lv, outlet: new THREE.Vector3(x, y + 11.0, z + 11.2) };
}

// Water from the aerator: a soft, slightly tapering aerated column (streaks scrolling down) that grows from the outlet
// when the lever is lifted and falls away when it is pushed down, plus a small splash where it hits the bowl.
let STREAM = null;
function streamTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = 'rgb(150,150,150)'; x.fillRect(0, 0, 64, 256);
  let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) { const v = 170 + rnd() * 85 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * 64, rnd() * 256, 1 + rnd() * 2, 10 + rnd() * 40); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.5); return keep(t);
}
function tapWater(g, lever, outlet) {
  STREAM ??= streamTexture();
  const m = new THREE.MeshStandardMaterial({ color: 0xe4f1f7, map: STREAM, alphaMap: STREAM, transparent: true, opacity: 0.8, roughness: 0.05, envMapIntensity: 1.6, depthWrite: false });
  // where the stream hits the bowl
  g.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(outlet.clone().multiplyScalar(CM), new THREE.Vector3(0, -1, 0));
  const hit = rc.intersectObjects(g.children, true).find(h => h.object.parent !== lever && h.distance > 0.005);
  const yTop = outlet.y, yHit = hit ? hit.point.y / CM : outlet.y - 18, len = yTop - yHit;
  const geo = new THREE.CylinderGeometry(0.55 * CM, 0.42 * CM, 1, 20, 1, true); geo.translate(0, -0.5, 0); // top at 0, unit length down
  const col = new THREE.Mesh(geo, m); col.position.set(outlet.x * CM, yTop * CM, outlet.z * CM); col.visible = false; col.renderOrder = 2; g.add(col);
  // splash: short streaks thrown out of the impact point
  const n = 90, pos = new Float32Array(n * 6), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const spl = new THREE.LineSegments(sg, keep(new THREE.LineBasicMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.8, depthWrite: false })));
  spl.frustumCulled = false; spl.visible = false; g.add(spl);
  const drops = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), live: false }));
  const ripple = new THREE.Mesh(new THREE.CircleGeometry(2.2 * CM, 32), keep(new THREE.MeshStandardMaterial({ color: 0xe8f4fa, transparent: true, opacity: 0, roughness: 0.05, depthWrite: false })));
  ripple.rotation.x = -Math.PI / 2; ripple.position.set(outlet.x * CM, (yHit + 0.15) * CM, outlet.z * CM); g.add(ripple);
  const st = { on: false, last: 0, front: 0, tail: 0, lift: 0 }, V = 150; // stream front speed (cm/s)
  const tick = t => {
    const dt = st.last ? Math.min(0.05, (t - st.last) / 1000) : 0; st.last = t;
    st.lift += ((st.on ? 1 : 0) - st.lift) * Math.min(1, dt * 10);
    lever.rotation.x = -(0.55 + 0.35 * st.lift);                                  // lifted lever = open
    if (st.on) { st.tail = 0; st.front = Math.min(len, st.front + V * dt); }
    else if (st.front > 0) { st.tail += V * dt; if (st.tail >= st.front) st.front = st.tail = 0; }
    const shown = st.front - st.tail;
    col.visible = shown > 0.05;
    if (col.visible) { col.position.y = (yTop - st.tail) * CM; col.scale.y = shown * CM; STREAM.offset.y += dt * 2.2; }
    const pouring = st.front >= len - 0.01 && st.tail < len;
    ripple.material.opacity += ((pouring ? 0.45 : 0) - ripple.material.opacity) * Math.min(1, dt * 8);
    ripple.scale.setScalar(1 + 0.08 * Math.sin(t / 60));
    let live = 0, spawn = pouring ? Math.ceil(n * dt * 3) : 0;
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      if (!d.live && spawn > 0) {
        spawn--; d.live = true; const a = Math.random() * Math.PI * 2, s = 20 + Math.random() * 35;
        d.p.set(outlet.x + Math.cos(a) * 0.6, yHit + 0.2, outlet.z + Math.sin(a) * 0.6);
        d.v.set(Math.cos(a) * s, 25 + Math.random() * 45, Math.sin(a) * s);
      }
      if (d.live) {
        d.v.y -= 981 * dt; d.p.addScaledVector(d.v, dt);
        if (d.p.y < yHit - 1) d.live = false;
      }
      const k = i * 6;
      if (d.live) {
        live++;
        pos[k] = d.p.x * CM; pos[k + 1] = d.p.y * CM; pos[k + 2] = d.p.z * CM;
        pos[k + 3] = (d.p.x - d.v.x * 0.012) * CM; pos[k + 4] = (d.p.y - d.v.y * 0.012) * CM; pos[k + 5] = (d.p.z - d.v.z * 0.012) * CM;
      } else pos.fill(0, k, k + 6);
    }
    spl.visible = live > 0; if (live) sg.attributes.position.needsUpdate = true;
  };
  return { toggle: () => { st.on = !st.on; }, tick };
}

// Drawer: front with the milled grip along its top edge + box (oak-effect sides) sliding out on full-extension runners.
// cut: U-shaped cut-out at the back for the trap.
function drawer(g, m, key, y0, fh, by0, bh, cut) {
  const j = joint(g, 0, 0, 0, { key, slide: true, max: 40, def: 0 });
  const fw = W - 2 * P - 2 * GAP, zf = D / 2 - FT / 2;
  box(j, fw, fh - 2.2, FT, 0, y0 + (fh - 2.2) / 2, zf, m.oak, { r: 0.15 }); // grain runs across (as on IKEA's fronts)
  box(j, fw, 2.2, 0.6, 0, y0 + fh - 1.1, D / 2 - FT + 0.3, m.shade); // recessed grip strip
  const bw = W - 2 * P - 2 * 1.4, z1 = D / 2 - FT, z0 = z1 - 42, t = 1.2;
  for (const s of [-1, 1]) {
    box(j, t, bh, z1 - z0, s * (bw / 2 - t / 2), by0 + bh / 2, (z0 + z1) / 2, m.oak);
    box(j, 1.2, 1.4, z1 - z0, s * (bw / 2 + 0.6), by0 + 0.7, (z0 + z1) / 2, m.rail); // runner (drawer part)
  }
  if (cut) {
    const cw = 16, cd = 14; // trap cut-out
    for (const s of [-1, 1]) {
      const pw = (bw - cw) / 2 - t;
      box(j, pw, bh, t, s * (cw / 2 + pw / 2), by0 + bh / 2, z0 + t / 2, m.oak);
      box(j, t, bh, cd, s * (cw / 2 + t / 2), by0 + bh / 2, z0 + cd / 2, m.oak);
      box(j, pw, 0.8, z1 - z0, s * (cw / 2 + pw / 2), by0 + 0.4, (z0 + z1) / 2, m.oak);
    }
    box(j, cw + 2 * t, bh, t, 0, by0 + bh / 2, z0 + cd + t / 2, m.oak);
    box(j, cw + 2 * t, 0.8, z1 - z0 - cd - t, 0, by0 + 0.4, (z0 + cd + t + z1) / 2, m.oak);
  } else {
    box(j, bw - 2 * t, bh, t, 0, by0 + bh / 2, z0 + t / 2, m.oak);
    box(j, bw - 2 * t, 0.8, z1 - z0, 0, by0 + 0.4, (z0 + z1) / 2, m.oak);
    box(j, bw - 2 * t, bh - 3, t, 0, by0 + (bh - 3) / 2, z0 + 14, m.oak); // divider
  }
  box(j, bw - 2 * t, bh - 1, t, 0, by0 + (bh - 1) / 2, z1 - t / 2, m.oak); // inner front of the box
}

export const vanity = {
  id: 'angsjon-backsjon-60',
  name: 'IKEA ÄNGSJÖN / BACKSJÖN 60 × 48 × 69',
  variants: [{ key: 'kolor', label: 'Kolor', def: 'bialy', opts: [['bialy', 'Biały połysk'], ['dab', 'Imitacja dębu']] }],
  wall: true,
  dims: { w: W, d: D, h: H },
  pressLabel: 'Woda (albo kliknij dźwignię baterii)',
  presses: [{ key: 'kran', label: 'Odkręć / zakręć' }],
  actions: [
    { key: 'szuflada-gorna', label: 'Górna szuflada', on: 'Wysuń', off: 'Zasuń' },
    { key: 'szuflada-dolna', label: 'Dolna szuflada', on: 'Wysuń', off: 'Zasuń' },
  ],
  build({ kolor = 'bialy' } = {}) {
    const m0 = mats(), g = new THREE.Group();
    // the finish: carcass and fronts (oak) and the groove / inside (shade) materials
    const m = kolor === 'dab' ? m0 : { ...m0, oak: m0.gloss, shade: m0.glossShade };
    // carcass: sides, bottom, back, suspension rail under the basin
    for (const s of [-1, 1]) box(g, P, CH, D, s * (W / 2 - P / 2), CH / 2, 0, m.oak, { r: 0.1 });
    box(g, W - 2 * P, P, D, 0, P / 2, 0, m.oak);
    box(g, W - 2 * P, CH - P, 0.8, 0, P + (CH - P) / 2, -D / 2 + 0.4, m.shade);
    box(g, W - 2 * P, 8, 1.8, 0, CH - 4, -D / 2 + 1.7, m.rail);
    for (const s of [-1, 1]) for (const y of [P + 2.4, CH / 2 + 3.5]) box(g, 1.2, 1.4, 42, s * (W / 2 - P - 0.6), y + 0.7, D / 2 - FT - 21, m.rail); // runners
    // two equal inset fronts between the sides, above the bottom, under the basin
    const fh = (CH - P - 3 * GAP) / 2;
    drawer(g, m, 'szuflada-dolna', P + GAP, fh, P + 2.4, 21.5, false);
    drawer(g, m, 'szuflada-gorna', P + 2 * GAP + fh, fh, CH / 2 + 3.5, 12, true);
    basin(g, m);
    const tap = talisE(g, m, 0, H, -18); // in the basin's tap hole
    const w = tapWater(g, tap.lever, tap.outlet);
    g.userData.press = { kran: w.toggle };
    g.userData.tick = w.tick;
    return g;
  },
};
