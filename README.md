# Deon

Deon is an interactive 3D atlas and electronics workbench built with Three.js,
TypeScript and Vite.

## Run locally

Use Node.js 20.19.x or later in the 20.x line, or Node.js 22.12 or later. The
3D views require a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Run `npm exec -- tsc --noEmit` to check types.
Use `npm run build` to produce the static app in `dist/` and
`npm run preview` to serve that build locally.

## World Atlas

The atlas opens at **Lantern Quarter**, an original street diorama with
storefronts, tiled roofs, rooftop planters, utility wires, paper lanterns and a
moving tram. **Regional map** opens a raised terrain model of the fictional
Aonami Coast. Select the inset map pin to return to the street.

The region represents an **800 × 800 km** area at 10 km per world unit. Lantern
Quarter represents **110 × 95 m** at 5 m per world unit. Both views use their
own scale and update the scale bar as you zoom. The terrain's vertical scale is
exaggerated to make the relief visible. Models, terrain and signs are generated
locally with no external asset requests.

| Action | Control |
| --- | --- |
| Orbit | Drag or use one finger |
| Pan | Right-drag, use two fingers, or focus the canvas and press the arrow keys |
| Zoom | Scroll, pinch, use the view buttons, or focus the canvas and press + or − |
| Reset | Select the reset button or focus the canvas and press R |

## Circuit Workbench

Use **Circuit Workbench** in the header to open the original 170-hole breadboard
and desk. Drag to orbit, scroll to zoom, use WASD to pan, and press R to reset.
Component placement and electrical simulation are planned features.

## Source

- `src/diorama/` generates the street geometry, regional terrain and inset map.
- `src/systems/DioramaManager.ts` renders the atlas and manages the camera.
- `src/workbench.ts` initializes the electronics workbench.
- `.kiro/steering/project.md` provides project context for Kiro.

## License

[MIT](LICENSE)
