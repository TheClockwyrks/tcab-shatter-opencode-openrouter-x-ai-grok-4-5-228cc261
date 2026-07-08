import {
  W,
  H,
  STAR_X,
  STAR_Y,
  STAR_CORE,
  SHIP_R,
  BULLET_R,
  SAUCER_R,
  MU,
  SOFT_R,
  SHIP_TURN,
  SHIP_THRUST,
  SHIP_MAX_SPEED,
  BULLET_MUZZLE,
  BULLET_LIFE,
  BULLET_MAX,
  FIRE_COOLDOWN,
  INVULN,
  SAFE_X,
  SAFE_Y,
  ROCK,
  type RockSize,
} from "./constants";
import {
  wrapPos,
  wrapX,
  wrapY,
  wrappedDist,
  angleToVec,
  randRange,
  randAngle,
  clamp,
} from "./math";

export type GameState = "title" | "howto" | "playing" | "paused" | "gameover";

export interface Ship {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number; // degrees, 0 = right, clockwise
  thrusting: boolean;
  invuln: number;
  alive: boolean;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  fromSaucer: boolean;
}

export interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: RockSize;
  rot: number;
  spin: number;
  verts: number[]; // radii multipliers per vertex
}

export interface Saucer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  side: 1 | -1; // travel direction
  weaveTimer: number;
  fireTimer: number;
  life: number; // time on field
  distTraveled: number;
}

export interface Keys {
  left: boolean;
  right: boolean;
  up: boolean;
  fire: boolean;
}

export class Game {
  state: GameState = "title";
  menuIndex = 0;
  pauseIndex = 0;
  overIndex = 0;

  ship: Ship = this.makeShip();
  bullets: Bullet[] = [];
  rocks: Rock[] = [];
  saucer: Saucer | null = null;
  score = 0;
  lives = 3;
  wave = 1;
  fireCd = 0;
  waveBanner = 0; // seconds remaining of WAVE N banner
  pendingWave = false;
  saucerTimer = 18; // first saucer
  gameTime = 0;
  extraLifeAt = 10000;
  extraLifeFlash = 0;
  keys: Keys = { left: false, right: false, up: false, fire: false };
  bgRocks: Rock[] = []; // decorative for menus

  // for gravity proof path traces
  bulletTrails: { x: number; y: number }[][] = [];

  constructor() {
    this.seedBgRocks();
  }

  makeShip(): Ship {
    return {
      x: SAFE_X,
      y: SAFE_Y,
      vx: 0,
      vy: 0,
      angle: 270,
      thrusting: false,
      invuln: 0,
      alive: true,
    };
  }

  seedBgRocks(): void {
    this.bgRocks = [];
    for (let i = 0; i < 5; i++) {
      this.bgRocks.push(
        this.makeRock(
          randRange(80, W - 80),
          randRange(80, H - 80),
          Math.random() < 0.5 ? "large" : "medium",
          1
        )
      );
    }
  }

  makeRockVerts(n: number): number[] {
    const v: number[] = [];
    for (let i = 0; i < n; i++) v.push(randRange(0.72, 1.12));
    return v;
  }

  makeRock(x: number, y: number, size: RockSize, speedScale: number): Rock {
    const def = ROCK[size];
    const speed = randRange(def.speedMin, def.speedMax) * speedScale;
    const ang = randAngle();
    const dir = angleToVec(ang);
    const n = size === "large" ? 9 : size === "medium" ? 8 : 7;
    return {
      x,
      y,
      vx: dir.x * speed,
      vy: dir.y * speed,
      size,
      rot: randAngle(),
      spin: randRange(-80, 80),
      verts: this.makeRockVerts(n),
    };
  }

  waveSpeedScale(wave: number): number {
    return 1 + Math.min(0.4, (wave - 1) * 0.04);
  }

  startGame(): void {
    this.state = "playing";
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.bullets = [];
    this.rocks = [];
    this.saucer = null;
    this.saucerTimer = 18;
    this.gameTime = 0;
    this.extraLifeAt = 10000;
    this.extraLifeFlash = 0;
    this.fireCd = 0;
    this.waveBanner = 0;
    this.pendingWave = false;
    this.ship = this.makeShip();
    this.ship.invuln = INVULN;
    this.bulletTrails = [];
    this.spawnWave(1);
  }

  spawnWave(n: number): void {
    const count = 3 + n;
    const scale = this.waveSpeedScale(n);
    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0;
      for (let tries = 0; tries < 80; tries++) {
        x = randRange(0, W);
        y = randRange(0, H);
        const ds = Math.hypot(x - STAR_X, y - STAR_Y);
        const dsh = wrappedDist(x, y, this.ship.x, this.ship.y);
        if (ds >= 200 && dsh >= 300) break;
      }
      this.rocks.push(this.makeRock(x, y, "large", scale));
    }
    this.waveBanner = 1.5;
  }

  addScore(pts: number): void {
    this.score += pts;
    while (this.score >= this.extraLifeAt) {
      this.lives += 1;
      this.extraLifeAt += 10000;
      this.extraLifeFlash = 1.5;
    }
  }

  // --- Input helpers for menus ---
  menuConfirm(): void {
    if (this.state === "title") {
      if (this.menuIndex === 0) this.startGame();
      else this.state = "howto";
    } else if (this.state === "howto") {
      this.state = "title";
      this.menuIndex = 0;
    } else if (this.state === "paused") {
      if (this.pauseIndex === 0) this.state = "playing";
      else if (this.pauseIndex === 1) this.startGame();
      else {
        this.state = "title";
        this.menuIndex = 0;
        this.seedBgRocks();
      }
    } else if (this.state === "gameover") {
      if (this.overIndex === 0) this.startGame();
      else {
        this.state = "title";
        this.menuIndex = 0;
        this.seedBgRocks();
      }
    }
  }

  menuUp(): void {
    if (this.state === "title") this.menuIndex = (this.menuIndex + 1) % 2;
    else if (this.state === "paused")
      this.pauseIndex = (this.pauseIndex + 2) % 3;
    else if (this.state === "gameover")
      this.overIndex = (this.overIndex + 1) % 2;
  }

  menuDown(): void {
    if (this.state === "title") this.menuIndex = (this.menuIndex + 1) % 2;
    else if (this.state === "paused")
      this.pauseIndex = (this.pauseIndex + 1) % 3;
    else if (this.state === "gameover")
      this.overIndex = (this.overIndex + 1) % 2;
  }

  // --- Physics ---
  applyGravity(body: { x: number; y: number; vx: number; vy: number }, dt: number): void {
    const dx = STAR_X - body.x;
    const dy = STAR_Y - body.y;
    const d = Math.hypot(dx, dy);
    const dEff = Math.max(d, SOFT_R);
    const aMag = MU / (dEff * dEff);
    if (d > 1e-6) {
      body.vx += (dx / d) * aMag * dt;
      body.vy += (dy / d) * aMag * dt;
    }
  }

  recycleRock(rock: Rock): void {
    const edge = Math.floor(Math.random() * 4);
    const margin = ROCK[rock.size].r + 10;
    let x = 0,
      y = 0,
      vx = 0,
      vy = 0;
    const speed = randRange(
      ROCK[rock.size].speedMin,
      ROCK[rock.size].speedMax
    ) * this.waveSpeedScale(this.wave);
    if (edge === 0) {
      // top, enter downward
      x = randRange(0, W);
      y = -margin;
      vx = randRange(-0.3, 0.3) * speed;
      vy = speed;
    } else if (edge === 1) {
      // bottom
      x = randRange(0, W);
      y = H + margin;
      vx = randRange(-0.3, 0.3) * speed;
      vy = -speed;
    } else if (edge === 2) {
      // left
      x = -margin;
      y = randRange(0, H);
      vx = speed;
      vy = randRange(-0.3, 0.3) * speed;
    } else {
      x = W + margin;
      y = randRange(0, H);
      vx = -speed;
      vy = randRange(-0.3, 0.3) * speed;
    }
    rock.x = wrapX(x);
    rock.y = wrapY(y);
    // keep off-screen then wrap is ok for edges - use non-wrapped position briefly
    // Actually for top edge we want them to enter - use actual off-screen coords then wrap after advance
    rock.x = x;
    rock.y = y;
    rock.vx = vx;
    rock.vy = vy;
    rock.rot = randAngle();
    rock.spin = randRange(-80, 80);
    rock.verts = this.makeRockVerts(rock.size === "large" ? 9 : rock.size === "medium" ? 8 : 7);
  }

  splitRock(rock: Rock, bvx: number, bvy: number): void {
    const idx = this.rocks.indexOf(rock);
    if (idx >= 0) this.rocks.splice(idx, 1);

    let next: RockSize | null = null;
    if (rock.size === "large") next = "medium";
    else if (rock.size === "medium") next = "small";
    if (!next) return;

    const bs = Math.hypot(bvx, bvy) || 1;
    // perpendicular to bullet travel
    const px = -bvy / bs;
    const py = bvx / bs;
    const kick = 90;
    for (const sign of [-1, 1]) {
      const child = this.makeRock(rock.x, rock.y, next, this.waveSpeedScale(this.wave));
      child.vx = rock.vx + px * kick * sign;
      child.vy = rock.vy + py * kick * sign;
      this.rocks.push(child);
    }
  }

  killShip(): void {
    if (!this.ship.alive || this.ship.invuln > 0) return;
    this.ship.alive = false;
    this.lives -= 1;
    this.bullets = this.bullets.filter((b) => !b.fromSaucer);
    if (this.lives <= 0) {
      this.state = "gameover";
      this.overIndex = 0;
      this.bgRocks = this.rocks.slice(0, 6).map((r) => ({
        ...r,
        verts: [...r.verts],
      }));
      if (this.bgRocks.length === 0) this.seedBgRocks();
      return;
    }
    // respawn after short delay via invuln path
    this.ship = this.makeShip();
    this.ship.invuln = INVULN;
  }

  spawnSaucer(): void {
    const fromLeft = Math.random() < 0.5;
    const y = randRange(60, H - 60);
    this.saucer = {
      x: fromLeft ? -30 : W + 30,
      y,
      vx: fromLeft ? 140 : -140,
      vy: randRange(-40, 40),
      side: fromLeft ? 1 : -1,
      weaveTimer: randRange(0.6, 1.2),
      fireTimer: 1.0,
      life: 0,
      distTraveled: 0,
    };
  }

  step(dt: number): void {
    // decorative rocks on title
    if (this.state === "title" || this.state === "howto" || this.state === "gameover") {
      for (const r of this.bgRocks) {
        this.applyGravity(r, dt);
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        const wr = wrapPos(r.x, r.y);
        r.x = wr.x;
        r.y = wr.y;
        r.rot += r.spin * dt;
        // recycle if in star
        if (Math.hypot(r.x - STAR_X, r.y - STAR_Y) < STAR_CORE + ROCK[r.size].r) {
          this.recycleRock(r);
        }
      }
    }

    if (this.state !== "playing") return;

    this.gameTime += dt;
    if (this.waveBanner > 0) this.waveBanner = Math.max(0, this.waveBanner - dt);
    if (this.extraLifeFlash > 0)
      this.extraLifeFlash = Math.max(0, this.extraLifeFlash - dt);
    if (this.fireCd > 0) this.fireCd = Math.max(0, this.fireCd - dt);

    // ship
    if (this.ship.alive) {
      if (this.ship.invuln > 0)
        this.ship.invuln = Math.max(0, this.ship.invuln - dt);

      if (this.keys.left) this.ship.angle -= SHIP_TURN * dt;
      if (this.keys.right) this.ship.angle += SHIP_TURN * dt;
      this.ship.angle = ((this.ship.angle % 360) + 360) % 360;

      this.ship.thrusting = this.keys.up;
      if (this.keys.up) {
        const dir = angleToVec(this.ship.angle);
        this.ship.vx += dir.x * SHIP_THRUST * dt;
        this.ship.vy += dir.y * SHIP_THRUST * dt;
      }
      // drag
      const drag = Math.pow(0.5, dt / 3.0);
      this.ship.vx *= drag;
      this.ship.vy *= drag;
      // speed cap
      const sp = Math.hypot(this.ship.vx, this.ship.vy);
      if (sp > SHIP_MAX_SPEED) {
        this.ship.vx = (this.ship.vx / sp) * SHIP_MAX_SPEED;
        this.ship.vy = (this.ship.vy / sp) * SHIP_MAX_SPEED;
      }
      this.ship.x += this.ship.vx * dt;
      this.ship.y += this.ship.vy * dt;
      const sw = wrapPos(this.ship.x, this.ship.y);
      this.ship.x = sw.x;
      this.ship.y = sw.y;

      // slide on star core
      const sdx = this.ship.x - STAR_X;
      const sdy = this.ship.y - STAR_Y;
      const sd = Math.hypot(sdx, sdy);
      const minD = STAR_CORE + SHIP_R;
      if (sd < minD && sd > 1e-6) {
        const nx = sdx / sd;
        const ny = sdy / sd;
        this.ship.x = STAR_X + nx * minD;
        this.ship.y = STAR_Y + ny * minD;
        // remove inward velocity
        const vn = this.ship.vx * nx + this.ship.vy * ny;
        if (vn < 0) {
          this.ship.vx -= vn * nx;
          this.ship.vy -= vn * ny;
        }
      }

      // fire
      if (this.keys.fire && this.fireCd <= 0) {
        const living = this.bullets.filter((b) => !b.fromSaucer).length;
        if (living < BULLET_MAX) {
          const dir = angleToVec(this.ship.angle);
          const nose = 17;
          const b: Bullet = {
            x: this.ship.x + dir.x * nose,
            y: this.ship.y + dir.y * nose,
            vx: this.ship.vx + dir.x * BULLET_MUZZLE,
            vy: this.ship.vy + dir.y * BULLET_MUZZLE,
            life: BULLET_LIFE,
            fromSaucer: false,
          };
          this.bullets.push(b);
          this.fireCd = FIRE_COOLDOWN;
        }
      }
    }

    // bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      this.applyGravity(b, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const wr = wrapPos(b.x, b.y);
      b.x = wr.x;
      b.y = wr.y;
      b.life -= dt;

      // trail for player bullets
      if (!b.fromSaucer) {
        // find trail by matching roughly - keep parallel trails list
        // simpler: store trail index on bullet via parallel array index
      }

      if (b.life <= 0) {
        this.bullets.splice(i, 1);
        continue;
      }
      // star core
      if (Math.hypot(b.x - STAR_X, b.y - STAR_Y) < STAR_CORE + BULLET_R) {
        this.bullets.splice(i, 1);
      }
    }

    const playerBullets = this.bullets.filter((b) => !b.fromSaucer);
    this._updateTrails(playerBullets);

    // rocks
    for (const rock of this.rocks) {
      this.applyGravity(rock, dt);
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      const wr = wrapPos(rock.x, rock.y);
      rock.x = wr.x;
      rock.y = wr.y;
      rock.rot += rock.spin * dt;
    }
    // rock-star recycle
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const rock = this.rocks[i];
      const d = Math.hypot(rock.x - STAR_X, rock.y - STAR_Y);
      if (d < STAR_CORE + ROCK[rock.size].r) {
        this.recycleRock(rock);
      }
    }

    // saucer timer
    if (!this.saucer && this.ship.alive) {
      this.saucerTimer -= dt;
      if (this.saucerTimer <= 0) {
        this.spawnSaucer();
        this.saucerTimer = randRange(25, 35);
      }
    }

    // saucer
    if (this.saucer) {
      const s = this.saucer;
      s.life += dt;
      s.weaveTimer -= dt;
      if (s.weaveTimer <= 0) {
        s.vy = randRange(-80, 80);
        s.weaveTimer = randRange(0.7, 1.4);
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.distTraveled += Math.abs(s.vx) * dt;
      // wrap vertical only mainly - also horizontal if wraps
      s.y = wrapY(s.y);
      // avoid star core
      const dx = s.x - STAR_X;
      const dy = s.y - STAR_Y;
      const d = Math.hypot(dx, dy);
      const minD = STAR_CORE + SAUCER_R + 8;
      if (d < minD + 40) {
        // steer away
        if (d > 1e-6) {
          const push = (minD + 40 - d) * 2;
          s.vx += (dx / d) * push * dt * 8;
          s.vy += (dy / d) * push * dt * 8;
          // maintain roughly horizontal speed
          const preferred = s.side * 140;
          s.vx += (preferred - s.vx) * 2 * dt;
        }
        if (d < minD) {
          const nx = dx / (d || 1);
          const ny = dy / (d || 1);
          s.x = STAR_X + nx * minD;
          s.y = STAR_Y + ny * minD;
        }
      }
      // clamp horizontal speed somewhat
      s.vx = clamp(s.vx, -200, 200);

      // fire
      s.fireTimer -= dt;
      if (s.fireTimer <= 0 && this.ship.alive) {
        s.fireTimer = 1.6;
        const aimDx = this.ship.x - s.x;
        const aimDy = this.ship.y - s.y;
        let ang = (Math.atan2(aimDy, aimDx) * 180) / Math.PI;
        ang += randRange(-10, 10);
        const dir = angleToVec(ang);
        const spd = 300;
        this.bullets.push({
          x: s.x,
          y: s.y,
          vx: s.vx + dir.x * spd,
          vy: s.vy + dir.y * spd,
          life: 1.4,
          fromSaucer: true,
        });
      }

      if (s.life > 12 || s.distTraveled > W * 1.5) {
        this.saucer = null;
      } else {
        // wrap x - if fully off by more than width may despawn already
        if (s.x < -80 || s.x > W + 80) {
          // let it continue if still in 1.5 widths of travel
          if (s.distTraveled > W * 1.5) this.saucer = null;
        }
      }
    }

    // collisions
    this.resolveCollisions();

    // wave clear
    if (this.rocks.length === 0 && !this.pendingWave) {
      this.pendingWave = true;
      this.wave += 1;
      this.waveBanner = 1.5;
      // spawn after banner ends - spawn now with banner showing next wave
      this.spawnWaveRocksOnly(this.wave);
      this.pendingWave = false;
    }
  }

  spawnWaveRocksOnly(n: number): void {
    const count = 3 + n;
    const scale = this.waveSpeedScale(n);
    for (let i = 0; i < count; i++) {
      let x = 0,
        y = 0;
      for (let tries = 0; tries < 80; tries++) {
        x = randRange(0, W);
        y = randRange(0, H);
        const ds = Math.hypot(x - STAR_X, y - STAR_Y);
        const dsh = wrappedDist(x, y, this.ship.x, this.ship.y);
        if (ds >= 200 && dsh >= 300) break;
      }
      this.rocks.push(this.makeRock(x, y, "large", scale));
    }
  }

  private trailMap = new WeakMap<Bullet, { x: number; y: number }[]>();

  private _updateTrails(playerBullets: Bullet[]): void {
    this.bulletTrails = [];
    for (const b of playerBullets) {
      let t = this.trailMap.get(b);
      if (!t) {
        t = [];
        this.trailMap.set(b, t);
      }
      t.push({ x: b.x, y: b.y });
      if (t.length > 90) t.shift();
      this.bulletTrails.push(t);
    }
  }

  resolveCollisions(): void {
    // bullet vs rock
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      if (b.fromSaucer) continue;
      for (let j = this.rocks.length - 1; j >= 0; j--) {
        const rock = this.rocks[j];
        const d = wrappedDist(b.x, b.y, rock.x, rock.y);
        if (d < BULLET_R + ROCK[rock.size].r) {
          this.addScore(ROCK[rock.size].score);
          this.bullets.splice(i, 1);
          this.splitRock(rock, b.vx, b.vy);
          break;
        }
      }
    }

    // bullet vs saucer
    if (this.saucer) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        if (b.fromSaucer) continue;
        const d = wrappedDist(b.x, b.y, this.saucer.x, this.saucer.y);
        if (d < BULLET_R + SAUCER_R) {
          this.addScore(200);
          this.bullets.splice(i, 1);
          this.saucer = null;
          break;
        }
      }
    }

    // ship collisions
    if (this.ship.alive && this.ship.invuln <= 0) {
      for (const rock of this.rocks) {
        const d = wrappedDist(this.ship.x, this.ship.y, rock.x, rock.y);
        if (d < SHIP_R + ROCK[rock.size].r) {
          this.killShip();
          break;
        }
      }
      if (this.ship.alive && this.saucer) {
        const d = wrappedDist(
          this.ship.x,
          this.ship.y,
          this.saucer.x,
          this.saucer.y
        );
        if (d < SHIP_R + SAUCER_R) this.killShip();
      }
      if (this.ship.alive) {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
          const b = this.bullets[i];
          if (!b.fromSaucer) continue;
          const d = wrappedDist(this.ship.x, this.ship.y, b.x, b.y);
          if (d < SHIP_R + BULLET_R) {
            this.bullets.splice(i, 1);
            this.killShip();
            break;
          }
        }
      }
    }
  }
}
