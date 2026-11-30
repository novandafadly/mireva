import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Attachment } from "./schema";

/** Lampiran tugas checklist, dikelompokkan per tugas. RLS menyaring izinnya. */
export async function listChecklistAttachments(
  weddingId: string,
): Promise<Map<string, Attachment[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .select("id, entity_id, file_name, size_bytes")
    .eq("wedding_id", weddingId)
    .eq("entity_type", "checklist_item")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Gagal memuat lampiran: ${error.message}`);

  const byEntity = new Map<string, Attachment[]>();
  for (const row of data ?? []) {
    const attachment: Attachment = {
      id: row.id as string,
      entityId: row.entity_id as string,
      fileName: row.file_name as string,
      sizeBytes: Number(row.size_bytes),
    };
    const list = byEntity.get(attachment.entityId);
    if (list) list.push(attachment);
    else byEntity.set(attachment.entityId, [attachment]);
  }
  return byEntity;
}
