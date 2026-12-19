import { readFile } from "node:fs/promises";
import { XornClient, XornError } from "@xorn/sdk";
const args = process.argv.slice(2);
if (args.length < 3 || args.some((a) => a.startsWith("--") && a !== "--json")) {
  process.stderr.write(
    "Usage: node examples/node-cli/index.mjs <XORN-origin> <unsigned-xdr-file> <independent-intent-json-file> [--json]\n",
  );
  process.exitCode = 1;
} else {
  try {
    const [baseUrl, xdrPath, intentPath] = args;
    const xdr = await readFile(xdrPath, "utf8"),
      intentText = await readFile(intentPath, "utf8");
    if (xdr.length > 87384 || intentText.length > 16384)
      throw new Error("Input limit");
    const result = await new XornClient({
      baseUrl,
      network: "TESTNET",
    }).analyze({ xdr, intent: JSON.parse(intentText) });
    process.stdout.write(
      args.includes("--json")
        ? JSON.stringify(result, null, 2) + "\n"
        : `${result.report.verdict}\n${result.report.findings.map((f) => `${f.ruleId}: ${f.title}`).join("\n")}\nAdvisory analysis only. No signature, submission or safety guarantee.\n`,
    );
    process.exitCode = result.report.verdict === "NO_FLAGS" ? 0 : 2;
  } catch (e) {
    process.stderr.write(
      e instanceof XornError
        ? `${e.code}: ${e.message}\n`
        : "Could not read or validate the specified unsigned transaction and independent intent.\n",
    );
    process.exitCode = 1;
  }
}
