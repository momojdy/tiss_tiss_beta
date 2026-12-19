export type Point = {x: number; y: number};
export type Location = {latitude: number; longitude: number};
export type Region = Location & {latitudeDelta: number; longitudeDelta: number};
export type Camera = {center: Location; zoom: number};
export type Size = {width: number; height: number};
type Padding = {left: number; right: number; top: number; bottom: number};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const radians = Math.PI / 180;
const wrap = (x: number) => x - Math.floor(x);
export const scale = (zoom: number) => 256 * 2 ** zoom;
export const zoomLevel = (z: number) => clamp(z, 1, 19);
export const valid = (p?: Location) => !!p && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 && Number.isFinite(p.longitude);

function project(p: Location): Point {
  const lat = radians * clamp(p.latitude, -85.05112878, 85.05112878);
  return {x: (180 + p.longitude) / 360, y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2};
}

function unproject(x: number, y: number): Location {
  return {longitude: 360 * wrap(x) - 180, latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * clamp(y, 0, 1)))) / radians};
}

export function screen(p: Location, camera: Camera, size: Size): Point {
  const a = project(p), b = project(camera.center), world = scale(camera.zoom);
  return {x: size.width / 2 + (wrap(a.x - b.x + 0.5) - 0.5) * world, y: size.height / 2 + (a.y - b.y) * world};
}

export function coordinate(p: Point, camera: Camera, size: Size): Location {
  const c = project(camera.center), world = scale(camera.zoom);
  return unproject(c.x + (p.x - size.width / 2) / world, c.y + (p.y - size.height / 2) / world);
}

export function cameraRegion(camera: Camera, size: Size): Region {
  const north = coordinate({x: 0, y: 0}, camera, size);
  const south = coordinate({x: 0, y: size.height}, camera, size);
  return {...camera.center, latitudeDelta: north.latitude - south.latitude, longitudeDelta: Math.min(360, size.width * 360 / scale(camera.zoom))};
}

export function fit(points: Location[], size: Size, padding: Padding = {left: 0, right: 0, top: 0, bottom: 0}): Camera | null {
  const coordinates = points.filter(valid).map(project);
  if (!coordinates.length) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const {x, y} of coordinates) {
    x0 = Math.min(x, x0); x1 = Math.max(x, x1); y0 = Math.min(y, y0); y1 = Math.max(y, y1);
  }
  const {left, right, top, bottom} = padding;
  const w = Math.max(1, size.width - left - right), h = Math.max(1, size.height - top - bottom);
  const zoom = zoomLevel(Math.log2(Math.min(w / (x1 - x0), h / (y1 - y0)) / 256));
  const world = scale(zoom);
  return {zoom, center: unproject((x0 + x1 + (right - left) / world) / 2, (y0 + y1 + (bottom - top) / world) / 2)};
}

export function fromRegion(r: Region, size: Size) {
  return fit([
    {latitude: Math.min(90, r.latitude + r.latitudeDelta / 2), longitude: r.longitude + r.longitudeDelta / 2},
    {latitude: Math.max(-90, r.latitude - r.latitudeDelta / 2), longitude: r.longitude - r.longitudeDelta / 2},
  ], size);
}

export function visibleTiles(camera: Camera, size: Size) {
  const z = Math.floor(camera.zoom), count = 2 ** z, side = scale(camera.zoom - z);
  const c = project(camera.center);
  const left = c.x * count - size.width / (2 * side), top = c.y * count - size.height / (2 * side);
  const tiles = [];
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(count, top + size.height / side); y++) {
    for (let x = Math.floor(left); x < left + size.width / side; x++) {
      const column = ((x % count) + count) % count;
      tiles.push({key: [z, x, y].join('/'), uri: 'https://tile.openstreetmap.org/' + [z, column, y].join('/') + '.png',
        left: (x - left) * side, top: (y - top) * side, side});
    }
  }
  return tiles;
}
