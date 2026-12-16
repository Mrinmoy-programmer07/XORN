// @vitest-environment node
import { it, expect, vi } from "vitest";
import { createVarialAdapter } from "@/core/wallet/varial";
it("never imports or invokes the browser SDK on the server", async () => {
  const load = vi.fn().mockRejectedValue(new Error("must not import"));
  await expect(createVarialAdapter(load).installed()).rejects.toMatchObject({
    detail: { code: "WALLET_API_UNAVAILABLE" },
  });
  expect(load).not.toHaveBeenCalled();
});
