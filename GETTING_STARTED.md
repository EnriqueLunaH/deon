# Getting Started

1. Install a supported version of Node.js and use a browser with WebGL 2.
   See the [README](README.md#run-locally) for versions.
2. From the project directory, run `npm ci`.
3. Start Vite with `npm run dev` and open the URL it prints.
4. Drag to orbit around Lantern Quarter. Use **Regional map** in the Explore
   panel to see the 800 × 800 km Aonami Coast, then select the map pin to return.
5. Use **Circuit Workbench** in the header to open the electronics scene.

Run `npm exec -- tsc --noEmit` to check types and `npm run build` to prepare
the static site. Run `npm run preview` to verify the production build.

If port 5173 is in use, run `npm run dev -- --port 3000`. If the 3D view cannot
start, check that hardware acceleration and WebGL 2 are available in the
browser.
