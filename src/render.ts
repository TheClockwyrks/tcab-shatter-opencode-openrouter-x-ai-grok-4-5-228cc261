import {
  W,
  H,
  STAR_X,
  STAR_Y,
  STAR_CORE,
  COLORS,
  FONT,
  ROCK,
} from "./constants";
import { degToRad } from "./math";
import type { Game, Rock, Ship } from "./game";

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  scale = 1;
  ox = 0;
  oy = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not available");
    this.ctx = ctx;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / W, vh / H);
    this.scale = scale;
    this.ox = (vw - W * scale) / 2;
    this.oy = (vh - H * scale) / 2;

    this.canvas.style.width = `${vw}px`;
    this.canvas.style.height = `${vh}px`;
    this.canvas.width = Math.round(vw * dpr);
    this.canvas.height = Math.round(vh * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear(): void {
    const { ctx } = this;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  beginField(): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(this.ox, this.oy);
    ctx.scale(this.scale, this.scale);
    // clip to field
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);
  }

  endField(): void {
    this.ctx.restore();
  }

  drawStar(): void {
    const { ctx } = this;
    // outer halo soft radial
    const g = ctx.createRadialGradient(
      STAR_X,
      STAR_Y,
      STAR_CORE * 0.4,
      STAR_X,
      STAR_Y,
      120
    );
    g.addColorStop(0, "rgba(255, 210, 122, 0.95)");
    g.addColorStop(0.25, "rgba(255, 123, 61, 0.55)");
    g.addColorStop(0.55, "rgba(255, 123, 61, 0.18)");
    g.addColorStop(1, "rgba(255, 123, 61, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(STAR_X, STAR_Y, 120, 0, Math.PI * 2);
    ctx.fill();

    // bright core
    const core = ctx.createRadialGradient(
      STAR_X - 4,
      STAR_Y - 4,
      2,
      STAR_X,
      STAR_Y,
      STAR_CORE
    );
    core.addColorStop(0, "#fff6d0");
    core.addColorStop(0.45, COLORS.starCore);
    core.addColorStop(1, "#ff9a3a");
    ctx.shadowColor = COLORS.starHalo;
    ctx.shadowBlur = 28;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR_X, STAR_Y, STAR_CORE, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  withWrap(
    x: number,
    y: number,
    r: number,
    draw: (x: number, y: number) => void
  ): void {
    const offsets: [number, number][] = [[0, 0]];
    if (x < r) offsets.push([W, 0]);
    if (x > W - r) offsets.push([-W, 0]);
    if (y < r) offsets.push([0, H]);
    if (y > H - r) offsets.push([0, -H]);
    if (x < r && y < r) offsets.push([W, H]);
    if (x < r && y > H - r) offsets.push([W, -H]);
    if (x > W - r && y < r) offsets.push([-W, H]);
    if (x > W - r && y > H - r) offsets.push([-W, -H]);
    for (const [ox, oy] of offsets) draw(x + ox, y + oy);
  }

  drawRock(rock: Rock, alpha = 1): void {
    const { ctx } = this;
    const def = ROCK[rock.size];
    const r = def.r;
    this.withWrap(rock.x, rock.y, r + 4, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(degToRad(rock.rot));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = COLORS.rock;
      ctx.lineWidth = 2;
      ctx.shadowColor = COLORS.rock;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const n = rock.verts.length;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * rock.verts[i];
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
    });
  }

  drawShip(ship: Ship, alpha = 1): void {
    const { ctx } = this;
    // blink when invulnerable
    if (ship.invuln > 0 && Math.floor(ship.invuln * 10) % 2 === 0) {
      // still draw faintly
      alpha *= 0.35;
    }
    this.withWrap(ship.x, ship.y, 30, (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(degToRad(ship.angle));
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = COLORS.ship;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.shadowColor = COLORS.ship;
      ctx.shadowBlur = 12;

      // triangle: ~34 long nose-to-tail, ~26 wide at tail
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-17, 13);
      ctx.lineTo(-17, -13);
      ctx.closePath();
      ctx.stroke();

      if (ship.thrusting) {
        const flicker = 0.7 + Math.random() * 0.55;
        ctx.strokeStyle = COLORS.thrust;
        ctx.fillStyle = COLORS.thrust;
        ctx.shadowColor = COLORS.thrust;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(-17, 6);
        ctx.lineTo(-17 - 12 * flicker, 0);
        ctx.lineTo(-17, -6);
        ctx.stroke();
      }

      ctx.shadowBlur = 0;
      ctx.restore();
    });
  }

  drawShipGlyph(x: number, y: number, scale = 0.55): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(degToRad(270));
    ctx.scale(scale, scale);
    ctx.strokeStyle = COLORS.ship;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-14, 11);
    ctx.lineTo(-14, -11);
    ctx.closePath();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  drawBullet(
    x: number,
    y: number,
    fromSaucer: boolean
  ): void {
    const { ctx } = this;
    const col = fromSaucer ? COLORS.saucer : COLORS.bullet;
    this.withWrap(x, y, 8, (px, py) => {
      ctx.save();
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    });
  }

  drawBulletTrail(trail: { x: number; y: number }[]): void {
    if (trail.length < 2) return;
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = "rgba(242, 245, 247, 0.55)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(242, 245, 247, 0.4)";
    ctx.shadowBlur = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    // only draw contiguous segments (no wrap jumps)
    let started = false;
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i];
      if (i > 0) {
        const prev = trail[i - 1];
        if (Math.hypot(p.x - prev.x, p.y - prev.y) > 80) {
          started = false;
          continue;
        }
      }
      if (!started) {
        ctx.moveTo(p.x, p.y);
        started = true;
      } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawSaucer(x: number, y: number): void {
    const { ctx } = this;
    this.withWrap(x, y, 30, (px, py) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = COLORS.saucer;
      ctx.fillStyle = "rgba(255, 92, 138, 0.08)";
      ctx.lineWidth = 2;
      ctx.shadowColor = COLORS.saucer;
      ctx.shadowBlur = 14;
      // classic saucer: ellipse body + dome
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -4, 10, 6, 0, Math.PI, 0);
      ctx.stroke();
      // little lights
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();
    });
  }

  drawHUD(game: Game): void {
    const { ctx } = this;
    ctx.save();
    ctx.font = `700 44px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.shadowColor = "rgba(230, 237, 243, 0.35)";
    ctx.shadowBlur = 8;
    ctx.fillText(String(game.score), 40, 28);
    ctx.shadowBlur = 0;

    // lives as ship glyphs
    const reserve = Math.max(0, game.lives - (game.ship.alive ? 1 : 0));
    // Spec: remaining lives as row of small ship glyphs (one per life still in reserve)
    // Looking at reference: 2 ships when score high with lives remaining = reserve ships
    // Typically HUD shows remaining lives including current or reserve? Reference shows 2 ships
    // with active gameplay. Flow: "remaining lives" as reserve. Classic asteroids shows ships left after current.
    // Reference has 2 glyphs. If lives=3 and one is flying = 2 reserve. Good.
    let lx = 44;
    for (let i = 0; i < reserve; i++) {
      this.drawShipGlyph(lx, 100, 0.5);
      lx += 28;
    }

    if (game.extraLifeFlash > 0) {
      ctx.font = `600 18px ${FONT}`;
      ctx.fillStyle = COLORS.ship;
      ctx.textAlign = "left";
      ctx.fillText("EXTRA SHIP", 40, 120);
    }

    if (game.waveBanner > 0) {
      ctx.font = `700 36px ${FONT}`;
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = COLORS.ship;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = Math.min(1, game.waveBanner / 0.3, (1.5 - (1.5 - game.waveBanner)) > 0.3 ? 1 : game.waveBanner / 0.3);
      // fade in/out
      const t = 1.5 - game.waveBanner;
      let a = 1;
      if (t < 0.25) a = t / 0.25;
      if (game.waveBanner < 0.25) a = game.waveBanner / 0.25;
      ctx.globalAlpha = a;
      ctx.fillText(`WAVE ${game.wave}`, W / 2, H / 2 - 40);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawTitle(game: Game): void {
    const { ctx } = this;
    // field furniture behind menu
    this.drawStar();
    for (const r of game.bgRocks) this.drawRock(r, 0.4);
    const ghost: Ship = {
      x: 280,
      y: 400,
      vx: 0,
      vy: 0,
      angle: 300,
      thrusting: false,
      invuln: 0,
      alive: true,
    };
    this.drawShip(ghost, 0.4);

    ctx.save();
    // soft vignette so title text stays readable over the star
    const vig = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, 320);
    vig.addColorStop(0, "rgba(6, 9, 16, 0.15)");
    vig.addColorStop(1, "rgba(6, 9, 16, 0)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.font = `800 108px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ship;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 36;
    ctx.fillText("SHATTER", W / 2, H * 0.30);
    ctx.shadowBlur = 16;
    ctx.fillText("SHATTER", W / 2, H * 0.30);

    ctx.shadowBlur = 0;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillStyle = COLORS.textSec;
    const tag = "GRAVITY WELL SHOOTER";
    ctx.fillText(tag.split("").join("  "), W / 2, H * 0.42);

    const items = ["PLAY", "HOW TO PLAY"];
    let my = H * 0.55;
    for (let i = 0; i < items.length; i++) {
      const sel = i === game.menuIndex;
      ctx.font = sel ? `700 28px ${FONT}` : `600 26px ${FONT}`;
      ctx.fillStyle = sel ? COLORS.text : COLORS.textSec;
      ctx.shadowColor = sel ? COLORS.ship : "transparent";
      ctx.shadowBlur = sel ? 10 : 0;
      const label = items[i];
      if (sel) ctx.fillText(`▶  ${label}  ◀`, W / 2, my);
      else ctx.fillText(label, W / 2, my);
      my += 52;
    }

    ctx.shadowBlur = 0;
    ctx.font = `500 14px ${FONT}`;
    ctx.fillStyle = COLORS.textFaint;
    ctx.fillText("▲ ▼  MOVE      ENTER  SELECT", W / 2, H * 0.9);
    ctx.restore();
  }

  drawHowto(): void {
    const { ctx } = this;
    this.drawStar();
    ctx.save();
    ctx.fillStyle = "rgba(6, 9, 16, 0.72)";
    ctx.fillRect(0, 0, W, H);

    const panelW = 720;
    const panelH = 480;
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2;
    this.roundRect(px, py, panelW, panelH, 16);
    ctx.fillStyle = "rgba(14, 20, 32, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(106, 240, 255, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.ship;
    ctx.font = `700 36px ${FONT}`;
    ctx.fillText("HOW TO PLAY", W / 2, py + 56);

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.font = `500 18px ${FONT}`;
    const lines = [
      "ROTATE    A / D   or   ← / →",
      "THRUST    W   or   ↑",
      "FIRE      SPACE",
      "PAUSE     ESC / P",
      "",
      "The star at the center is a gravity well.",
      "It bends your shots and curves rock paths.",
      "Your ship is powered — the well does not pull it.",
      "Fly into the core to slide around it safely.",
      "",
      "Shoot rocks to split them: Large → Medium → Small.",
      "Clear the field to start the next denser wave.",
      "Watch for the pink saucer — it hunts you.",
    ];
    let y = py + 100;
    for (const line of lines) {
      ctx.fillStyle = line.startsWith("ROTATE") || line.startsWith("THRUST") || line.startsWith("FIRE") || line.startsWith("PAUSE")
        ? COLORS.ship
        : COLORS.textSec;
      ctx.fillText(line, px + 64, y);
      y += 26;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.textFaint;
    ctx.font = `500 14px ${FONT}`;
    ctx.fillText("ESC / ENTER  BACK", W / 2, py + panelH - 28);
    ctx.restore();
  }

  drawPause(game: Game): void {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = "rgba(6, 9, 16, 0.55)";
    ctx.fillRect(0, 0, W, H);

    const panelW = 420;
    const panelH = 320;
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2;
    this.roundRect(px, py, panelW, panelH, 16);
    ctx.fillStyle = "rgba(14, 20, 32, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "rgba(106, 240, 255, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.ship;
    ctx.font = `700 40px ${FONT}`;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 16;
    ctx.fillText("PAUSED", W / 2, py + 70);
    ctx.shadowBlur = 0;

    const items = ["RESUME", "RESTART", "QUIT TO MENU"];
    let my = py + 140;
    for (let i = 0; i < items.length; i++) {
      const sel = i === game.pauseIndex;
      ctx.font = sel ? `700 24px ${FONT}` : `600 22px ${FONT}`;
      ctx.fillStyle = sel ? COLORS.text : COLORS.textSec;
      if (sel) ctx.fillText(`▶  ${items[i]}  ◀`, W / 2, my);
      else ctx.fillText(items[i], W / 2, my);
      my += 44;
    }
    ctx.restore();
  }

  drawGameOver(game: Game): void {
    const { ctx } = this;
    // dim bg furniture
    this.drawStar();
    for (const r of game.bgRocks) this.drawRock(r, 0.35);

    ctx.save();
    ctx.fillStyle = "rgba(6, 9, 16, 0.45)";
    ctx.fillRect(0, 0, W, H);

    const panelW = 520;
    const panelH = 420;
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2;
    this.roundRect(px, py, panelW, panelH, 18);
    ctx.fillStyle = "rgba(14, 20, 32, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(106, 240, 255, 0.15)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.textSec;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText("S H A T T E R", W / 2, py + 56);

    ctx.fillStyle = COLORS.ship;
    ctx.font = `800 56px ${FONT}`;
    ctx.shadowColor = COLORS.ship;
    ctx.shadowBlur = 22;
    ctx.fillText("GAME OVER", W / 2, py + 120);
    ctx.shadowBlur = 0;

    ctx.fillStyle = COLORS.text;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(`SCORE  ${game.score}`, W / 2, py + 190);

    ctx.fillStyle = COLORS.textSec;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText(`WAVE  ${game.wave}`, W / 2, py + 230);

    const items = ["PLAY AGAIN", "MENU"];
    let my = py + 300;
    for (let i = 0; i < items.length; i++) {
      const sel = i === game.overIndex;
      ctx.font = sel ? `700 24px ${FONT}` : `600 22px ${FONT}`;
      ctx.fillStyle = sel ? COLORS.text : COLORS.textSec;
      if (sel) ctx.fillText(`▶  ${items[i]}  ◀`, W / 2, my);
      else ctx.fillText(items[i], W / 2, my);
      my += 44;
    }
    ctx.restore();
  }

  private roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  render(game: Game): void {
    this.clear();
    this.beginField();

    if (game.state === "title") {
      // softer star behind title chrome
      this.drawTitle(game);
    } else if (game.state === "howto") {
      this.drawHowto();
    } else if (
      game.state === "playing" ||
      game.state === "paused"
    ) {
      this.drawStar();
      for (const trail of game.bulletTrails) this.drawBulletTrail(trail);
      for (const rock of game.rocks) this.drawRock(rock);
      for (const b of game.bullets)
        this.drawBullet(b.x, b.y, b.fromSaucer);
      if (game.saucer) this.drawSaucer(game.saucer.x, game.saucer.y);
      if (game.ship.alive) this.drawShip(game.ship);
      this.drawHUD(game);
      if (game.state === "paused") this.drawPause(game);
    } else if (game.state === "gameover") {
      this.drawGameOver(game);
    }

    this.endField();
  }
}
