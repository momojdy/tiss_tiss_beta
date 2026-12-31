// Preserve existing matches. New placements pack board coordinates as y * 1000 + x.
export const spot = (id: number) =>
  id < 15 ? [30 + (id % 5) * 60, 274 + Math.floor(id / 5) * 42] : [id % 1000, Math.floor(id / 1000)];
export const opposite = (id: number) => spot(id).map((v, i) => (i ? 400 : 300) - v);
export function placement(x: number, y: number, layout: number[], moving: number) {
  const a = Math.max(16, Math.min(284, Math.round(x)));
  const b = Math.max(260, Math.min(382, Math.round(y)));
  if (Math.abs(a - 150) < 26 && b > 366) return null;
  for (const [i, id] of layout.entries()) {
    const [u, v] = spot(id);
    if (i !== moving && Math.hypot(u - a, v - b) < 22) return null;
  }
  return b * 1000 + a;
}
export function closest(x: number, y: number, layout: number[]) {
  let best = 24,
    index = -1;
  layout.forEach((id, i) => {
    const [u, v] = spot(id);
    const distance = Math.hypot(u - x, v - y);
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}
export function aim(x: number, y: number) {
  const dx = x - 150,
    dy = Math.max(1, 390 - y);
  return {
    angle: Math.min(77, Math.max(-77, Math.round((Math.atan2(dx, dy) * 180) / Math.PI))),
    power: Math.min(100, Math.round(Math.hypot(dx, dy) / 2.65)),
  };
}
// Ignore small thumb tremors. Release uses the last preview, never a new lift-off sample.
export function preview(x: number, y: number, last: number[] | null) {
  if (y >= 374) return null;
  if (last && Math.hypot(x - last[0], y - last[1]) < 1.5) return last;
  return [x, y];
}
// Follow the server's unit steps through the first bank, without testing hidden targets.
export function guide(angle: number, power: number, guard: number) {
  let x = 150,
    y = 390,
    dx = Math.sin((angle * Math.PI) / 180),
    dy = -Math.cos((angle * Math.PI) / 180);
  let line = 'M150 390',
    banks = 0;
  for (let n = 0; n < 460 + power * 5; n++) {
    const a = x + dx,
      b = y + dy;
    let bounce = false;
    if (a <= 5 || a >= 295) {
      dx = -dx;
      bounce = true;
    }
    if (b <= 5 || b >= 395) {
      dy = -dy;
      bounce = true;
    }
    if ((guard === 1 && a < 60 && b < 65) || (guard === 2 && a > 240 && b < 65)) {
      x = a;
      y = b;
      break;
    }
    if (guard === 3 && a >= 105 && a <= 195 && (y - 155) * (b - 155) <= 0) {
      dy = -dy;
      bounce = true;
    }
    if (a >= 50 && a <= 90 && (y - x - 130) * (b - a - 130) <= 0) {
      [dx, dy] = [dy, dx];
      bounce = true;
    } else if (a >= 210 && a <= 250 && (y + x - 430) * (b + a - 430) <= 0) {
      [dx, dy] = [-dy, -dx];
      bounce = true;
    }
    if (bounce) {
      if (banks++ === 1 || y <= 6) break;
      line += 'L' + Math.round(x) + ' ' + Math.round(y);
    }
    x += dx;
    y += dy;
  }
  return { line: line + 'L' + Math.round(x) + ' ' + Math.round(y), x, y };
}
export function hitPoint(hit: number | null, path: number[][]) {
  if (hit === null) return null;
  // Older servers only supply a hit flag and the ball's contact point.
  return hit === -1 ? path[path.length - 1].slice(0, 2) : opposite(hit);
}
