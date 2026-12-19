import { mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
mkdirSync(".impeccable/review", { recursive: true });
if (!process.env.npm_execpath) throw new Error("Run with npm run sdk:pack.");
const packed = spawnSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "pack",
    "--workspace",
    "@xorn/sdk",
    "--pack-destination",
    ".impeccable/review",
  ],
  { stdio: "inherit" },
);
if (packed.error) throw packed.error;
process.exitCode = packed.status ?? 1;
