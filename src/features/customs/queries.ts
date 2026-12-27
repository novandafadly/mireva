import "server-only";
import { assertOk } from "@/lib/supabase/assert-ok";
import { createClient } from "@/lib/supabase/server";
import {
  presentCustomTemplate,
  type CustomKey,
  type CustomTemplateItem,
  type PresentedCustomTemplate,
} from "./render";

function parseTemplateItems(raw: unknown): CustomTemplateItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomTemplateItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    if (typeof obj.key !== "string" || typeof obj.title !== "string") continue;
    items.push({
      key: obj.key,
      stage: typeof obj.stage === "string" ? obj.stage : "m3",
      kind: obj.kind === "admin_docs" ? "admin_docs" : "adat",
      title: obj.title,
      description: typeof obj.description === "string" ? obj.description : "",
    });
  }
  return items;
}

export async function getWeddingCustomsData(weddingId: string): Promise<{
  selectedCustoms: CustomKey[];
  templates: PresentedCustomTemplate[];
  importedKeys: string[];
}> {
  const supabase = await createClient();
  const [weddingRes, templatesRes, importedRes] = await Promise.all([
    supabase.from("weddings").select("customs").eq("id", weddingId).maybeSingle(),
    supabase
      .from("content_templates")
      .select(
        "custom_key, title, summary, disclaimer, items, review_status, needs_review, reviewed_by, reviewed_at",
      )
      .order("custom_key", { ascending: true }),
    supabase
      .from("checklist_items")
      .select("template_key")
      .eq("wedding_id", weddingId)
      .like("template_key", "adat:%"),
  ]);

  assertOk(weddingRes, "adat wedding");
  assertOk(templatesRes, "templat adat");
  assertOk(importedRes, "daftar tugas adat");

  const templates = (templatesRes.data ?? []).map((row) =>
    presentCustomTemplate({
      customKey: row.custom_key as CustomKey,
      title: row.title,
      summary: row.summary,
      disclaimer: row.disclaimer,
      items: parseTemplateItems(row.items),
      reviewStatus: row.review_status as "draft" | "reviewed",
      needsReview: row.needs_review,
      reviewedBy: row.reviewed_by,
      reviewedAt: row.reviewed_at,
    }),
  );

  const importedKeys = (importedRes.data ?? [])
    .map((r) => r.template_key)
    .filter((k): k is string => typeof k === "string");

  return {
    selectedCustoms: (weddingRes.data?.customs ?? []) as CustomKey[],
    templates,
    importedKeys,
  };
}
