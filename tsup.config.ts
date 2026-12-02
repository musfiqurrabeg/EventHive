import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts"],
  // package.json is "type": "commonjs", so a single CJS bundle is emitted as
  // dist/server.js. (An ESM build would be dist/server.mjs, which Vercel
  // would not pick up, and its import.meta banner is invalid inside CJS.)
  format: ["cjs"],
  target: "node22",
  outDir: "dist",
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: true,
});
