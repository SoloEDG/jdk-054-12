export function neighbours(index: number, size: number) {
  const x = index % size;
  const y = Math.floor(index / size);
  return [
    x > 0 ? index - 1 : -1,
    x < size - 1 ? index + 1 : -1,
    y > 0 ? index - size : -1,
    y < size - 1 ? index + size : -1,
  ].filter((value) => value >= 0);
}
export function total(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0);
}
export function copyLandscape<T>(value: T): T {
  return structuredClone(value);
}
/** 根盘覆盖的圆盘格子（含中心），用于拔起时按几何取土 */
export function plateCells(cx: number, cy: number, radius: number, size: number) {
  const cells: number[] = [];
  const r = Math.max(0, Math.floor(radius));
  for (let row = Math.max(0, Math.floor(cy - r)); row <= Math.min(size - 1, Math.ceil(cy + r)); row++) {
    for (let col = Math.max(0, Math.floor(cx - r)); col <= Math.min(size - 1, Math.ceil(cx + r)); col++) {
      if (Math.hypot(col - cx, row - cy) <= radius + 0.35) cells.push(row * size + col);
    }
  }
  return cells;
}
export function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}
