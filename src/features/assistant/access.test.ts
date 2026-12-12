import { describe, expect, it } from "vitest";
import type { WeddingContext } from "@/features/weddings/queries";
import { resolveAssistantAccess } from "./access";

function ctx(over: Partial<WeddingContext> = {}, tokens = 200_000): WeddingContext {
  return {
    id: "w",
    displayName: "W",
    status: "active",
    entitlements: { limits: { "ai.monthly_tokens": tokens } },
    role: "owner",
    permissions: {},
    memberId: "m",
    ...over,
  };
}

describe("resolveAssistantAccess", () => {
  it("lets an owner read and apply", () => {
    expect(resolveAssistantAccess(ctx())).toEqual({ state: "ready", canApply: true });
  });

  it("denies members without planning view", () => {
    expect(
      resolveAssistantAccess(ctx({ role: "collaborator", permissions: { budget: "edit" } })),
    ).toEqual({ state: "noAccess" });
  });

  it("allows read-only members to chat but not to apply", () => {
    expect(
      resolveAssistantAccess(ctx({ role: "collaborator", permissions: { planning: "view" } })),
    ).toEqual({ state: "ready", canApply: false });
  });

  it("blocks applying on an archived wedding", () => {
    expect(resolveAssistantAccess(ctx({ status: "archived" }))).toEqual({
      state: "ready",
      canApply: false,
    });
  });

  it("reports plans without an AI quota", () => {
    expect(resolveAssistantAccess(ctx({}, 0))).toEqual({ state: "notIncluded" });
  });
});
