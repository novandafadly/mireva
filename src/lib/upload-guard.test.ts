import { describe, expect, it } from "vitest";
import { withNetworkFallback } from "./upload-guard";

describe("withNetworkFallback", () => {
  it("meneruskan hasil bila unggahan berjalan", async () => {
    await expect(withNetworkFallback(async () => ({ ok: true }), { ok: false })).resolves.toEqual({
      ok: true,
    });
  });

  it("mengembalikan hasil cadangan bila jaringan putus di tengah unggahan", async () => {
    const dropped = async () => {
      throw new TypeError("Failed to fetch");
    };
    await expect(withNetworkFallback(dropped, { error: "upload" as const })).resolves.toEqual({
      error: "upload",
    });
  });
});
