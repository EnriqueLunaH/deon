---
inclusion: always
---

# Deon

Deon is a browser-based world atlas and 3D electronics workbench built with
TypeScript, Three.js and Vite. The atlas has two representations of the fictional
Aonami Coast. The regional model spans 800 × 800 km. Lantern Quarter is a
110 × 95 m street diorama linked to a point on that map.

## Project structure

- `src/main.ts` loads the atlas or the circuit workbench based on the URL.
- `src/atlas.ts` connects the navigation, map pin and scale bar to the atlas.
- `src/diorama/` generates the terrain, street, tram and signs.
- `src/systems/DioramaManager.ts` manages the atlas renderer and camera.
- `src/workbench.ts` starts the workbench with the original camera and mesh systems.

## Development

- Install locked dependencies with `npm ci` and start Vite with `npm run dev`.
- Check types with `npm exec -- tsc --noEmit` and build with `npm run build`.
- Verify both atlas views, the camera controls, the location pin and the
  electronics workbench when changing rendering or input.
- Keep atlas model units and the reported scale in sync. Batch repeated
  geometry and use the same terrain function for the inset map and 3D region.
