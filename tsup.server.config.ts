import { defineConfig } from "tsup";

export default defineConfig({
  tsconfig: "tsconfig.server.json",
  entry: ["server/index.ts"],
  outDir: "dist-server",
  clean: true,
  bundle: true,
  splitting: false,
  sourcemap: true,
  minify: false,
  format: ["esm"],
  platform: "node",
  target: "node22",
  noExternal: [
    "@hono/node-server",
    "@hono/zod-openapi",
    "hono",
    "papaparse",
    "zod",
  ],
});
