/* RPGAtlas — src/shared/hd-camera.ts
   Pure camera math for the live HD-2D viewport (Phase 3 Stage C) and for
   tap-to-move on HD-2D maps in the player (pickTile).

   The viewport drives the Phase 2 three.js renderer through its
   available/setMap/renderFrame surface. That renderer computes its own camera
   matrices internally (see three-renderer.ts renderFrame); it does not expose a
   world<->screen projection. To place draggable light gizmos over the WebGL
   canvas we replicate exactly the camera the renderer builds — a fixed-azimuth
   perspective looking down +Z with a variable pitch (tilt) and zoom — as a set
   of orthonormal basis vectors, then forward-project (world -> screen, for the
   handle positions) and unproject onto the ground plane (screen -> world, for
   dragging / placing lights).

   Everything here is pure and import-free so it is unit-tested in isolation
   (tests-unit/editor-hd-camera.test.ts) — the project/unproject round-trip is
   what makes the gizmos land where the light actually renders. The math mirrors
   renderFrame's `eye`/`lookAt` construction and the classic renderer's basis
   (right = worldUp x back, up = back x right).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

export const HD_FOV = Math.PI / 4; // 45° vertical FOV — matches the renderer's FOV

/** The lens of maps that never show what is past their edges (hd2d.edge "fill"):
 *  so narrow, from so far away, that the ground in view is as good as a rectangle.
 *  With the normal lens the back of the picture is twice as wide as the front, so
 *  no camera could both stay on the map and keep a hero in its corners in sight. */
export const FAR_LENS = Math.PI / 360;

export type Vec3 = [number, number, number];

export interface ViewCam {
  eye: Vec3;
  tX: number; // camera look-at center X (world px)
  tZ: number; // camera look-at center Z (world px)
  right: Vec3;
  up: Vec3;
  fwd: Vec3; // view forward, toward the scene (= -back)
  tanHalf: number;
  aspect: number;
  w: number;
  h: number;
}

function dot(a: Vec3, b: Vec3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

/** Clamp tilt/zoom the same way renderFrame does, so the gizmo camera and the
 *  rendered camera never diverge at the extremes. */
export function clampTilt(deg: number): number { return Math.min(89, Math.max(25, deg)); }
export function clampZoom(z: number): number { return Math.max(0.25, Math.min(4, z)); }

/** Build the viewport camera for a look-at center (camX, camY = top-left of the
 *  visible world box, matching renderFrame's camX/camY), viewport pixel size,
 *  zoom and tilt. */
export function makeCam(
  camX: number, camY: number, w: number, h: number, zoom: number, tiltDeg: number, lens = HD_FOV,
): ViewCam {
  const pitch = (clampTilt(tiltDeg) * Math.PI) / 180;
  const z = clampZoom(zoom);
  const dist = h / 2 / Math.tan(lens / 2) / z;
  const tX = camX + w / z / 2;
  const tZ = camY + h / z / 2;
  const eye: Vec3 = [tX, dist * Math.sin(pitch), tZ + dist * Math.cos(pitch)];

  // back = normalize(eye - target), target = (tX, 0, tZ)
  let bx = eye[0] - tX, by = eye[1], bz = eye[2] - tZ;
  const bl = Math.hypot(bx, by, bz) || 1;
  bx /= bl; by /= bl; bz /= bl;
  // right = normalize(worldUp x back) = normalize([bz, 0, -bx])
  let rx = bz, ry = 0, rz = -bx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  // up = back x right  (renderer's y = z x x)
  const ux = by * rz - bz * ry, uy = bz * rx - bx * rz, uz = bx * ry - by * rx;

  return {
    eye, tX, tZ,
    right: [rx, ry, rz], up: [ux, uy, uz], fwd: [-bx, -by, -bz],
    tanHalf: Math.tan(lens / 2), aspect: w / h, w, h,
  };
}

/** Forward-project a world point to viewport pixels. `visible` is false when
 *  the point is at/behind the camera plane. */
export function projectToScreen(cam: ViewCam, world: Vec3): { sx: number; sy: number; visible: boolean } {
  const rel: Vec3 = [world[0] - cam.eye[0], world[1] - cam.eye[1], world[2] - cam.eye[2]];
  const d = dot(rel, cam.fwd);
  if (d <= 1e-3) return { sx: 0, sy: 0, visible: false };
  const ndcX = dot(rel, cam.right) / (d * cam.tanHalf * cam.aspect);
  const ndcY = dot(rel, cam.up) / (d * cam.tanHalf);
  return {
    sx: (ndcX * 0.5 + 0.5) * cam.w,
    sy: (1 - (ndcY * 0.5 + 0.5)) * cam.h,
    visible: true,
  };
}

/** The map tile under a viewport pixel, taking raised ground into account.
 *  `heightAt` gives a tile's height in tile units (0 off the map), `maxHeight`
 *  the tallest on the map. Walks the height levels from the top down, so a tap on
 *  a cliff — its top or its front face — picks the cliff and not whatever is
 *  hidden behind it. */
export function pickTile(
  cam: ViewCam, sx: number, sy: number, tileSize: number,
  heightAt: (x: number, y: number) => number, maxHeight = 0,
): { x: number; y: number } | null {
  for (let level = Math.max(0, Math.ceil(maxHeight)); level >= 0; level--) {
    const hit = screenToPlane(cam, sx, sy, level * tileSize);
    if (!hit) continue;
    const x = Math.floor(hit.wx / tileSize), y = Math.floor(hit.wz / tileSize);
    if (level === 0 || heightAt(x, y) >= level) return { x, y };
  }
  return null;
}

/** Unproject a viewport pixel onto a horizontal plane y=planeY, returning world
 *  (x, z). Returns null when the ray is parallel to the plane. Exact inverse of
 *  projectToScreen for points on that plane (the basis is orthonormal). */
export function screenToPlane(
  cam: ViewCam, sx: number, sy: number, planeY = 0,
): { wx: number; wz: number } | null {
  const ndcX = (sx / cam.w) * 2 - 1;
  const ndcY = 1 - (sy / cam.h) * 2;
  const vx = ndcX * cam.tanHalf * cam.aspect;
  const vy = ndcY * cam.tanHalf;
  const dir: Vec3 = [
    cam.fwd[0] + cam.right[0] * vx + cam.up[0] * vy,
    cam.fwd[1] + cam.right[1] * vx + cam.up[1] * vy,
    cam.fwd[2] + cam.right[2] * vx + cam.up[2] * vy,
  ];
  if (Math.abs(dir[1]) < 1e-9) return null;
  const t = (planeY - cam.eye[1]) / dir[1];
  if (t <= 0) return null; // plane is behind the camera
  return { wx: cam.eye[0] + dir[0] * t, wz: cam.eye[2] + dir[2] * t };
}

/** Nudge a camera so that someone standing at (x, z) stays in the picture. In a
 *  tilted view the front of the map is wider than the screen, so a camera that
 *  stops at the map's edges would let them walk out of sight in the corners.
 *  All in map pixels: `ground` is the height they stand at, `tall` and `half`
 *  their height and half their width. */
export function keepInView(
  camX: number, camY: number, w: number, h: number, zoom: number, tiltDeg: number,
  who: { x: number; z: number; ground: number; tall: number; half: number }, lens = HD_FOV,
): { camX: number; camY: number } {
  let cam = makeCam(camX, camY, w, h, zoom, tiltDeg, lens);
  const head = who.ground + who.tall;
  const feetLow = screenToPlane(cam, w / 2, h - 2, who.ground), headLow = screenToPlane(cam, w / 2, h - 2, head);
  const low = Math.min(feetLow ? feetLow.wz : Infinity, headLow ? headLow.wz : Infinity);
  const top = screenToPlane(cam, w / 2, 0, head);
  if (who.z > low) camY += who.z - low;
  else if (top && top.wz < low && who.z < top.wz) camY += who.z - top.wz;
  cam = makeCam(camX, camY, w, h, zoom, tiltDeg, lens);
  // Their head is nearer to the camera than their feet, so it leaves first.
  const at = projectToScreen(cam, [who.x, head, who.z]);
  const k = (projectToScreen(cam, [who.x + 1, head, who.z]).sx - at.sx) || 1;
  const side = who.half * k + 4;
  if (!at.visible || side * 2 > w) return { camX, camY };
  if (at.sx < side) camX -= (side - at.sx) / k;
  else if (at.sx > w - side) camX += (at.sx - (w - side)) / k;
  return { camX, camY };
}

/** Where the camera stops along one axis: never past the map's edge. A map
 *  smaller than the screen, such as a little room, sits in the middle. */
export function edgeClamp(raw: number, mapPx: number, viewPx: number): number {
  return mapPx < viewPx ? Math.round((mapPx - viewPx) / 2) : Math.max(0, Math.min(raw, mapPx - viewPx));
}

/** How far a map may be blown up to fill the screen. Anything smaller is a little
 *  room, and stays its normal size in the middle. */
const MOST_FILL = 1.5;

/** The zoom at which a map fills the screen through the far lens. `zoom` is what
 *  the game asked for; it can go closer, but not so far out that the edges show. */
export function fillZoom(mapW: number, mapH: number, w: number, h: number, zoom: number, tiltDeg: number): number {
  const pitch = (clampTilt(tiltDeg) * Math.PI) / 180;
  const spread = Math.sin(pitch) / Math.sin(pitch - FAR_LENS / 2); // the back row is a hair wider
  const need = spread * Math.max(w / mapW, h / Math.sin(pitch) / mapH);
  return clampZoom(need > MOST_FILL ? zoom : Math.max(need, Math.max(1, need) * zoom));
}

/** Slide a far-lens camera so that no ground past the map's edges is in view. An
 *  axis on which the map is smaller than the view is centered instead. */
export function stayOnMap(
  camX: number, camY: number, w: number, h: number, zoom: number, tiltDeg: number, mapW: number, mapH: number,
): { camX: number; camY: number } {
  const cam = makeCam(camX, camY, w, h, zoom, tiltDeg, FAR_LENS);
  const left = screenToPlane(cam, 0, 0), right = screenToPlane(cam, w, 0), front = screenToPlane(cam, w / 2, h);
  if (!left || !right || !front) return { camX, camY };
  const slide = (lo: number, hi: number, size: number) =>
    hi - lo > size + 0.01 ? (size - lo - hi) / 2 : lo < 0 ? -lo : hi > size ? size - hi : 0;
  return { camX: camX + slide(left.wx, right.wx, mapW), camY: camY + slide(left.wz, front.wz, mapH) };
}
