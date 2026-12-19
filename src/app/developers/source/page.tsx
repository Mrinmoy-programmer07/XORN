import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
export const metadata: Metadata = { title: "SDK source" };
export default async function SdkSource() {
  // Fixed public package files only. No URL-derived path or environment/config file access.
  const files = [
    "index.ts",
    "client.ts",
    "http.ts",
    "contracts.ts",
    "errors.ts",
  ];
  const values = await Promise.all(
    files.map(async (name) => ({
      name,
      code: await readFile(
        join(process.cwd(), "packages/sdk/src", name),
        "utf8",
      ),
    })),
  );
  return (
    <div className="page-content developer-hub">
      <h1 className="page-title">SDK source</h1>
      <p className="page-description">
        Public @xorn/sdk entry points from this application build. Package
        directory: packages/sdk. MIT licensed; unpublished.
      </p>
      <Link href="/developers">Return to Developer Hub</Link>
      {values.map((f) => (
        <section key={f.name}>
          <h2>{f.name}</h2>
          <pre>{f.code}</pre>
        </section>
      ))}
    </div>
  );
}
