---
inclusion: always
---

# Deon

Deon is a first-person Three.js game. The player starts facing a worktable in
the central park of a miniature city with a 4 × 4 grid of blocks. The city is
approximately 356 × 356 meters, with one meter per world unit. The game opens
directly to its WebGL canvas.

## Project structure

- `src/game/game.ts` owns the renderer, camera, lighting and frame loop.
- `src/game/city.ts` builds the continuous city and park.
- `src/game/player.ts` handles first-person controls, collisions and spawn.
- `src/game/worktable.ts` models the worktable and cutting mat.
- `src/diorama/` holds reusable architecture and instanced geometry.

## Development

- Run `npm ci` and `npm run dev` for local development.
- Check types with `npm exec -- tsc --noEmit` and build with `npm run build`.
- Verify that the opening view shows the table, the player can move through the
  park, and reset returns to the table.
- Keep coordinates in meters and batch repeating geometry.
