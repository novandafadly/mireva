import { canEdit, canView } from "@/features/members/access";
import type { WeddingContext } from "@/features/weddings/queries";
import { limit } from "@/lib/entitlements";

export type AssistantAccess =
  { state: "noAccess" } | { state: "notIncluded" } | { state: "ready"; canApply: boolean };

/** Single source for the assistant page and the side panel; RLS remains the real gate. */
export function resolveAssistantAccess(context: WeddingContext): AssistantAccess {
  if (!canView(context, "planning")) return { state: "noAccess" };
  if (limit(context.entitlements, "ai.monthly_tokens") <= 0) return { state: "notIncluded" };
  return { state: "ready", canApply: canEdit(context, "planning") };
}
