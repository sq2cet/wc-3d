// Builds the room from the configuration (config.js). Input dimensions in cm, scene in metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { floorTexture, wallTileTexture, keep, disposeTree } from './textures.js';
import { maskMaterial, STENCIL } from './outside.js';

const CM = 0.01;

export const DOOR_STYLES = [
  { id: 'vector-b', name: 'Porta Vector B' },
  { id: 'gladkie', name: 'Gładkie' },
  { id: 'frezowane', name: 'Ramowe' },
  { id: 'przeszklone', name: 'Z szybą' },
  { id: 'ryflowane', name: 'Ryflowane' },
];
export const DOOR_COLORS = [
  ['Biały', '#f3f1ec'], ['Kaszmir', '#d8cfc2'], ['Szałwia', '#9aa48e'], ['Grafit', '#3c3e41'],
  ['Czarny', '#1b1b1d'], ['Dąb', '#b88a57'], ['Orzech', '#5f4131'], ['Granat', '#263449'],
];
export const HANDLE_COLORS = [['Czarna', '#151515', 0.5, 0.45], ['Stal', '#c7c9cc', 1, 0.3], ['Mosiądz', '#c6a35a', 1, 0.3], ['Chrom', '#e8eaec', 1, 0.08]];
export const FRAME_COLORS = [['Biały', '#f4f4f2'], ['Antracyt', '#383b3f'], ['Czarny', '#1a1a1a'], ['Złoty dąb', '#a8743e']];
export const SILL_COLORS = [['Biały', '#f1f0ec'], ['Konglomerat', '#c9c4bb'], ['Grafit', '#4a4c4f'], ['Dąb', '#b98a55']];

function rbox(w, h, d, r, mat) {
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const g = rr > 0 ? new RoundedBoxGeometry(w * CM, h * CM, d * CM, 2, rr * CM) : new THREE.BoxGeometry(w * CM, h * CM, d * CM);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
// position in wall coordinates: u along, v up, w into the room (cm); the centre is given
function at(m, u, v, w) { m.position.set(u * CM, v * CM, w * CM); return m; }

// Floor strip inside a wall opening (reveal/threshold): UVs = plan coordinates in cm, exactly like the room floor
// (ShapeGeometry of (x, −y)), so the tiles continue seamlessly from the room up to the frame.
function floorStripUV(mesh, w) {
  mesh.updateMatrix();
  const m = new THREE.Matrix4().multiplyMatrices(w.grp.matrix, mesh.matrix), p = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); uv.setXY(i, v.x / CM, -v.z / CM); }
  uv.needsUpdate = true; return mesh;
}

function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export class Room {
  constructor(cfg, scene) {
    this.cfg = cfg; this.scene = scene;
    this.group = new THREE.Group(); scene.add(this.group);
    this.walls = [];
    // shared materials (keep): not disposed when fixtures are rebuilt
    this.hiddenMat = keep(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); // invisible, but casts shadows
    this.floorMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.8, bumpScale: 1.2, envMapIntensity: 0.5 })); // matte tiles; less ambient light keeps the colour closer to the sample
    // wall section and facade (top, ends, outer face): the same white, lit by the sky and the lamps but not by the sun —
    // in the cutaway view low sun tinted these cut faces orange, which reads as a colour of the wall, not as light
    this.sectionMat = keep(new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.93, envMapIntensity: 0.6 }));
    this.sectionMat.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
        THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0'));
    };
    this.skirtMat = keep(new THREE.MeshStandardMaterial({ color: 0xf2f1ee, roughness: 0.55 }));
    this.spotCanMat = keep(new THREE.MeshStandardMaterial({ color: 0xf5f5f3, roughness: 0.35, metalness: 0.1 }));
    this.buildShell();
  }

  buildShell() {
    const { points, walls, height: H } = this.cfg;
    const n = points.length;
    // inward direction
    const a0 = points[0], b0 = points[1], d0 = [b0[0] - a0[0], b0[1] - a0[1]], l0 = Math.hypot(...d0);
    const mid = [(a0[0] + b0[0]) / 2 - d0[1] / l0, (a0[1] + b0[1]) / 2 + d0[0] / l0];
    const sign = inside(points, mid[0], mid[1]) ? 1 : -1;

    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      const d = [dx / L, dy / L], nrm = [-d[1] * sign, d[0] * sign];
      // the wall reaches back over the previous wall's thickness to close the outer corner — but not at a reflex
      // (inward) corner such as the face of a shaft, where that would push it into the room
      const pv = points[(i - 1 + n) % n], cr = (a[0] - pv[0]) * dy - (a[1] - pv[1]) * dx;
      const area = points.reduce((s, p, k) => { const q = points[(k + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
      const t = walls[i].thickness, tp = cr * area < 0 ? 0 : walls[(i - 1 + n) % n].thickness;
      const grp = new THREE.Group(); grp.matrixAutoUpdate = false;
      grp.matrix.makeBasis(new THREE.Vector3(d[0], 0, d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nrm[0], 0, nrm[1]));
      grp.matrix.setPosition(a[0] * CM, 0, a[1] * CM);
      this.group.add(grp);

      const ops = this.cfg.openings.filter(o => o.wall === i);
      // outline with notches for doors (openings from the floor) and holes for windows
      const sh = new THREE.Shape(); sh.moveTo(-tp * CM, 0);
      ops.filter(o => !(o.sill > 0)).sort((p, q) => p.offset - q.offset).forEach(o => {
        sh.lineTo(o.offset * CM, 0); sh.lineTo(o.offset * CM, o.height * CM);
        sh.lineTo((o.offset + o.width) * CM, o.height * CM); sh.lineTo((o.offset + o.width) * CM, 0);
      });
      sh.lineTo(L * CM, 0); sh.lineTo(L * CM, H * CM); sh.lineTo(-tp * CM, H * CM); sh.lineTo(-tp * CM, 0);
      ops.filter(o => o.sill > 0).forEach(o => {
        const p = new THREE.Path(); const u0 = o.offset * CM, u1 = (o.offset + o.width) * CM, v0 = o.sill * CM, v1 = (o.sill + o.height) * CM;
        p.moveTo(u0, v0); p.lineTo(u0, v1); p.lineTo(u1, v1); p.lineTo(u1, v0); p.lineTo(u0, v0); sh.holes.push(p);
      });
      const geo = new THREE.ExtrudeGeometry(sh, { depth: t * CM, bevelEnabled: false });
      const mat = keep(new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.93, envMapIntensity: 0.6 })); // less ambient reflection: white tiles keep their veining // also used by skirting boards in the wall-colour option
      // material 0 only on the inner face (extrusion lid at z = t, normal +z); the outer face and the sides get the section material
      {
        const nz = geo.attributes.normal, gs = [], g0 = geo.groups.find(q => q.materialIndex === 0), rest = geo.groups.filter(q => q !== g0);
        for (let k = g0.start; k < g0.start + g0.count; k += 3) {
          const mi = nz.getZ(k) > 0 ? 0 : 1, last = gs[gs.length - 1];
          if (last && last.materialIndex === mi && last.start + last.count === k) last.count += 3; else gs.push({ start: k, count: 3, materialIndex: mi });
        }
        geo.clearGroups(); for (const q of [...gs, ...rest]) geo.addGroup(q.start, q.count, q.materialIndex);
      }
      const mats = [mat, this.sectionMat];
      const mesh = new THREE.Mesh(geo, mats); mesh.position.z = -t * CM;
      mesh.castShadow = mesh.receiveShadow = true; mesh.userData.wall = i;
      grp.add(mesh);
      const fixtures = new THREE.Group(); grp.add(fixtures);
      this.walls.push({ i, a, b, L, t, d, n: nrm, grp, mesh, mat, mats, fixtures, ops, name: walls[i].name,
        mid3: new THREE.Vector3((a[0] + b[0]) / 2 * CM, 0, (a[1] + b[1]) / 2 * CM), n3: new THREE.Vector3(nrm[0], 0, nrm[1]) });
    }

    // floor and ceiling
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, -y)));
    const fg = new THREE.ShapeGeometry(s); fg.rotateX(-Math.PI / 2); fg.scale(CM, CM, CM);
    this.floor = new THREE.Mesh(fg, this.floorMat); this.floor.receiveShadow = true; this.group.add(this.floor);
    const cs = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const cg = new THREE.ShapeGeometry(cs); cg.rotateX(Math.PI / 2); cg.scale(CM, CM, CM);
    this.ceiling = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xfbfbf9, roughness: 0.95 })); // white paint
    this.ceiling.position.y = H * CM; this.group.add(this.ceiling);
    // slab above the room: invisible to the camera but casts shadows, so sunlight enters only through the window, not the ceiling
    {
      const xs = points.map(p => p[0]), ys = points.map(p => p[1]), m = Math.max(...walls.map(w => w.thickness)) + 15;
      const x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, y0 = Math.min(...ys) - m, y1 = Math.max(...ys) + m;
      const slab = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) * CM, 0.25, (y1 - y0) * CM), this.hiddenMat);
      slab.position.set((x0 + x1) / 2 * CM, H * CM + 0.125, (y0 + y1) / 2 * CM);
      slab.castShadow = true; slab.receiveShadow = false; slab.raycast = () => {};
      this.group.add(slab);
    }

    // outer ground (so the building outline is visible from above)
    const bb = new THREE.Box3().setFromObject(this.floor);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.12 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set((bb.min.x + bb.max.x) / 2, -0.002, (bb.min.z + bb.max.z) / 2);
    ground.receiveShadow = true; this.group.add(ground);
    this.center = new THREE.Vector3((bb.min.x + bb.max.x) / 2, 0, (bb.min.z + bb.max.z) / 2);
    this.size = new THREE.Vector3(bb.max.x - bb.min.x, H * CM, bb.max.z - bb.min.z);
  }

  // Wall finish: tiles (id from WALL_TILES; wall shape UVs are in metres from the corner and the floor) or paint (hex)
  setWallFinish(i, tile, hex) {
    const m = this.walls[i].mat, t = tile ? wallTileTexture(tile) : null;
    m.map = t?.map ?? null; m.bumpMap = t?.bump ?? null; m.bumpScale = 1.2;
    m.color.set(t ? '#ffffff' : hex); m.roughness = t ? t.rough : 0.93; m.needsUpdate = true;
  }

  setFloor(id) {
    const t = floorTexture(id);
    this.floorMat.map = t.map; this.floorMat.bumpMap = t.bump; this.floorMat.roughness = t.rough; this.floorMat.needsUpdate = true;
    for (const th of [this.threshold, this.winThreshold]) if (th) { if (th.userData.mat0) th.userData.mat0 = this.floorMat; else th.material = this.floorMat; } // threshold of a hidden wall: replace the stored material
  }

  // Skirting, window, door, electrics: rebuilt after their settings change (colour, style, hinge, skirting, electrics).
  // Merely opening the door/window does not rebuild, only setHingeAngle. Old objects are freed from the GPU.
  rebuildFixtures(st) {
    for (const w of this.walls) { disposeTree(w.fixtures); w.fixtures.clear(); delete w.fixtures.userData.hid; } // new objects get hiddenMat at the next section update
    this.hinged = [];
    this.skirtMat.color.set(st.skirting.color === 'wall' ? '#ffffff' : st.skirting.color);
    for (const w of this.walls) {
      // skirting
      if (st.skirting.h > 0) {
        const doors = w.ops.filter(o => !(o.sill > 0)).map(o => [o.offset, o.offset + o.width]);
        let segs = [[0, w.L]];
        for (const [p, q] of doors) segs = segs.flatMap(([s, e]) => (q <= s || p >= e) ? [[s, e]] : [[s, p], [q, e]].filter(([x, y]) => y - x > 1));
        const mat = st.skirting.color === 'wall' ? w.mat : this.skirtMat;
        for (const [s, e] of segs) {
          const sk = rbox(e - s, st.skirting.h, 1.6, 0.3, mat);
          at(sk, (s + e) / 2, st.skirting.h / 2, 0.8); w.fixtures.add(sk);
        }
      }
      for (const o of w.ops) {
        if (o.type === 'window') w.fixtures.add(this.makeWindow(o, w, st.window));
        if (o.type === 'door') w.fixtures.add(this.makeDoor(o, w, st.door));
      }
    }
    // electrics; ceiling cable drops hang from the ceiling (own group, rebuilt with the rest)
    if (this.ceilFix) { disposeTree(this.ceilFix); this.group.remove(this.ceilFix); }
    this.ceilFix = new THREE.Group(); this.ceilFix.visible = st.view.elec; this.ceilFix.userData.elec = true; this.group.add(this.ceilFix);
    if (this.lampFix) { disposeTree(this.lampFix); this.group.remove(this.lampFix); }
    this.lampFix = new THREE.Group(); this.group.add(this.lampFix); this.spotLights = []; // ceiling lights: always shown
    for (const e of this.cfg.electrical) {
      if (e.ceiling && e.kind === 'spot') {
        // surface-mounted spot Ø8.2 × 6 cm (owner's photo): white aluminium can on top (~3.3 cm), frosted acrylic
        // cylinder below (~2.7 cm) that glows on its side and bottom; a wide downward light
        const H = this.cfg.height, x = e.x * CM, z = e.y * CM;
        const can = new THREE.Mesh(new THREE.CylinderGeometry(4.1 * CM, 4.1 * CM, 3.3 * CM, 48), this.spotCanMat);
        can.position.set(x, (H - 1.65) * CM, z); can.castShadow = can.receiveShadow = true; // receive too: the walls and slab keep the sun off them
        const lm = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.45, emissive: 0xfff0dc, emissiveIntensity: 0 });
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(4.0 * CM, 4.0 * CM, 2.7 * CM, 48), lm);
        lens.position.set(x, (H - 3.3 - 1.35) * CM, z); lens.receiveShadow = true;
        const li = new THREE.SpotLight(0xfff1e0, 0, 0, 1.35, 1, 2); li.position.set(x, (H - 6.3) * CM, z);
        li.target.position.set(x, 0, z); li.userData = { circuit: e.circuit || 1, lens: lm };
        this.lampFix.add(can, lens, li, li.target); this.spotLights.push(li);
        continue;
      }
      if (e.ceiling) continue;
      const w = this.walls[e.wall], g = new THREE.Group(); g.visible = st.view.elec;
      const white = new THREE.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.4 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x9a9a98, roughness: 0.6 });
      if (e.kind === 'puszka') {
        // bare installation box (purpose not decided yet): orange rim flush with the wall
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.4 * CM, 3.4 * CM, 0.6 * CM, 24), new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.6 }));
        rim.rotation.x = Math.PI / 2; at(rim, e.offset, e.h, 0.3); g.add(rim);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(2.8 * CM, 24), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
        at(hole, e.offset, e.h, 0.62); g.add(hole);
        w.fixtures.add(g); g.userData.elec = true; continue;
      }
      const k = e.kind === 'gniazdo3' ? 3 : 1;
      for (let j = 0; j < k; j++) {
        const u = e.offset + (j - (k - 1) / 2) * 7.1;
        g.add(at(rbox(8.2, 8.2, 0.9, 0.8, white), u, e.h, 0.45));
        if (e.kind === 'termostat') {
          // Sonoff thermostat: white frame, black glass panel with temperature display
          const tx = this.thermoTex ??= (() => { // drawn once, shared between rebuilds
            const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d');
            x.fillStyle = '#0c0d0f'; x.fillRect(0, 0, 256, 256);
            x.fillStyle = '#eef3f6'; x.font = '300 92px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
            x.fillText('21.5', 120, 112); x.font = '400 34px Arial'; x.fillText('°C', 212, 84);
            x.fillStyle = '#7fb4ff'; x.font = '400 26px Arial'; x.fillText('▲      ⏻      ▼', 128, 205);
            const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return keep(t);
          })();
          const pm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.2 });
          const pn = new THREE.Mesh(new THREE.PlaneGeometry(6.6 * CM, 6.6 * CM), pm); at(pn, u, e.h, 1.36); g.add(pn);
          g.add(at(rbox(7.4, 7.4, 0.4, 0.6, new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.1 })), u, e.h, 1.12));
          continue;
        }
        if (e.kind.startsWith('gniazdo')) {
          const c = new THREE.Mesh(new THREE.CylinderGeometry(2.3 * CM, 2.3 * CM, 0.3 * CM, 24), dark);
          c.rotation.x = Math.PI / 2; at(c, u, e.h, 0.8); g.add(c);
        } else {
          g.add(at(rbox(5.2, 5.2, 0.5, 0.4, white), u, e.h, 1.1));
        }
      }
      w.fixtures.add(g); g.userData.elec = true;
    }
    this.fitDoorStops(st);
  }

  // Door stop: the largest angle at which the leaf with the handle does not hit the adjacent wall, skirting or furniture
  fitDoorStops(st) {
    this.doorMax = null;
    const skH = st.skirting.h > 0 ? st.skirting.h + 0.5 : 0, box = new THREE.Box3(), v = new THREE.Vector3();
    for (const leaf of this.hinged) {
      const h = leaf.userData.hinge; if (h.kind !== 'door') continue;
      const own = this.walls.find(w => w.fixtures.getObjectById(leaf.id));
      const others = this.walls.filter(w => w !== own);
      const meshes = []; leaf.traverse(m => { if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); meshes.push(m); } });
      const hits = () => {
        leaf.updateWorldMatrix(true, true);
        for (const m of meshes) {
          box.copy(m.geometry.boundingBox);
          for (let k = 0; k < 8; k++) {
            v.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).applyMatrix4(m.matrixWorld).divideScalar(CM);
            for (const w of others) {
              // only along the wall's own length: in an L-shaped room (a shaft in the corner) the plane of a short wall
              // runs across the room and through the doorway
              const u = (v.x - w.a[0]) * w.d[0] + (v.z - w.a[1]) * w.d[1]; if (u < -1 || u > w.L + 1) continue;
              const d = (v.x - w.a[0]) * w.n[0] + (v.z - w.a[1]) * w.n[1]; // distance from the wall face into the room
              if (d < (v.y < skH ? 1.9 : 0.3)) return true;
            }
            if (this.doorBlock?.(v)) return true; // furniture (set by the app)
          }
        }
        return false;
      };
      const cur = -leaf.rotation.y / (h.s * h.dir) * 180 / Math.PI;
      let max = (h.max0 ??= h.max);
      while (max > 0) { this.setHingeAngle(leaf, max); if (!hits()) break; max--; }
      h.max = max; this.doorMax = max;
      const open = Math.min(cur, max); this.setHingeAngle(leaf, open);
      if (st.door.open > max) st.door.open = max;
    }
  }

  makeWindow(o, w, ws) {
    const g = new THREE.Group();
    const fc = new THREE.MeshStandardMaterial({ color: ws.frame, roughness: 0.35 });
    const frosted = o.glass === 'mleczna'; // frosted (satin) bathroom glass: glows with daylight, the view shows through muted
    const glass = new THREE.MeshPhysicalMaterial(frosted
      ? { color: 0xf4f6f6, roughness: 0.6, transparent: true, opacity: 0.55, emissive: 0xffffff, emissiveIntensity: 0.14 * (this.dayF ?? 1), side: THREE.DoubleSide } // owner: more see-through — light and outlines show behind it
      : { color: 0xdfeeee, roughness: 0.02, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    this.frostedGlass = frosted ? glass : null;
    const u0 = o.offset, u1 = o.offset + o.width, v0 = o.sill, v1 = o.sill + o.height;
    const fw = 6.5, fd = 8, wc = -Math.min(20, w.t - 6) ; // profile centre, measured into the wall
    const door = !(o.sill > 0), fb = door ? 2 : fw; // garden door: low threshold instead of a bottom frame
    const pf = (uu, vv, ww, hh, mat = fc) => g.add(at(rbox(ww, hh, fd, 0.4, mat), uu, vv, wc));
    pf(u0 + fw / 2, (v0 + v1) / 2, fw, o.height); pf(u1 - fw / 2, (v0 + v1) / 2, fw, o.height);
    pf((u0 + u1) / 2, v1 - fw / 2, o.width - 2 * fw, fw);
    pf((u0 + u1) / 2, v0 + fb / 2, o.width - 2 * fw, fb, door ? new THREE.MeshStandardMaterial({ color: 0x9a9b9d, metalness: 0.8, roughness: 0.35 }) : fc);
    const gy = (v0 + fb + v1 - fw) / 2, gh = o.height - fw - fb; // frame clear opening
    const sw = o.sashWidth || o.width, right = (ws.sashSide || o.sashSide) === 'right';
    const fixedW = o.width - sw;
    const mullU = right ? u0 + fixedW : u1 - fixedW;
    if (fixedW > 0) {
      pf(mullU, gy, 7, gh);
      const fu0 = right ? u0 + fw : mullU + 3.5, fu1 = right ? mullU - 3.5 : u1 - fw;
      // fixed part: fixed sash frame + glass
      g.add(at(rbox(fu1 - fu0, 7.5, 6, 0.5, fc), (fu0 + fu1) / 2, v0 + fb + 3.75, wc + 1));
      g.add(at(new THREE.Mesh(new THREE.BoxGeometry((fu1 - fu0) * CM, gh * CM, 2.4 * CM), glass), (fu0 + fu1) / 2, gy, wc));
      // glazing beads
      for (const [uu, ww] of [[fu0 + 1, 2], [fu1 - 1, 2]]) g.add(at(rbox(ww, gh, 1.5, 0.3, fc), uu, gy, wc + fd / 2));
    }
    // opening sash: hinges on the wall side, handle by the mullion
    const su0 = right ? (fixedW > 0 ? mullU + 3.5 : u0 + fw) : u0 + fw, su1 = right ? u1 - fw : (fixedW > 0 ? mullU - 3.5 : u1 - fw);
    // sash overlaps the outer frame at the top, so the glass reaches as high as in the fixed part
    const hingeU = right ? su1 : su0, dir = right ? -1 : 1, sW = su1 - su0, sH = gh + fw;
    const sash = new THREE.Group(); sash.position.set(hingeU * CM, (v0 + fb) * CM, (wc + fd / 2) * CM);
    const sp = 7.5, sd = 7;
    const sb = (uu, vv, ww, hh) => sash.add(at(rbox(ww, hh, sd, 0.5, fc), uu, vv, -sd / 2 + 1));
    sb(dir * sp / 2, sH / 2, sp, sH); sb(dir * (sW - sp / 2), sH / 2, sp, sH);
    sb(dir * sW / 2, sp / 2, sW - 2 * sp, sp); sb(dir * sW / 2, sH - fw / 2, sW - 2 * sp, fw);
    sash.add(at(new THREE.Mesh(new THREE.BoxGeometry((sW - 2 * sp) * CM, (sH - sp - fw) * CM, 2.4 * CM), glass), dir * sW / 2, (sp + sH - fw) / 2, -sd / 2 + 1));
    const hc = new THREE.MeshStandardMaterial({ color: ws.frame === '#f4f4f2' ? '#f0f0ee' : '#c9c9c9', roughness: 0.3, metalness: 0.4 });
    const hb = at(rbox(3, 6, 1.4, 0.5, hc), dir * (sW - sp / 2), gh / 2, 2.2); sash.add(hb);
    const lever = at(rbox(1.6, 12, 1.2, 0.5, hc), dir * (sW - sp / 2), Math.min(gh / 2, 105 - fb) - 6, 3.4); sash.add(lever);
    hb.position.y = Math.min(gh / 2, 105 - fb) * CM; // handle at a typical height
    sash.rotation.y = -dir * (ws.open || 0) * Math.PI / 180;
    sash.userData.hinge = { kind: 'window', dir, s: 1, max: 90 };
    this.hinged.push(sash);
    g.add(sash);
    // glass receives no shadows (otherwise the reveal's shadow shows on the glass as a diagonal smear)
    g.traverse(m => { if (m.isMesh && m.material === glass) m.castShadow = m.receiveShadow = false; });
    // opening mask: the landscape is visible through it
    const mk = at(new THREE.Mesh(new THREE.PlaneGeometry(o.width * CM, o.height * CM), maskMaterial(STENCIL.window)), (u0 + u1) / 2, (v0 + v1) / 2, wc);
    mk.renderOrder = 1; g.add(mk);
    if (door) {
      // floor in the reveal up to the threshold
      const th = at(new THREE.Mesh(new THREE.PlaneGeometry(o.width * CM, (-wc - fd / 2) * CM), this.floorMat), (u0 + u1) / 2, 0.05, (wc + fd / 2) / 2);
      th.rotation.x = -Math.PI / 2; th.receiveShadow = true; floorStripUV(th, w); g.add(th); this.winThreshold = th;
    }
    if (!door) this.revealFinish(g, o, w, wc - fd / 2, wc + fd / 2, ws.sill === 'tile');
    // interior window sill board (only for windows with a raised sill); 'tile' — the reveal bottom is tiled flush
    // like the reveal sides (revealFinish), so no board
    if (!door && ws.sill !== 'none' && ws.sill !== 'tile') {
      const sm = new THREE.MeshStandardMaterial({ color: ws.sill, roughness: 0.4 });
      const depth = -wc + 4; // from the frame to the wall face + 4 cm overhang
      g.add(at(rbox(o.width + 6, 2.2, depth, 0.4, sm), (u0 + u1) / 2, v0 - 1.1, wc + depth / 2 - 0.0));
    }
    return g;
  }

  // Window reveal finish. Inside (frame → room): the wall finish (Carrara tiles) on the sides, head and — for a tiled
  // sill — the bottom, with UVs in metres like the wall so the tiles stay upright. Outside (facade → frame): plastered
  // reveal and an anthracite powder-coated sheet sill (RAL 7016) with a slope, drip nose and end caps.
  revealFinish(g, o, w, zOut, zIn, tileBottom) {
    const u0 = o.offset, u1 = o.offset + o.width, v0 = o.sill, v1 = o.sill + o.height, e = 0.12; // e: off the wall mesh
    const plane = (mat, len, wid, uv) => {
      const geo = new THREE.PlaneGeometry(len * CM, wid * CM), a = geo.attributes.uv;
      for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * len * CM, uv[1] + a.getY(i) * wid * CM);
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m;
    };
    // inside: depth 0 … zIn (negative), sides use (depth, v) so tile rows match the wall; head/bottom use (u, depth)
    const din = -zIn;
    if (din > 0.5) {
      const tm = w.mat; // the wall's own material: follows the tile/paint choice
      for (const [u, s] of [[u0 + e, 1], [u1 - e, -1]]) {
        const p = at(plane(tm, din, o.height, [0, v0 * CM]), u, (v0 + v1) / 2, zIn / 2); p.rotation.y = s * Math.PI / 2; g.add(p);
      }
      const top = at(plane(tm, o.width, din, [u0 * CM, 0]), (u0 + u1) / 2, v1 - e, zIn / 2); top.rotation.x = Math.PI / 2; g.add(top);
      if (tileBottom) { const bt = at(plane(tm, o.width, din, [u0 * CM, 0]), (u0 + u1) / 2, v0 + e, zIn / 2); bt.rotation.x = -Math.PI / 2; g.add(bt); }
    }
    // outside: facade face −w.t … zOut
    const t = w.t, dout = t + zOut; if (dout < 0.5) return;
    const plaster = new THREE.MeshStandardMaterial({ color: 0xe9e7e2, roughness: 0.97 });
    const zc = (-t + zOut) / 2;
    for (const [u, s] of [[u0 + e, 1], [u1 - e, -1]]) {
      const p = at(new THREE.Mesh(new THREE.PlaneGeometry(dout * CM, o.height * CM), plaster), u, (v0 + v1) / 2, zc); p.rotation.y = s * Math.PI / 2; p.receiveShadow = true; g.add(p);
    }
    const hd = at(new THREE.Mesh(new THREE.PlaneGeometry(o.width * CM, dout * CM), plaster), (u0 + u1) / 2, v1 - e, zc); hd.rotation.x = Math.PI / 2; hd.receiveShadow = true; g.add(hd);
    // sheet sill: 4 cm past the facade, 5° slope outwards, 3 cm drip nose, end caps
    const sm = new THREE.MeshStandardMaterial({ color: 0x383e42, metalness: 0.35, roughness: 0.55 });
    // sits on the masonry: back edge against the frame, front edge just above the opening bottom at the facade
    const len = dout + 4, fall = Math.tan(5 * Math.PI / 180) * len, sill = new THREE.Group();
    sill.position.set((u0 + u1) / 2 * CM, (v0 + fall + 0.3) * CM, zOut * CM); sill.rotation.x = -5 * Math.PI / 180; g.add(sill);
    const sb = (ww, hh, dd, y, z) => { const m = rbox(ww, hh, dd, 0.1, sm); m.position.set(0, y * CM, z * CM); sill.add(m); };
    sb(o.width - 0.4, 0.2, len, 0, -len / 2);                // top sheet
    sb(o.width - 0.4, 3, 0.2, -1.4, -len + 0.1);             // drip nose
    for (const s of [-1, 1]) { const c = rbox(0.3, 1.6, len - 0.4, 0.1, sm); c.position.set(s * (o.width / 2 - 0.35) * CM, 0.7 * CM, (-len / 2 - 0.2) * CM); sill.add(c); } // end caps
  }

  makeDoor(o, w, ds) {
    const g = new THREE.Group();
    const col = new THREE.MeshStandardMaterial({ color: ds.color, roughness: 0.45 });
    const u0 = o.offset, u1 = o.offset + o.width, t = w.t, H = o.height, jw = 3;
    // door frame + architraves
    g.add(at(rbox(jw, H, t + 2, 0.3, col), u0 + jw / 2, H / 2, -t / 2));
    g.add(at(rbox(jw, H, t + 2, 0.3, col), u1 - jw / 2, H / 2, -t / 2));
    g.add(at(rbox(o.width, jw, t + 2, 0.3, col), (u0 + u1) / 2, H - jw / 2, -t / 2));
    for (const ww of [0.6, -t - 0.6]) {
      g.add(at(rbox(7, H + 6, 1.2, 0.4, col), u0 - 3.5 + jw, (H + 6) / 2, ww));
      g.add(at(rbox(7, H + 6, 1.2, 0.4, col), u1 + 3.5 - jw, (H + 6) / 2, ww));
      g.add(at(rbox(o.width + 14 - 2 * jw, 7, 1.2, 0.4, col), (u0 + u1) / 2, H + 3.5 - jw + 3, ww));
    }
    // threshold: keeps the floor continuous
    this.threshold = at(new THREE.Mesh(new THREE.PlaneGeometry(o.width * CM, (t + 2) * CM), this.floorMat), (u0 + u1) / 2, 0.05, -t / 2);
    this.threshold.rotation.x = -Math.PI / 2; this.threshold.receiveShadow = true; floorStripUV(this.threshold, w); g.add(this.threshold);
    // opening mask: the corridor is visible through it
    const mk = at(new THREE.Mesh(new THREE.PlaneGeometry((o.width - 2 * jw) * CM, (H - jw) * CM), maskMaterial(STENCIL.door)), (u0 + u1) / 2, (H - jw) / 2, -t / 2);
    mk.renderOrder = 1; g.add(mk);

    // door leaf
    // gap under the leaf: 1 cm; a bathroom undercut (o.undercut) raises the bottom edge for ventilation
    const gap = 1 + (o.undercut || 0), lw = o.width - 2 * jw - 0.4, lh = H - jw - 0.2 - gap, th = 4;
    const startHinge = (ds.hinge || o.hinge) === 'start', inward = ds.swing !== 'out';
    const hU = startHinge ? u0 + jw + 0.2 : u1 - jw - 0.2, dir = startHinge ? 1 : -1;
    const wPivot = inward ? -0.3 : -t + 0.3;
    const leaf = new THREE.Group(); leaf.position.set(hU * CM, gap * CM, wPivot * CM);
    const lz = inward ? -th / 2 : th / 2; // leaf thickness towards the wall
    const L = (uu, vv, ww, hh, dd, m = col, zz = lz, r = 0.3) => leaf.add(at(rbox(ww, hh, dd, r, m), dir * uu, vv, zz));
    if (ds.style === 'gladkie') L(lw / 2, lh / 2, lw, lh, th);
    else if (ds.style === 'vector-b') {
      // flush, flat leaf; 3 full-height vertical grooves, 12/14/16 cm from the lock edge
      L(lw / 2, lh / 2, lw, lh, th, col, lz, 0.15);
      const gm = new THREE.MeshStandardMaterial({ color: new THREE.Color(ds.color).multiplyScalar(0.7), roughness: 0.7 });
      for (const off of [12, 14, 16]) for (const side of [1, -1])
        leaf.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.35 * CM, (lh - 0.3) * CM, 0.1 * CM), gm), dir * (lw - off), lh / 2, lz + side * (th / 2 + 0.02)));
    }
    else if (ds.style === 'ryflowane') {
      L(lw / 2, lh / 2, lw, lh, th - 1.2);
      const n = Math.floor((lw - 4) / 3.2), rib = new THREE.CylinderGeometry(0.8 * CM, 0.8 * CM, (lh - 2) * CM, 10);
      const ribs = new THREE.InstancedMesh(rib, col, n * 2), m4 = new THREE.Matrix4();
      let k = 0;
      for (const side of [1, -1]) for (let i = 0; i < n; i++) {
        m4.makeTranslation(dir * (2 + 1.6 + i * 3.2) * CM, lh / 2 * CM, (lz + side * (th / 2 - 0.9)) * CM); ribs.setMatrixAt(k++, m4);
      }
      ribs.castShadow = true; leaf.add(ribs);
    } else {
      // stiles/rails + panels / glass
      const st = 12, rt = 12, rb = 20, rm = 16, vm = 100;
      L(st / 2, lh / 2, st, lh, th); L(lw - st / 2, lh / 2, st, lh, th);
      L(lw / 2, lh - rt / 2, lw - 2 * st, rt, th); L(lw / 2, rb / 2, lw - 2 * st, rb, th); L(lw / 2, vm, lw - 2 * st, rm, th);
      const pw = lw - 2 * st, ph1 = vm - rm / 2 - rb, ph2 = lh - rt - vm - rm / 2;
      L(lw / 2, rb + ph1 / 2, pw, ph1, 1.8, col, lz, 0.2);
      if (ds.style === 'przeszklone') {
        const fr = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f3, roughness: 0.55, transparent: true, opacity: 0.55 });
        leaf.add(at(new THREE.Mesh(new THREE.BoxGeometry(pw * CM, ph2 * CM, 0.8 * CM), fr), dir * lw / 2, vm + rm / 2 + ph2 / 2, lz));
      } else L(lw / 2, vm + rm / 2 + ph2 / 2, pw, ph2, 1.8, col, lz, 0.2);
    }
    // handle with rose, on both sides
    const [, hcol, met, rough] = HANDLE_COLORS.find(h => h[0] === ds.handle) || HANDLE_COLORS[0];
    const hm = new THREE.MeshStandardMaterial({ color: hcol, metalness: met, roughness: rough });
    const hu = dir * (lw - 6);
    for (const side of [1, -1]) {
      const face = lz + side * (th / 2);
      let ros;
      if (ds.style === 'vector-b') ros = rbox(5, 5, 0.9, 0.3, hm);
      else { ros = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * CM, 2.6 * CM, 0.9 * CM, 24), hm); ros.rotation.x = Math.PI / 2; }
      leaf.add(at(ros, hu, 104, face + side * 0.45));
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * CM, 0.8 * CM, 5 * CM, 12), hm); neck.rotation.x = Math.PI / 2;
      leaf.add(at(neck, hu, 104, face + side * 2.8));
      leaf.add(at(rbox(13, 1.8, 1.6, 0.7, hm), hu - dir * 6, 104, face + side * 5));
      if (ds.style !== 'vector-b') {
        const kr = new THREE.Mesh(new THREE.CylinderGeometry(2 * CM, 2 * CM, 0.8 * CM, 20), hm); kr.rotation.x = Math.PI / 2;
        leaf.add(at(kr, hu, 89, face + side * 0.4));
      }
    }
    // hinges (concealed on flush doors)
    if (ds.style !== 'vector-b') for (const vv of [22, lh - 22]) {
      const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.75 * CM, 0.75 * CM, 10 * CM, 12), hm);
      leaf.add(at(hg, -dir * 0.3, vv, inward ? 0.2 : -0.2));
    }
    const a = (ds.open || 0) * Math.PI / 180;
    leaf.rotation.y = (inward ? -1 : 1) * dir * a;
    leaf.userData.hinge = { kind: 'door', dir, s: inward ? 1 : -1, max: 90 };
    this.hinged.push(leaf);
    g.add(leaf);
    return g;
  }

  // Set the leaf angle (door/window) without rebuilding
  // Open the door ('door') or window sash ('window') without rebuilding, from the panel slider
  setOpen(kind, deg) { for (const o of this.hinged) if (o.userData.hinge.kind === kind) this.setHingeAngle(o, Math.min(deg, o.userData.hinge.max)); }
  setHingeAngle(obj, deg) {
    const h = obj.userData.hinge;
    obj.rotation.y = -h.s * h.dir * deg * Math.PI / 180;
  }
  // Opening angle from a world-space point: vector from the hinge to the cursor
  hingeAngleFrom(obj, world) {
    const h = obj.userData.hinge, p = obj.parent.worldToLocal(world.clone()).sub(obj.position);
    const a = Math.atan2(h.s * p.z, h.dir * p.x) * 180 / Math.PI;
    return Math.max(0, Math.min(h.max, a));
  }

  // Floor-plan obstacles (cm): window sills protruding 4 cm into the room (none when the sill is tiled flush)
  obstacles(sill) {
    const out = [];
    // parts of the bounding box outside the plan (e.g. a shaft in a corner): solid from floor to ceiling. Grid cells
    // between the plan's distinct x / y coordinates; a cell whose centre lies outside the polygon is blocked.
    const P = this.cfg.points, xs = [...new Set(P.map(p => p[0]))].sort((a, b) => a - b), ys = [...new Set(P.map(p => p[1]))].sort((a, b) => a - b);
    const inside = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++)
      if (!inside((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) out.push({ x0: xs[i], x1: xs[i + 1], y0: ys[j], y1: ys[j + 1], h0: 0, h1: this.cfg.height, name: 'ściana' });
    if (sill === 'none' || sill === 'tile') return out;
    for (const w of this.walls) for (const o of w.ops) {
      if (o.type !== 'window' || !(o.sill > 0)) continue; // garden doors have no sill
      const pts = [];
      for (const u of [o.offset - 3, o.offset + o.width + 3]) for (const ww of [0, 4])
        pts.push([w.a[0] + w.d[0] * u + w.n[0] * ww, w.a[1] + w.d[1] * u + w.n[1] * ww]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      out.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), h0: 0, h1: o.sill + 1, name: 'parapet' });
    }
    return out;
  }

  // For mirrors: show every hidden wall (and its door, window, boxes) and the ceiling while the reflection renders —
  // the mirror must see the whole room, not the section cut for the camera. Returns the function that undoes it.
  revealAll() {
    const undo = [];
    for (const w of this.walls) if (w.hidden) {
      undo.push([w.mesh, w.mesh.material]); w.mesh.material = w.mats;
      w.fixtures.traverse(o => { if (o.isMesh && o.userData.mat0) { undo.push([o, o.material]); o.material = o.userData.mat0; } });
    }
    const ceil = this.ceiling.visible; this.ceiling.visible = true;
    return () => { for (const [o, m] of undo) o.material = m; this.ceiling.visible = ceil; };
  }

  // Section view: hide the walls that block the camera's view
  updateCutaway(cam, mode) {
    for (const w of this.walls) {
      const v = cam.position.clone().sub(w.mid3);
      const hide = mode === 'auto' && v.dot(w.n3) < -0.05;
      w.mesh.material = hide ? this.hiddenMat : w.mats;
      w.mesh.castShadow = true;
      // door, window, skirting, boxes: an invisible material instead of visible=false (same as the wall itself).
      // A hidden object would not cast shadows; this way a closed door still blocks light from the corridor and the sun.
      if (w.fixtures.userData.hid !== hide) {
        w.fixtures.traverse(o => {
          if (o.isMesh) {
            if (hide) { o.userData.mat0 ??= o.material; o.material = this.hiddenMat; }
            else if (o.userData.mat0) { o.material = o.userData.mat0; delete o.userData.mat0; }
          } else if (o.isLine || o.isSprite || o.isPoints) o.visible = !hide;
        });
        w.fixtures.userData.hid = hide;
      }
      w.hidden = hide;
    }
  }
}
