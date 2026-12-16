import { cpSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// Populate Next's official WASM fallback location on Windows. Some managed
// machines block native SWC modules. This does not modify OS security settings.
if (process.platform === "win32") {
  const require = createRequire(import.meta.url);
  const nextDirectory = dirname(require.resolve("next/package.json"));
  const wasmDirectory = dirname(
    require.resolve("@next/swc-wasm-nodejs/package.json"),
  );
  const readVersion = (directory) =>
    JSON.parse(readFileSync(join(directory, "package.json"), "utf8")).version;
  if (readVersion(nextDirectory) !== readVersion(wasmDirectory)) {
    throw new Error(
      "Next.js and @next/swc-wasm-nodejs must have matching versions.",
    );
  }
  const target = join(nextDirectory, "wasm", "@next", "swc-wasm-nodejs");
  mkdirSync(target, { recursive: true });
  cpSync(wasmDirectory, target, { recursive: true });
}
