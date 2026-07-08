# Shatter

Neon top-down space-rock shooter with a central **gravity well**. Fly on pure
momentum, bend shots around the star, split rocks, clear denser waves, and dodge
the hunting saucer — entirely in the browser.

## Install

```bash
npm ci
```

## Development

```bash
npm run dev
```

Opens a Vite dev server. Play in the browser URL it prints.

## Production build

```bash
npm run build
```

Static output lands in `dist/`. Serve that folder at the root of any static file
server:

```bash
npm run preview
# or: npx serve dist
```

## Controls

| Action | Keys |
| --- | --- |
| Rotate | `A` / `D` or `←` / `→` |
| Thrust | `W` or `↑` |
| Fire | `Space` |
| Pause | `Esc` or `P` |
| Menus | `↑`/`↓` (or `W`/`S`) move, `Enter`/`Space` select, `Esc` back |

## How it plays

A star sits at the center of the field. It pulls every **bullet** and **rock**,
curving their paths — but not your ship or the enemy saucer (powered craft).
Dive past the core to slide around it; rocks that fall in are recycled from the
edge so the field never empties from gravity alone. Shoot rocks to split them
(Large → Medium → Small). Clear the field to advance waves. Extra life every
10,000 points.
