import { describe, expect, it } from "vitest";
import { publicRegistryClaimSchema, registryItemSchema } from "./schema";

describe("registry schemas", () => {
  it("memvalidasi item whole tanpa targetAmount dan mewajibkan targetAmount untuk fund/group", () => {
    const whole = registryItemSchema.safeParse({
      title: "Blender",
      mode: "whole",
      targetAmountRaw: "",
      externalUrl: "https://example.com/blender",
    });
    expect(whole.success).toBe(true);
    if (whole.success) expect(whole.data.targetAmount).toBeNull();

    const fundMissing = registryItemSchema.safeParse({
      title: "Dana Bulan Madu",
      mode: "fund",
      targetAmountRaw: "",
    });
    expect(fundMissing.success).toBe(false);

    const badUrl = registryItemSchema.safeParse({
      title: "XSS",
      mode: "whole",
      externalUrl: "javascript:alert(1)",
    });
    expect(badUrl.success).toBe(false);
  });

  it("memvalidasi payload klaim publik wishlist", () => {
    const ok = publicRegistryClaimSchema.safeParse({
      slug: "rina-dimas",
      itemId: "11111111-1111-4111-8111-111111111111",
      claimerName: "Budi",
      amount: 500_000,
      isAnonymous: true,
    });
    expect(ok.success).toBe(true);

    const invalid = publicRegistryClaimSchema.safeParse({
      slug: "bad slug!",
      itemId: "not-uuid",
      claimerName: "",
    });
    expect(invalid.success).toBe(false);
  });
});
