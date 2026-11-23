---
inclusion: always
---

# Deon

Deon is a browser-based 3D protoboard workbench built with TypeScript, Three.js,
and Vite. The initial version renders a desk and a 170-hole protoboard and
supports orbit, zoom, pan, and camera reset. Component placement and electrical
simulation are planned features.

## Project structure

- `src/main.ts` initializes the app and updates the performance display.
- `src/systems/SceneManager.ts` owns the renderer and the animation loop.
- `src/systems/MeshFactory.ts` builds the table and protoboard geometry.
- `src/systems/LightingSystem.ts` configures the scene lights and shadows.
- `src/systems/CameraController.ts` handles camera controls.
- `src/types/index.ts` holds shared configuration types.

## Development

- Install locked dependencies with `npm ci` and use `npm run dev` to launch the workbench.
- Run `npm run build` before publishing. For rendering or input changes, open
  the workbench and verify the board, lighting, orbit, zoom, pan, and reset.
- Reuse the existing mesh and scene systems. Preserve instancing for the
  protoboard holes to keep draw calls low.
