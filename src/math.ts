import { W, H } from "./constants";

export function wrapX(x: number): number {
  return ((x % W) + W) % W;
}

export function wrapY(y: number): number {
  return ((y % H) + H) % H;
}

export function wrapPos(x: number, y: number): { x: number; y: number } {
  return { x: wrapX(x), y: wrapY(y) };
}

/** Shortest wrapped delta from a to b on one axis. */
export function wrapDelta(a: number, b: number, size: number): number {
  let d = b - a;
  if (d > size / 2) d -= size;
  if (d < -size / 2) d += size;
  return d;
}

export function wrappedDx(ax: number, bx: number): number {
  return wrapDelta(ax, bx, W);
}

export function wrappedDy(ay: number, by: number): number {
  return wrapDelta(ay, by, H);
}

export function wrappedDist(
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = wrappedDx(ax, bx);
  const dy = wrappedDy(ay, by);
  return Math.hypot(dx, dy);
}

export function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}

export function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

export function angleToVec(deg: number): { x: number; y: number } {
  const r = degToRad(deg);
  return { x: Math.cos(r), y: Math.sin(r) };
}

export function randRange(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

export function randAngle(): number {
  return Math.random() * 360;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
