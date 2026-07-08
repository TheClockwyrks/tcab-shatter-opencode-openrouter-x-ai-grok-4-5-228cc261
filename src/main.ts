import { DT } from "./constants";
import { Game } from "./game";
import { Renderer } from "./render";

const canvas = document.getElementById("game") as HTMLCanvasElement;
const game = new Game();
const renderer = new Renderer(canvas);

// expose for Playwright automation / verification
(window as unknown as { __game: Game }).__game = game;

const pressed = new Set<string>();

function isTypingKey(e: KeyboardEvent): boolean {
  return false;
}

window.addEventListener("keydown", (e) => {
  if (isTypingKey(e)) return;
  const k = e.code;
  if (
    [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyP",
      "Escape",
      "Enter",
    ].includes(k)
  ) {
    e.preventDefault();
  }
  if (pressed.has(k)) {
    // still update held keys for flight
  }
  pressed.add(k);

  const inMenu =
    game.state === "title" ||
    game.state === "howto" ||
    game.state === "paused" ||
    game.state === "gameover";

  if (inMenu) {
    if (k === "ArrowUp" || k === "KeyW") {
      game.menuUp();
    } else if (k === "ArrowDown" || k === "KeyS") {
      game.menuDown();
    } else if (k === "Enter" || k === "Space") {
      if (game.state === "howto") {
        game.state = "title";
        game.menuIndex = 0;
      } else game.menuConfirm();
    } else if (k === "Escape") {
      if (game.state === "howto" || game.state === "gameover") {
        game.state = "title";
        game.menuIndex = 0;
        game.seedBgRocks();
      } else if (game.state === "paused") {
        game.state = "playing";
      }
    }
    return;
  }

  if (game.state === "playing") {
    if (k === "Escape" || k === "KeyP") {
      game.state = "paused";
      game.pauseIndex = 0;
      return;
    }
  }

  syncKeys();
});

window.addEventListener("keyup", (e) => {
  pressed.delete(e.code);
  syncKeys();
});

function syncKeys(): void {
  game.keys.left = pressed.has("ArrowLeft") || pressed.has("KeyA");
  game.keys.right = pressed.has("ArrowRight") || pressed.has("KeyD");
  game.keys.up = pressed.has("ArrowUp") || pressed.has("KeyW");
  game.keys.fire = pressed.has("Space");
}

let acc = 0;
let last = performance.now();

function frame(now: number): void {
  const raw = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += raw;
  while (acc >= DT) {
    game.step(DT);
    acc -= DT;
  }
  renderer.render(game);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
