import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Attachment, AttachmentEntityType } from "./schema";

/** Lampiran per jenis entitas, dikelompokkan berdasarkan `entity_id`. RLS menyaring izinnya. */
export async function listAttachments(
  weddingId: string,
  entityType: AttachmentEntityType,
): Promise<Map<string, Attachment[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .select("id, entity_id, file_name, size_bytes")
    .eq("wedding_id", weddingId)
    .eq("entity_type", entityType)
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

/** Lampiran milik satu entitas tertentu (mis. halaman detail vendor). */
export async function listEntityAttachments(
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId: string,
): Promise<Attachment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .select("id, entity_id, file_name, size_bytes")
    .eq("wedding_id", weddingId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Gagal memuat lampiran: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id as string,
    entityId: row.entity_id as string,
    fileName: row.file_name as string,
    sizeBytes: Number(row.size_bytes),
  }));
}

/** Pembungkus untuk lampiran tugas checklist. */
export function listChecklistAttachments(weddingId: string): Promise<Map<string, Attachment[]>> {
  return listAttachments(weddingId, "checklist_item");
}
