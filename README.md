# WC 3D

An interactive 3D model of a separate toilet room (199 × 143 cm finished, 260 cm high, with a 43 × 60 cm ventilation
shaft in the corner by the door) that runs in the browser, built with Three.js. It reuses the engine and several
fixtures of [lazienka-3d](https://github.com/sq2cet/lazienka-3d) (itself built on
[gabinet-3d](https://github.com/sq2cet/gabinet-3d)): orbit and zoom the view, drag fixtures around, open doors and
drawers by dragging them, switch wall tiles or paint, flooring and the ceiling spot (with a dimmer) in the side panel.

The user interface is in Polish.

**Status:** room shell (from the owner's hand sketch, averaged, minus 2 cm of plaster per face), door with an 80 cm
leaf opening into the corridor, the same wall and floor tiles as the bathroom, one ceiling spot. Fixtures (all
movable): the bathroom's wall-hung WC on the tiled frame box (hinged seat and lid, working flush buttons), a 60 cm IKEA
wash-basin cabinet with sliding drawers and the Talis E mixer (click the lever: running water), a mirror set flush
into the tiles, an Electrolux washer-dryer whose door opens to show the drum, two IKEA ENHET wall cabinets stacked above it,
sockets in the installation boxes, a towel hook with a small towel, a toilet-roll holder with a roll and an EBERG ENSO 100 fan with a glass front on the
shaft. The room has no window, so there is no daylight: only the ceiling spot (and the corridor through the open door)
lights it.

## Running locally

The site is plain static files: nothing to install, no build step. ES modules need an HTTP server
(opening `index.html` via `file://` will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Three.js 0.160 is loaded from the jsDelivr CDN through the `importmap` in `index.html`, so an internet connection is required.

Settings and the layout are saved in the browser's `localStorage` (key `wc3d-v1`, separate from gabinet-3d and lazienka-3d),
so every visitor has their own layout. "Kopiuj układ (JSON)" copies the current layout to the clipboard.

## Controls

| Action | How |
|---|---|
| Orbit the view | drag the background |
| Zoom | mouse wheel |
| Pan | right mouse button |
| Move a piece | drag it |
| Rotate a piece | right button / Ctrl + drag, the orange ring, keys R (90°), Q/E (15°) |
| Doors, drawers, lids | drag the part |

## Conventions (carried over from gabinet-3d)

Geometry and data
- Config in centimetres, scene in metres (`CM = 0.01`). Plan x → scene x, plan y → scene z; the first wall faces north.
- `ROOM.points` are the finished inner wall faces (raw sketch minus 2 cm of plaster); wall thickness per wall. A plan may
  be L-shaped: the part of its bounding box outside the polygon (here the shaft) is a solid obstacle.
- Heights read from construction photos are measured from the bare slab and converted to the finished floor
  (`ROOM.screed`, ~17 cm of screed with underfloor heating). Items marked `fin` are already measured from the finished floor.
- Dimensions from manufacturers win; anything estimated from photos is noted in the module header and in the
  "Źródła i założenia" panel.

Behaviour
- Nothing passes through walls (the shaft included), windows or other pieces. A piece that already overlaps (old layout, re-shown item)
  may move out but never further in.
- Every moving part (door leaf, washer-dryer door, cabinet doors, drawers, WC seat and lid) opens by dragging and stops
  at the first obstacle; the room door has a computed stop angle that accounts for walls (along their own length) and
  furniture.
- Wall-hung items have an adjustable height; ceiling items an adjustable drop.
- All stored state is validated on load (`fix()` in app.js): unknown values fall back to defaults.

Look
- Wall paint palette uses light shades only.
- Wood is matte, never glossy, and must show grain (the vanity's oak effect is a texture from IKEA's product photo).
- Floors are realistic textures built from manufacturer sample photos, straight lay (never herringbone).
- Lighting: the sun is computed astronomically for central Poland (date chips + hour slider, CET/CEST). The ceiling is
  assumed present even when hidden, and walls hidden by the cutaway still cast shadows. Shadows are soft (VSM, radius 4).
  Lamp light should bounce off the ceiling (diffuse fill), not only shine directly. A room without a window (this one)
  gets no daylight at all: the sun and sky stay at night and the day / time controls are hidden; the spot's bounce and
  the environment reflections follow the lamp.

Code
- Comments, README and commit messages in English; UI text in Polish.
- One module per piece of furniture in `js/furniture/`, registered in `index.js` (contract documented in `common.js`).
- Rebuilt models release GPU memory (`disposeTree`); shared materials and textures are marked with `keep()`.
- Door, window, terrace and outside-view panel sections appear only when `ROOM.openings` contains a door or window;
  the electrical toggle only when `ROOM.electrical` has wall boxes (ceiling spots do not count).
- Public code gives only a generalised location ("central Poland", 52.0° N 18.5° E).
- Construction photos stay in `ref/`, which is never committed.

## Structure

```
index.html              page, styles, importmap
js/config.js            room geometry (plan, openings, electrical fixtures) and the default layout, in cm
js/room.js              walls, floor, ceiling, door, window, skirting, sockets; cutaway (hiding walls facing the camera)
js/outside.js           the world outside the window (terrace, lawn, meadow, forest, sky) and the corridor behind the door
js/textures.js          floor and wall tile textures; GPU resource disposal helpers
js/app.js               scene, state, settings panel, collisions, dragging, lighting and the sun
js/furniture/common.js  shared materials and geometry helpers; the furniture module contract
js/furniture/*.js       one module per piece, registered in index.js
assets/plytki/          wall and floor tile textures (colour, relief, thumbnail)
assets/podlogi/         corridor vinyl plank texture
assets/meble/           furniture textures (vanity oak effect)
assets/taras/           terrace decking tiles
```

## Adding a piece

1. Create `js/furniture/<name>.js` exporting `{ id, name, dims: { w, d, h }, build(params) }`.
   `build` returns a `THREE.Group` whose origin is the centre of the base on the floor, front facing +z, in metres.
   The optional fields (`collide`, `variants`, `actions`, `presses`, `size`, `wall`, `ceiling`, `surface`) are documented at the top of
   `js/furniture/common.js`.
2. Add it to `CATALOG` in `js/furniture/index.js`.
3. Add an entry to `LAYOUT` in `js/config.js` (position in cm, rotation in degrees).

## Data sources

- Room: the owner's hand sketch (raw walls ~203 × 147 cm, averaged; minus 2 cm of plaster on every face), shaft
  43 × 60 cm, door opening 87 cm finished (91 cm raw) with an 80 cm leaf; installation boxes from construction photos.
- Tiles, door, ceiling spot, WC (Geberit AquaClean Alba on a Duofix Sigma frame, Sigma30 plate), Talis E mixer and the
  flush mirror: as in lazienka-3d (see its README).
  The WC box-in is 65 cm wide here: 5 cm narrower on the vanity side (owner); the bowl and plate stay on the frame's
  axis, 2.5 cm off the box-in's centre.
- Wash-basin cabinet: IKEA ÄNGSJÖN / BACKSJÖN 60 × 48 × 69 cm, high-gloss white (oak effect s29629444 as a variant): sizes from the IKEA product
  page; built like the 80 cm model (assembly instructions AA-2381347 / AA-2356738) with a bowl 20 cm narrower. Top of
  the basin at 99 cm (owner's layout).
- Washer-dryer: Electrolux 900 EW9WN161BCE (10 / 6 kg, heat pump): 59.7 × 87 × 63.6 cm, 66 cm deep with protruding
  parts (retailer data) — the model takes the 66 cm, so the back keeps its clearance from the wall. Look from the
  owner's photos (black control band, detergent drawer, chrome knob, round door with tinted glass hinged on the left);
  the door opens up to 175° and stops at obstacles.
- Fan: EBERG ENSO 100 W HYGRO LED, white, tempered-glass front with a temperature / humidity display: 160 × 140 × 38 mm,
  Ø 97 mm spigot (product data sheet); on the side of the shaft, bottom at ~217 cm (owner's layout).
- Wall cabinets: 2 × IKEA ENHET 60 × 32 × 75 cm, white (40623025): sizes from the IKEA product page (31.6 cm deep), one
  handleless overlay door each; the two shelves are an assumption. Stacked above the washer-dryer (the lower one from
  105 cm, the upper one ends ~4 cm below the ceiling), opening to the right (owner).
- Toilet-roll holder: IKEA BROGRUND stainless steel, 14 × 9 × 6 cm (00328540): sizes from the IKEA product page, shape
  from the product photos; with a Ø 12 cm roll whose loose end hangs down the front (the roll is a variant). On the far wall beside the WC (owner).
- Sockets: generic IP44 sockets with a flap in the two installation boxes from the construction photos; towel hook:
  IKEA BROGRUND with a small IKEA GULVIAL towel, as in lazienka-3d.
- Default layout: the owner's arrangement — washer-dryer in the alcove beside the shaft, the WC opposite it, the
  vanity with the mirror to the right of the WC, in the corner by the door.
- Corridor behind the door: vinyl planks as in the office's default view (Quick-Step Liv Country Charm Medium Brown).
