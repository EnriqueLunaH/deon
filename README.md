# Deon

Deon is a first-person game set in an original miniature city. The game opens
at a worktable on the east lawn of the central park. The surrounding streets,
shops and blocks form a continuous 800 × 800 meter city at one meter per world
unit.

## Play

Use Node.js 20.19.x or later in the 20.x line, or Node.js 22.12 or later, and
a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The game immediately shows the worktable.

| Action | Control |
| --- | --- |
| Walk | WASD or arrow keys |
| Run | Hold Shift while moving |
| Look | Click the scene and move the mouse, or drag if pointer lock is unavailable |
| Release the cursor | Escape |
| Return to the table | R |
| Touch controls | Drag on the left half to walk and drag on the right half to look |

## Development

Check types with `npm exec -- tsc --noEmit`. Use `npm run build` to produce the
static game in `dist/` and `npm run preview` to serve it locally.

- `src/game/city.ts` builds the city blocks, park paths, and collision footprints.
- `src/game/worktable.ts` builds the worktable and its cutting mat.
- `src/game/player.ts` handles first-person movement and the starting position.
- `src/diorama/` contains the handcrafted shop geometry and instancing helpers.

[MIT](LICENSE)
