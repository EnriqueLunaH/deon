import { after } from 'node:test';
import { createServer } from 'vite';

let server;

export async function loadModules(...paths) {
  if (!server) {
    server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
    after(() => server.close());
  }
  const modules = await Promise.all(paths.map(path => server.ssrLoadModule(path)));
  return Object.assign({}, ...modules);
}

export function memoryBackend() {
  const values = new Map();
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => void values.set(key, String(value)),
    removeItem: key => void values.delete(key),
  };
}

const channel = value => {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export function contrastRatio(first, second) {
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const [a, b] = [lum(first), lum(second)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
