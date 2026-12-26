// Room configuration. All dimensions in centimetres.
// Plan: x to the right (east), y down (south). Points are the FINISHED inner faces (plaster 2 cm on every raw face).
// Source: owner's hand sketch (raw walls; hand-made, so averaged) + construction photos.
//   Raw: 200 wide at the far wall, 43 + 163 = 206 along the door wall → 203 averaged; 147 deep along the right wall;
//   ventilation shaft in the door-side left corner 43 wide, its face 83 from the far wall (147 − 83 = 64 deep);
//   door opening 91 right next to the shaft. Finished = raw − 2 cm of plaster on each face.

export const ROOM = {
  name: 'WC',
  note: 'Szkic właściciela (surowe ściany, uśrednione, minus 2 cm tynku z każdej strony) → 199 × 143 cm, szacht wentylacyjny 43 × 60 cm w narożniku przy drzwiach; puszki ze zdjęć z budowy.',
  height: 260, // from the finished floor, as in the bathroom on the same storey (assumption)
  // Construction photos show the bare slab; the finished floor (screed with underfloor heating) is ~17 cm higher.
  screed: 17,

  // Wall i runs from points[i] to points[i+1]; wall 0 (y = 0) is the far wall opposite the door.
  // (43, 83) is a reflex corner: the shaft's two faces (walls 3 and 4) are solid back to the outer walls.
  points: [[0, 0], [199, 0], [199, 143], [43, 143], [43, 83], [0, 83]],
  walls: [
    { name: 'Ściana naprzeciw drzwi', thickness: 12 },  // partition: 11.5 cm block + plaster (assumed)
    { name: 'Ściana z WC', thickness: 12 },             // cable loop for the WC low in the middle (photo)
    { name: 'Ściana z drzwiami', thickness: 13.5 },     // corridor wall, as in the bathroom
    { name: 'Szacht — bok', thickness: 43 },            // ventilation shaft (grey blocks in the photo), solid to the outer wall
    { name: 'Szacht — front', thickness: 60 },
    { name: 'Ściana z umywalką', thickness: 12 },       // box in the middle (photo 1)
  ],

  // offset = distance from points[wall] to the edge of the opening, along the wall.
  // Door: raw opening 91 next to the shaft → 87 finished (x 43–130); wall 2 runs east → west, so the offset is from the
  // right wall: 199 − 130 = 69. Hinges on the right jamb, swing into the corridor (owner's sketch); leaf 80 (owner),
  // same Porta Vector B as the bathroom with the ventilation undercut.
  openings: [
    { id: 'drzwi', type: 'door', wall: 2, offset: 69, width: 87, height: 207, hinge: 'start', swing: 'out', undercut: 1.5 },
  ],

  // Electrical fixtures fixed in the room (wall boxes would be read from construction photos, h from the bare slab;
  // kind 'puszka' = a bare box whose purpose is not known yet). Here only the ceiling spot is left.
  electrical: [
    // the two installation boxes from the photos hold sockets — movable items in LAYOUT ('gniazdo-pralka', 'gniazdo')
    // the low cable loop in the middle of the WC wall (photo 4) feeds the AquaClean behind the box-in — not drawn
    // ceiling: one light point (owner: one spot; cable runs from the door-side corner over the ceiling, photo 3)
    { ceiling: true, x: 110, y: 70, kind: 'spot', circuit: 1 },
  ],

  outside: { deckShift: 0 },

  // Finishes as in the bathroom (owner): wall tiles laid vertically (portrait), floor tiles; grout 2 mm.
  finish: { wallTile: 'naos-bianco-mat', grout: 0.2 },
};

// Convert photo-based heights to the finished-floor level
for (const o of ROOM.openings) if (o.type === 'window') {
  const top = o.sill + o.height;
  o.sill = Math.max(0, o.sill - ROOM.screed); o.height = top - ROOM.screed - o.sill;
}
for (const e of ROOM.electrical) if (!e.ceiling && !e.fin) e.h -= ROOM.screed; // fin: height already measured from the finished floor

// Furniture layout (drag with the mouse): x, y = base centre on the plan (cm),
// rot = rotation in degrees (0 = furniture front faces down the plan), elev = mounting height (cm).
export const LAYOUT = [
  // Owner's default layout (exported from the app): washer-dryer in the alcove beside the shaft with the ENHET wall
  // cabinet above it, the WC opposite, the vanity to the right of the WC in the corner by the door, one long mirror
  // over the WC box-in and the vanity.
  // Same Geberit Alba on the Sigma frame with the tiled box-in and Sigma30 plate as in the bathroom; the box-in 5 cm
  // narrower on the vanity side (owner) — x / y is the box-in's centre
  { id: 'wc', type: 'geberit-alba', x: 160.8, y: 32.5, rot: -90, joints: { klapa: 37 } }, // bowl axis at y 35; box-in y 0–65
  // IKEA ÄNGSJÖN / BACKSJÖN 60 with the same Talis E mixer
  { id: 'umywalka', type: 'angsjon-backsjon-60', x: 175, y: 106.4, rot: -90, elev: 30, joints: { 'szuflada-gorna': 0, 'szuflada-dolna': 17 } },
  // mirror set flush into the tiles, 140 × 80, just above the box-in
  { id: 'lustro', type: 'lustro', x: 198.9, y: 73, rot: -90, elev: 121, w: 140, h: 80 },
  // Electrolux EW9WN161BCE washer-dryer in the alcove, facing the WC (66 cm deep with the hoses, so it stands proud of
  // the shaft); door hinged on its left, left ajar
  { id: 'pralka', type: 'electrolux-ew9wn161bce', x: 33, y: 45.1, rot: 90, joints: { drzwi: 20 } },
  // IKEA ENHET 60 × 32 × 75 wall cabinet above the washer-dryer, opening to the right, door half open (owner's layout)
  { id: 'szafka', type: 'enhet-60x32x75', x: 15.8, y: 38.4, rot: 90, elev: 105, strona: 'prawa', joints: { drzwi: 56 } },
  // a second ENHET straight above it (owner), up to ~4 cm below the ceiling, door ajar
  { id: 'szafka-2', type: 'enhet-60x32x75', x: 15.8, y: 38.2, rot: 90, elev: 181.2, strona: 'prawa', joints: { drzwi: 41 } },
  // sockets in the installation boxes from the construction photos (moved by the owner): in the alcove behind the
  // washer-dryer, and on the WC wall by the door-wall corner, below the mirror
  { id: 'gniazdo-pralka', type: 'gniazdo', x: 1.1, y: 39.2, rot: 90, elev: 91 },
  { id: 'gniazdo', type: 'gniazdo', x: 197.9, y: 133.4, rot: -90, elev: 107 },
  // BROGRUND hook with a small GULVIAL towel, on the door wall beside the vanity
  { id: 'hak', type: 'brogrund-hak', x: 183.9, y: 141, rot: -180, elev: 94, recznik: 'gulvial', rozmiar: 'maly' },
  // IKEA BROGRUND toilet-roll holder with a roll, on the far wall beside the WC (owner: on the wall)
  { id: 'papier', type: 'brogrund-papier', x: 128, y: 4.5, rot: 0, elev: 62 },
  // EBERG ENSO 100 on the shaft, high up (the duct runs inside the shaft)
  { id: 'wentylator', type: 'eberg-enso-100', x: 44.9, y: 125.2, rot: 90, elev: 217 },
];
