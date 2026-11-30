import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ATTACHMENT_BUCKET } from "./schema";

/**
 * Menghapus objek lewat Storage API dengan sesi pengguna. Kegagalan tidak
 * menggagalkan aksi pengguna: sisanya jadi objek yatim yang tidak bisa dibaca
 * tanpa izin modul, dan dicatat supaya bisa dibersihkan.
 */
export async function removeObjects(supabase: SupabaseClient, paths: readonly string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(ATTACHMENT_BUCKET).remove([...paths]);
  if (error) console.error(`Gagal menghapus ${paths.length} objek lampiran: ${error.message}`);
}
