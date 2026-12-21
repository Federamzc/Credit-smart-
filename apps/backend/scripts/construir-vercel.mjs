/**
 * Empaqueta el backend como una sola función de Vercel usando la Build Output API v3.
 * Genera `.vercel/output` en la raíz del repositorio. Uso: npm run build:vercel (desde la raíz).
 */
import { build } from "esbuild";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raizBackend = join(dirname(fileURLToPath(import.meta.url)), "..");
const raizRepo = join(raizBackend, "..", "..");
const salida = join(raizRepo, ".vercel", "output");
const funcion = join(salida, "functions", "index.func");

await rm(salida, { recursive: true, force: true });
await mkdir(funcion, { recursive: true });

await build({
  entryPoints: [join(raizBackend, "src", "vercel.ts")],
  outfile: join(funcion, "index.mjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: true,
  external: ["pg-native"],
  // Algunas dependencias (pino, pg) usan require(); se habilita dentro del módulo ESM.
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  logLevel: "info",
});

await writeFile(
  join(funcion, ".vc-config.json"),
  JSON.stringify({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false }, null, 2),
);
await writeFile(join(funcion, "package.json"), JSON.stringify({ type: "module" }));
// Todas las rutas (/salud, /v1/*, /panel) van a la misma función.
await writeFile(
  join(salida, "config.json"),
  JSON.stringify({ version: 3, routes: [{ src: "/(.*)", dest: "/index" }] }, null, 2),
);
console.log("✔ .vercel/output listo");
