export const spot = (slot: number) => [30 + (slot % 5) * 60, 274 + Math.floor(slot / 5) * 42];
export const opposite = (slot: number) => spot(slot).map((v, i) => (i ? 400 : 300) - v);
export function nearest(x: number, y: number) {
  return (
    Math.max(0, Math.min(4, Math.round((x - 30) / 60))) +
    5 * Math.max(0, Math.min(2, Math.round((y - 274) / 42)))
  );
}
export function aim(x: number, y: number) {
  const dx = x - 150,
    dy = Math.max(1, 390 - y);
  return {
    angle: Math.min(77, Math.max(-77, Math.round((Math.atan2(dx, dy) * 180) / Math.PI))),
    power: Math.min(100, Math.round(Math.hypot(dx, dy) / 2.65)),
  };
}
// Show a short guide only. Hidden gems never participate in the local trajectory.
export function guide(angle: number, power: number, guard: number) {
  let x = 150,
    y = 390,
    dx = Math.sin((angle * Math.PI) / 180),
    dy = -Math.cos((angle * Math.PI) / 180),
    line = 'M150 390';
  for (let n = 0; n < 140 + power * 1.3; n++) {
    const a = x + dx,
      b = y + dy;
    if ((guard === 1 && a < 60 && b < 65) || (guard === 2 && a > 240 && b < 65)) break;
    let hit = true;
    if (a <= 5 || a >= 295) dx = -dx;
    else if (guard === 3 && a >= 105 && a <= 195 && (y - 155) * (b - 155) <= 0) dy = -dy;
    else if (a >= 50 && a <= 90 && (y - x - 130) * (b - a - 130) <= 0) [dx, dy] = [dy, dx];
    else if (a >= 210 && a <= 250 && (y + x - 430) * (b + a - 430) <= 0) [dx, dy] = [-dy, -dx];
    else hit = false;
    if (hit) line += 'L' + x + ' ' + y;
    x += dx;
    y += dy;
  }
  return line + 'L' + x + ' ' + y;
}
