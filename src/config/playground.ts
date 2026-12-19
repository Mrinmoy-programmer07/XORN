import "server-only";
import { demoConfigSchema } from "@/core/playground/registry";
export function getDemoConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const value = demoConfigSchema.safeParse({
    source: env.XORN_DEMO_SOURCE_ADDRESS,
    recipient: env.XORN_DEMO_RECIPIENT_ADDRESS,
    alternate: env.XORN_DEMO_ALTERNATE_RECIPIENT_ADDRESS || undefined,
    token: env.XORN_DEMO_TOKEN_CONTRACT,
  });
  return value.success ? Object.freeze(value.data) : null;
}
