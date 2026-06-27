import { createRequire as __crReq } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";

globalThis.require = __crReq(import.meta.url);

const dir = path.dirname(fileURLToPath(import.meta.url));

await build({
  entryPoints: { "app.vercel": path.resolve(dir, "src/app.ts") },
  platform: "node",
  bundle: true,
  format: "esm",
  outdir: path.resolve(dir, "dist"),
  outExtension: { ".js": ".mjs" },
  external: ["*.node", "sharp", "pg-native"],
  sourcemap: false,
  plugins: [esbuildPluginPino({ transports: ["pino-pretty"] })],
  banner: {
    js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';
globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);`,
  },
});
