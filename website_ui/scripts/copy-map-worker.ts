// Copies the MapLibre web worker into public/ so the static export serves it at a fixed URL.
// Bundlers cannot follow MapLibre's computed `new URL(name, import.meta.url)` worker lookup, so the app
// points MapLibre at this copy with `setWorkerUrl` (see MAP_WORKER_URL).
//
// Run: pnpm map-worker   (also runs automatically before `dev` and `build`)
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const here = new URL(".", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(`${here}../node_modules/maplibre-gl/package.json`, "utf-8")) as { version: string };
const fileName = `maplibre-gl-worker-${pkg.version}.mjs`;
const constants = readFileSync(`${here}../src/features/forecast/constants.ts`, "utf-8");
if (!constants.includes(`"/vendor/${fileName}"`)) {
  throw new Error(`MAP_WORKER_URL in src/features/forecast/constants.ts must be "/vendor/${fileName}"`);
}
const target = `${here}../public/vendor/${fileName}`;
mkdirSync(`${here}../public/vendor`, { recursive: true });
copyFileSync(`${here}../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs`, target);
console.log(`copied MapLibre worker ${pkg.version}`);
