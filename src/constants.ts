export const W = 1280;
export const H = 720;
export const STAR_X = 640;
export const STAR_Y = 360;
export const STAR_CORE = 30;
export const SHIP_R = 14;
export const BULLET_R = 3;
export const SAUCER_R = 18;
export const MU = 4_500_000;
export const SOFT_R = 90;
export const SHIP_TURN = 300; // deg/s
export const SHIP_THRUST = 480; // px/s^2
export const SHIP_MAX_SPEED = 680;
export const BULLET_MUZZLE = 520;
export const BULLET_LIFE = 1.5;
export const BULLET_MAX = 4;
export const FIRE_COOLDOWN = 0.18;
export const INVULN = 2.5;
export const SAFE_X = 640;
export const SAFE_Y = 560;
export const DT = 1 / 120;

export const COLORS = {
  bg: "#060910",
  ship: "#6cf0ff",
  thrust: "#ffd166",
  bullet: "#f2f5f7",
  rock: "#9aa7bd",
  starCore: "#ffd27a",
  starHalo: "#ff7b3d",
  saucer: "#ff5c8a",
  text: "#e6edf3",
  textSec: "#8a94a6",
  textFaint: "#4a5567",
} as const;

export type RockSize = "large" | "medium" | "small";

export const ROCK: Record<
  RockSize,
  { r: number; speedMin: number; speedMax: number; score: number }
> = {
  large: { r: 46, speedMin: 60, speedMax: 110, score: 20 },
  medium: { r: 26, speedMin: 90, speedMax: 150, score: 50 },
  small: { r: 14, speedMin: 130, speedMax: 210, score: 100 },
};

export const FONT =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
