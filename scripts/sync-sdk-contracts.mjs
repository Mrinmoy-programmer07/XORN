import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
const root = fileURLToPath(new URL("../", import.meta.url));
const files = {
  "shared.ts": "shared.ts",
  "transaction.ts": "transaction.ts",
  "simulation.ts": "simulation.ts",
  "analysis.ts": "analysis.ts",
  "security.ts": "security.ts",
  "stellar/asset-model.ts": "asset-model.ts",
  "transactions/intent.ts": "snapshot.ts",
  "security/intent.ts": "intent.ts",
  "security/policy.ts": "policy.ts",
};
let changed = false;
for (const [source, target] of Object.entries(files)) {
  let code = await readFile(resolve(root, "src/core", source), "utf8");
  if (source === "transactions/intent.ts") {
    code =
      'import { transactionIntentSchema } from "./transaction.js";\nimport { z } from "zod";\n' +
      code.slice(
        code.indexOf("export const intentSnapshotSchema"),
        code.indexOf("export function captureIntent"),
      );
  }
  if (source === "security/intent.ts") {
    code = code.replace(/import \{ classifyAddress \}[^;]+;/, "");
    code = code.replace(
      /export const contractAddress = z[\s\S]*?export const amountUnits/,
      "export const contractAddress = z.string().regex(/^C[A-Z2-7]{55}$/);\nexport const amountUnits",
    );
  }
  code = code.replace(
    /export type \{[^}]+\} from "\.\/security\/(rule|policy)";/g,
    "",
  );
  const aliases = {
    "@/core/stellar/asset-model": "./asset-model",
    "@/core/transaction": "./transaction",
    "@/core/transactions/intent": "./snapshot",
    "@/core/transactions/input": "./input",
    "./security/intent": "./intent",
  };
  for (const [a, b] of Object.entries(aliases))
    code = code.replaceAll('"' + a + '"', '"' + b + '"');
  code = code.replace(/from "(\.\/[^"\n]+?)(?<!\.js)"/g, 'from "$1.js"');
  code = await format(
    `// Generated from src/core/${source}. Run npm run sdk:sync; do not hand-edit.\n// Schemas only: no security rules, RPC adapter, wallet or execution issuer.\n${code}`,
    { parser: "typescript" },
  );
  const path = resolve(root, "packages/sdk/src/models", target);
  await mkdir(resolve(root, "packages/sdk/src/models"), { recursive: true });
  const existing = await readFile(path, "utf8").catch(() => "");
  if (existing.replaceAll("\r\n", "\n") !== code.replaceAll("\r\n", "\n")) {
    changed = true;
    if (!process.argv.includes("--check")) await writeFile(path, code);
  }
}
if (process.argv.includes("--check") && changed)
  throw new Error("SDK schema snapshots drifted. Run npm run sdk:sync.");
