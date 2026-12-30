// A 180° rotation maps cells around 80 and the top-left corner of a 2×2 wall around 70.
export function orient(value: number, side: number) {
  if (side === 1) return value;
  if (value < 100) return 80 - value;
  return value - (value % 100) + 70 - (value % 100);
}

export function rotate(v: number) {
  return v >= 200 ? v - 100 : v + 100;
}

export function snap(x: number, y: number, size: number, vertical: boolean) {
  if (x < 0 || y < 0 || x > size || y > size) return null;
  const axis = (n: number) => Math.max(0, Math.min(7, Math.round((n * 9) / size) - 1));
  return (vertical ? 200 : 100) + axis(x) + axis(y) * 9;
}

// Mirror rivaj.wall_ok for instant previews. Only the server can accept a wall.
export function legalWall(pos: number[], walls: number[], v: number) {
  const a = v % 100,
    step = v < 200 ? 1 : 9;
  if (!Number.isInteger(v) || v < 100 || v > 270 || a > 70 || a % 9 > 7) return false;
  if (walls.some((w) => w === 100 + a || w === 200 + a || w === v - step || w === v + step))
    return false;
  const blocked = new Set<number>();
  for (const wall of [...walls, v]) {
    blocked.add(wall);
    blocked.add(wall + (wall < 200 ? 1 : 9));
  }
  function reaches(start: number, goal: number) {
    const seen = new Set([start]);
    for (const cell of seen) {
      if (Math.floor(cell / 9) === goal) return true;
      for (const delta of [-9, 9, -1, 1]) {
        const next = cell + delta;
        if (next < 0 || next > 80 || Math.abs((next % 9) - (cell % 9)) > 1) continue;
        const edge = (Math.abs(delta) === 9 ? 100 : 200) + Math.min(cell, next);
        if (!blocked.has(edge)) seen.add(next);
      }
    }
    return false;
  }
  return reaches(pos[0], 0) && reaches(pos[1], 8);
}
