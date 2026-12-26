// Appliances: Electrolux 900 washer-dryer EW9WN161BCE (10/6 kg, heat pump) and the EBERG ENSO 100 W HYGRO LED
// bathroom fan with a glass front.
// Washer-dryer: 59.7 × 87 × 63.6 cm (W × H × D, retailer data; 66 cm deep with the hoses and protruding parts — that
// is the collision depth, so the back keeps its clearance from the wall). Look from the owner's photos: white body,
// glossy white top, black control band with the detergent drawer on the left, chrome program knob, LCD with touch
// buttons; large round door (white ring, black-tinted glass bowl) hinged on the left. The door opens (drag it or use
// the panel button) and shows the stainless drum behind the rubber gasket.
// ENSO 100: 160 × 140 mm face, 38 mm deep, Ø 97 mm spigot into the duct (data sheet); white glass panel with an LED
// read-out of temperature and humidity.
import * as THREE from 'three';
import { CM, box, joint, shadows } from './common.js';
import { keep } from '../textures.js';

// ---------- washer-dryer ----------
const W = 59.7, H = 87, D = 66;
const ZB = -D / 2 + 2.4, ZF = ZB + 59;      // cabinet back / front face (the door bulges to 63.6 cm overall)
const BAND = [72, 85.5], TOP = 1.5;          // control band (y), top thickness
const DY = 43, DR = 25, GR = 17, DRUM = 24;  // door centre height, door ring radius, gasket opening, drum radius
const HX = -DR - 1.2;                        // door hinge axis (left of the ring)

let M = null;
function mats() {
  if (M) return M;
  M = {
    body: new THREE.MeshPhysicalMaterial({ color: 0xf4f5f5, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
    top: new THREE.MeshPhysicalMaterial({ color: 0xf7f8f8, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    band: new THREE.MeshPhysicalMaterial({ map: keep(bandTexture()), roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
    drawer: new THREE.MeshPhysicalMaterial({ map: keep(drawerTexture()), roughness: 0.3, clearcoat: 0.5 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe2e5, roughness: 0.12, metalness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.35, metalness: 0.4 }),
    ring: new THREE.MeshPhysicalMaterial({ color: 0xf4f5f5, roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.15, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x9ea2a5, roughness: 0.75, side: THREE.DoubleSide }),
    drum: new THREE.MeshStandardMaterial({ map: keep(drumTexture()), color: 0xd0d4d8, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.62, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false }),
    feet: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.7 }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

const PX = 20; // canvas px per cm
function canvasTex(wcm, hcm, draw) {
  const c = document.createElement('canvas'); c.width = Math.round(wcm * PX); c.height = Math.round(hcm * PX);
  const x = c.getContext('2d'); x.scale(PX, PX); draw(x);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// control band face, x in cm from the left edge, y from the top: programme list round the knob, LCD, touch buttons
function bandTexture() {
  const bh = BAND[1] - BAND[0];
  return canvasTex(W, bh, x => {
    x.fillStyle = '#0d0e10'; x.fillRect(0, 0, W, bh);
    const kx = W / 2 - 3, ky = bh / 2 + 0.3; // knob centre (matches the knob mesh)
    x.fillStyle = '#c9ccd0'; x.font = '0.62px Arial'; x.textBaseline = 'middle';
    const progs = ['Bawełna', 'Eco 40-60', 'Syntetyki', 'Delikatne', 'Wełna', 'Para', '20 min 3 kg', 'Odświeżanie', 'Suszenie', 'Pranie + susz.', 'Mieszane', 'Odzież sport.'];
    progs.forEach((p, i) => {
      const a = -Math.PI * 0.8 + i / (progs.length - 1) * Math.PI * 1.6, r = 4.6;
      const px = kx + Math.sin(a) * r, py = ky - Math.cos(a) * r * 0.95;
      x.textAlign = Math.sin(a) < -0.2 ? 'right' : Math.sin(a) > 0.2 ? 'left' : 'center';
      x.fillText(p, px, py);
      x.beginPath(); x.arc(kx + Math.sin(a) * 3.7, ky - Math.cos(a) * 3.6, 0.09, 0, 7); x.fill();
    });
    // LCD with time, temperature and spin
    const lx = W / 2 + 6.5, lw = 11, ly = 2.2, lh = 6.2;
    x.fillStyle = '#050607'; x.fillRect(lx, ly, lw, lh);
    x.fillStyle = '#e8eef4'; x.textAlign = 'center'; x.font = 'bold 2.3px Arial'; x.fillText('3:15', lx + lw / 2, ly + 3);
    x.font = '0.75px Arial'; x.fillText('40°C', lx + 2.4, ly + 5.3); x.fillText('1600', lx + lw / 2, ly + 5.3); x.fillText('6 kg', lx + lw - 2.4, ly + 5.3);
    // touch buttons under the LCD and to its right
    x.font = '0.58px Arial'; x.fillStyle = '#b9bdc2';
    ['Temp.', 'Wirow.', 'Susz.', 'Opcje'].forEach((t, i) => x.fillText(t, lx + 1.4 + i * 2.75, ly + lh + 1.4));
    ['HeatPump', 'Mode', 'Start/Pauza'].forEach((t, i) => { x.fillText(t, W - 3.6, 2.8 + i * 3.4); x.strokeStyle = '#6b7076'; x.lineWidth = 0.06; x.strokeRect(W - 5.6, 1.6 + i * 3.4, 4, 2.4); });
    x.fillStyle = '#d6dade'; x.textAlign = 'left'; x.font = 'bold 0.66px Arial'; x.fillText('900 | Wash & Dry 10/6kg', W / 2 - 11.5, bh - 0.9);
  });
}
// detergent drawer front (dark grey, brand and series)
function drawerTexture() {
  const dw = 19, dh = BAND[1] - BAND[0] - 1;
  return canvasTex(dw, dh, x => {
    const g = x.createLinearGradient(0, 0, 0, dh); g.addColorStop(0, '#45484c'); g.addColorStop(1, '#2c2e31');
    x.fillStyle = g; x.fillRect(0, 0, dw, dh);
    x.fillStyle = '#e9ecef'; x.textBaseline = 'middle'; x.textAlign = 'left';
    x.font = 'italic 1.25px Georgia, serif'; x.fillText('Electrolux', 1.4, dh / 2 - 1);
    x.font = '0.62px Arial'; x.fillStyle = '#c3c7cc'; x.fillText('DELICATECARE 900', 1.4, dh / 2 + 1);
    x.fillStyle = '#1b1c1e'; x.fillRect(1.4, dh - 1.4, dw - 2.8, 0.5); // finger grip
  });
}
// stainless drum: fine perforation and embossed dimples
function drumTexture() {
  const t = canvasTex(32, 32, x => {
    x.fillStyle = '#b8bec4'; x.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      const cx = i * 2 + (j % 2), cy = j * 2 + 1;
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.beginPath(); x.arc(cx + 0.9, cy, 0.55, 0, 7); x.fill();
      x.fillStyle = '#2b2e31'; x.beginPath(); x.arc(cx + 0.2, cy, 0.18, 0, 7); x.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); return t;
}

// circle in the xy plane (cm), as a lathe-like ring of points
const circle = (r, n = 64) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]);
// flat plate (cm) with a round hole, front face at +z, extruded back by `t`
function holedPlate(w, h, hx, hy, r, t) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  const p = new THREE.Path(); circle(r).forEach(([a, b], i) => i ? p.lineTo(hx + a, hy + b) : p.moveTo(hx + a, hy + b)); p.closePath(); s.holes.push(p);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 48 }); g.translate(0, 0, -t); g.scale(CM, CM, CM); return g;
}
// lathe about the z axis: profile [[r, z], …] in cm
function latheZ(profile, mat, seg = 64) {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r * CM, z * CM)), seg);
  g.rotateX(Math.PI / 2); // lathe axis y → z (the profile's second value becomes z)
  return new THREE.Mesh(g, mat);
}

export const washer = {
  id: 'electrolux-ew9wn161bce',
  name: 'Pralko-suszarka Electrolux 900 EW9WN161BCE, 59,7 × 87 × 63,6',
  dims: { w: W, d: D, h: H },
  actions: [{ key: 'drzwi', label: 'Drzwiczki (bęben)', on: 'Otwórz', off: 'Zamknij' }],
  build() {
    const m = mats(), g = new THREE.Group(), zc = (ZB + ZF) / 2, cd = ZF - ZB;
    // cabinet: sides, back, glossy top, plinth with feet
    for (const s of [-1, 1]) box(g, 0.8, H - TOP - 1, cd, s * (W / 2 - 0.4), 1 + (H - TOP - 1) / 2, zc, m.body, { r: 0.3 });
    box(g, W - 1.6, H - TOP - 1, 0.8, 0, 1 + (H - TOP - 1) / 2, ZB + 0.4, m.body);
    box(g, W, TOP, cd + 0.6, 0, H - TOP / 2, zc + 0.3, m.top, { r: 0.5 });
    box(g, W - 1.6, 1, cd, 0, 1.5, zc, m.body);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 4, 1, 4, sx * (W / 2 - 4), 0.5, zc + sz * (cd / 2 - 4), m.feet, { r: 0.4 });
    box(g, W - 1, 3, 0.6, 0, 2.5, ZF - 1.2, m.body); // plinth panel, set back a little
    // front panel with the porthole opening
    const fp = new THREE.Mesh(holedPlate(W, BAND[0] - 4, 0, DY - 4, GR, 0.8), m.body); fp.position.set(0, 4 * CM, ZF * CM); g.add(fp);
    // control band: black glass face, detergent drawer (left), chrome knob, small power button (right)
    const bh = BAND[1] - BAND[0];
    const band = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.2, bh).scale(CM, CM, CM), m.band); band.position.set(0, (BAND[0] + bh / 2) * CM, (ZF + 0.02) * CM); g.add(band);
    box(g, W - 0.2, bh, 0.8, 0, BAND[0] + bh / 2, ZF - 0.42, m.dark);
    box(g, 19, bh - 1, 1, -W / 2 + 0.6 + 9.5, BAND[0] + bh / 2, ZF + 0.5, m.dark);
    const dw = new THREE.Mesh(new THREE.PlaneGeometry(18.8 * CM, (bh - 1.2) * CM), m.drawer); dw.position.set((-W / 2 + 10.1) * CM, (BAND[0] + bh / 2) * CM, (ZF + 1.01) * CM); g.add(dw);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(2.9 * CM, 3.1 * CM, 2.2 * CM, 48), m.chrome);
    knob.rotation.x = Math.PI / 2; knob.position.set(-3 * CM, (BAND[0] + bh / 2 + 0.3) * CM, (ZF + 1.1) * CM); g.add(knob);
    const mark = box(g, 0.35, 1.6, 0.2, -3, BAND[0] + bh / 2 + 1.5, ZF + 2.25, m.dark); mark.castShadow = false;
    // gasket (rubber funnel from the opening back to the drum) and the drum with three lifters
    const gasket = latheZ([[GR, ZF - 0.8], [GR + 1.2, ZF - 2.5], [GR + 0.6, ZF - 4], [DRUM, ZF - 6]], m.rubber); gasket.position.y = DY * CM; g.add(gasket);
    const drumZ0 = ZB + 5, drumZ1 = ZF - 6;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(DRUM * CM, DRUM * CM, (drumZ1 - drumZ0) * CM, 64, 1, true), m.drum);
    drum.rotation.x = Math.PI / 2; drum.position.set(0, DY * CM, (drumZ0 + drumZ1) / 2 * CM); g.add(drum);
    const back = new THREE.Mesh(new THREE.CircleGeometry(DRUM * CM, 64), m.drum); back.position.set(0, DY * CM, drumZ0 * CM); g.add(back);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.4, lf = new THREE.Group(); lf.position.set(0, DY * CM, 0); lf.rotation.z = a; g.add(lf);
      box(lf, 3.2, 2.6, drumZ1 - drumZ0 - 2, 0, -DRUM + 1.2, (drumZ0 + drumZ1) / 2, m.drum, { r: 1 });
    }
    // door: on a vertical hinge at the left of the ring, opens towards +z and to the left (dir +1, s +1)
    const dj = joint(g, HX, 0, ZF, { key: 'drzwi', dir: 1, s: 1, max: 175, def: 0, grip: 20 });
    const dc = -HX; // door centre, measured from the hinge
    const ring = latheZ([[GR - 0.5, 1.2], [GR + 0.5, 3.6], [DR - 2, 4.6], [DR - 0.4, 4.2], [DR, 2.8], [DR - 0.6, 0.4]], m.ring);
    ring.position.set(dc * CM, DY * CM, 0); dj.add(ring);
    const trim = latheZ([[GR - 0.6, 1.0], [GR - 0.2, 3.4], [GR + 1.2, 3.9], [GR + 1.6, 3.95]], m.dark); trim.position.copy(ring.position); dj.add(trim);
    // black-tinted glass bowl reaching into the gasket
    const bowl = latheZ([[GR - 0.4, 1.2], [GR - 1.5, -2], [GR - 4.5, -4.8], [GR - 9, -6.4], [0.01, -7]], m.glass); bowl.position.copy(ring.position); dj.add(bowl);
    const pane = new THREE.Mesh(new THREE.CircleGeometry((GR - 0.6) * CM, 64), m.glass); pane.position.set(dc * CM, DY * CM, 3.5 * CM); dj.add(pane);
    // handle recess on the right of the ring, hinge block on the left
    box(dj, 1.6, 9, 1.2, dc + DR - 2.2, DY, 4.2, m.dark, { r: 0.5 });
    for (const y of [DY - 10, DY + 10]) box(dj, 2.4, 4, 2.4, 0.8, y, 1.6, m.body, { r: 0.5 });
    shadows(g);
    for (const o of [bowl, pane]) o.castShadow = false;
    return g;
  },
};

// ---------- ventilation fan ----------
const FW = 16, FH = 14, FD = 3.8; // face 160 × 140 mm, 38 mm deep
let FM = null;
function fanMats() {
  if (FM) return FM;
  const t = canvasTex(FW, FH, x => {
    // white glass with the LED read-out: temperature and humidity, small fan icon
    x.fillStyle = '#f5f6f6'; x.fillRect(0, 0, FW, FH);
    x.fillStyle = '#5c86b8'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '1.6px Arial'; x.fillText('23°C', FW / 2, 5.6); x.fillText('55%', FW / 2, 7.9);
    x.lineWidth = 0.12; x.strokeStyle = '#5c86b8'; x.beginPath(); x.arc(FW / 2, 10.4, 0.65, 0, 7); x.stroke();
    for (let i = 0; i < 3; i++) { const a = i * 2.09; x.beginPath(); x.moveTo(FW / 2, 10.4); x.lineTo(FW / 2 + Math.cos(a) * 0.6, 10.4 + Math.sin(a) * 0.6); x.stroke(); }
  });
  FM = {
    body: new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ map: keep(t), emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.08, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    edge: new THREE.MeshStandardMaterial({ color: 0xdfe5e3, roughness: 0.1 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x5a5c5e, roughness: 0.8 }),
  };
  for (const m of Object.values(FM)) keep(m);
  return FM;
}
export const fan = {
  id: 'eberg-enso-100',
  name: 'Wentylator EBERG ENSO 100 W HYGRO LED, szklany panel, pomiar temp. i wilgotności',
  wall: true,
  dims: { w: FW, d: FD, h: FH },
  build() {
    const m = fanMats(), g = new THREE.Group(), z0 = -FD / 2;
    box(g, FW - 1, FH - 1, 2.6, 0, FH / 2, z0 + 1.3, m.body, { r: 0.6 }); // housing
    // air gap round the panel (intake slot) and the glass panel standing off the housing
    box(g, FW - 1.6, FH - 1.6, 0.4, 0, FH / 2, z0 + 2.8, m.slot);
    box(g, FW, FH, 0.6, 0, FH / 2, z0 + FD - 0.3, m.edge, { r: 0.15 });
    const pn = new THREE.Mesh(new THREE.PlaneGeometry((FW - 0.3) * CM, (FH - 0.3) * CM), m.glass); pn.position.set(0, FH / 2 * CM, (FD / 2 + 0.01) * CM); g.add(pn);
    shadows(g);
    return g;
  },
};
