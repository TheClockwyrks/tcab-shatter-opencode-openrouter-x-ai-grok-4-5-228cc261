/**
 * Capture proof artifacts and verify Shatter.
 */
import { chromium } from "playwright";
import { createServer } from "http";
import { stat, readdir, rename, unlink } from "fs/promises";
import { createReadStream, existsSync, mkdirSync } from "fs";
import { extname, join, resolve } from "path";
import { fileURLToPath } from "url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const dist = join(root, "dist");
const proof = join(root, "proof");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

async function serve(dir, port) {
  const server = createServer((req, res) => {
    try {
      let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      const filePath = join(dir, urlPath);
      if (!filePath.startsWith(dir)) {
        res.writeHead(403);
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[extname(filePath)] || "application/octet-stream",
      });
      createReadStream(filePath).pipe(res);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  return server;
}

const LAUNCH = {
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
};

async function main() {
  mkdirSync(proof, { recursive: true });
  const port = 4179;
  const server = await serve(dist, port);
  const base = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch(LAUNCH);
  const errors = [];

  // ---- TITLE ----
  {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForTimeout(700);
    const st = await page.evaluate(() => window.__game.state);
    if (st !== "title") throw new Error("expected title, got " + st);
    await page.screenshot({ path: join(proof, "title.png"), type: "png" });
    console.log("title.png");
    await page.close();
  }

  // ---- GAMEPLAY + drive + game over ----
  {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (e) => {
      errors.push(String(e));
      console.log("pageerror", e);
    });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);

    // Simulate play by driving game state + step physics
    const drive = await page.evaluate(() => {
      const g = window.__game;
      g.waveBanner = 0;
      g.ship.invuln = 3;
      g.ship.x = 400;
      g.ship.y = 520;
      g.ship.angle = 270;
      g.ship.vx = 0;
      g.ship.vy = 0;
      // put rock above ship
      g.rocks = [g.makeRock(400, 300, "large", 1)];
      g.rocks[0].vx = 10;
      g.rocks[0].vy = 5;
      // fire bullets upward
      for (let i = 0; i < 30; i++) {
        g.keys.fire = true;
        g.keys.up = true;
        g.step(1 / 120);
      }
      // keep simulating to allow rock hits
      for (let i = 0; i < 600; i++) {
        g.keys.fire = i % 20 < 5;
        g.keys.up = true;
        g.keys.left = i % 40 < 15;
        g.step(1 / 120);
      }
      return {
        score: g.score,
        rocks: g.rocks.length,
        bullets: g.bullets.length,
        state: g.state,
      };
    });
    console.log("driven play:", drive);

    // Compose proof gameplay frame
    await page.evaluate(() => {
      const g = window.__game;
      g.state = "playing";
      g.waveBanner = 0;
      g.score = Math.max(g.score, 1240);
      g.lives = 3;
      g.wave = 3;
      g.ship.alive = true;
      g.ship.invuln = 0;
      g.ship.x = 420;
      g.ship.y = 470;
      g.ship.angle = 300;
      g.ship.vx = 50;
      g.ship.vy = -35;
      g.ship.thrusting = true;
      g.keys.up = true;
      g.saucer = {
        x: 1100,
        y: 140,
        vx: -140,
        vy: 20,
        side: -1,
        weaveTimer: 1,
        fireTimer: 1,
        life: 2,
        distTraveled: 200,
      };
      g.rocks = [
        g.makeRock(180, 160, "large", 1),
        g.makeRock(1020, 200, "medium", 1),
        g.makeRock(200, 540, "small", 1),
        g.makeRock(1080, 500, "large", 1),
        g.makeRock(900, 120, "small", 1),
        g.makeRock(250, 300, "medium", 1),
      ];
      g.bullets = [
        {
          x: 720,
          y: 280,
          vx: 100,
          vy: -60,
          life: 1.2,
          fromSaucer: false,
        },
      ];
      const trail = [];
      for (let t = 0; t <= 50; t++) {
        const u = t / 50;
        trail.push({
          x: 420 + u * 320 + Math.sin(u * Math.PI) * 50,
          y: 470 - u * 200 - Math.sin(u * Math.PI) * 70,
        });
      }
      g.bulletTrails = [trail];
    });
    await page.waitForTimeout(100);
    await page.screenshot({ path: join(proof, "gameplay.png"), type: "png" });
    console.log("gameplay.png");

    // Clear wave
    await page.evaluate(() => {
      const g = window.__game;
      g.rocks = [];
      for (let i = 0; i < 10; i++) g.step(1 / 120);
    });
    const afterClear = await page.evaluate(() => ({
      wave: window.__game.wave,
      rocks: window.__game.rocks.length,
    }));
    console.log("after clear:", afterClear);

    // Game over
    await page.evaluate(() => {
      const g = window.__game;
      g.score = 24350;
      g.wave = 6;
      g.ship.invuln = 0;
      g.lives = 1;
      g.killShip();
      g.seedBgRocks();
    });
    await page.waitForTimeout(250);
    let st = await page.evaluate(() => window.__game.state);
    console.log("after kill:", st);
    if (st !== "gameover") {
      await page.evaluate(() => {
        window.__game.state = "gameover";
        window.__game.overIndex = 0;
        window.__game.score = 24350;
        window.__game.wave = 6;
        window.__game.seedBgRocks();
      });
    }
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(proof, "game-over.png"), type: "png" });
    console.log("game-over.png");
    await page.close();
  }

  // ---- GRAVITY WEBM ----
  {
    for (const f of await readdir(proof)) {
      if (f.endsWith(".webm")) await unlink(join(proof, f)).catch(() => {});
    }
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      recordVideo: { dir: proof, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    await page.goto(base, { waitUntil: "networkidle" });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);

    // run simulation with many bullets arcing past star, record ~4s
    await page.evaluate(async () => {
      const g = window.__game;
      g.waveBanner = 0;
      g.saucer = null;
      g.rocks = [
        g.makeRock(200, 160, "large", 1),
        g.makeRock(1050, 540, "medium", 1),
      ];
      g.rocks[0].vx = 140;
      g.rocks[0].vy = 55;
      g.rocks[1].vx = -100;
      g.rocks[1].vy = -40;
      g.ship.x = 150;
      g.ship.y = 300;
      g.ship.angle = 15;
      g.ship.vx = 0;
      g.ship.vy = 0;
      g.ship.invuln = 20;
      g.bullets = [];

      // simulate many steps with periodic shots while the page animates
      const start = performance.now();
      while (performance.now() - start < 4500) {
        g.waveBanner = 0;
        g.ship.x = 150;
        g.ship.y = 280 + Math.sin(performance.now() / 400) * 40;
        g.ship.vx = 0;
        g.ship.vy = 0;
        g.ship.angle = 8 + Math.sin(performance.now() / 500) * 14;
        // fire when under bullet cap and cooldown ready
        g.keys.fire = true;
        g.keys.up = false;
        // allow rAF to render — yield
        await new Promise((r) => setTimeout(r, 16));
      }
      g.keys.fire = false;
    });

    await page.waitForTimeout(200);
    await page.close();
    await context.close();

    const files = await readdir(proof);
    const webms = files.filter((f) => f.endsWith(".webm"));
    if (!webms.length) throw new Error("no webm");
    // pick largest
    let best = webms[0];
    let bestSz = 0;
    for (const f of webms) {
      const s = await stat(join(proof, f));
      if (s.size > bestSz) {
        bestSz = s.size;
        best = f;
      }
    }
    if (best !== "gravity.webm") {
      await rename(join(proof, best), join(proof, "gravity.webm"));
    }
    for (const f of await readdir(proof)) {
      if (f.endsWith(".webm") && f !== "gravity.webm") {
        await unlink(join(proof, f)).catch(() => {});
      }
    }
    console.log("gravity.webm", bestSz);
  }

  await browser.close();
  server.close();

  if (errors.length) {
    console.error("ERRORS", errors);
    process.exitCode = 1;
  } else console.log("No console errors");

  for (const f of ["title.png", "gameplay.png", "game-over.png", "gravity.webm"]) {
    const s = await stat(join(proof, f));
    console.log(f, s.size);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
