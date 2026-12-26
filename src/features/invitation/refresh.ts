import "server-only";
import { updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Menyegarkan cache undangan publik milik sebuah pernikahan. Dipanggil dari server action yang
 * mengubah data yang ikut tampil di undangan (sesi acara, nama, tanggal, status arsip), supaya
 * tamu tidak melihat data lama sampai cache kedaluwarsa. Galat di sini tidak boleh menggagalkan
 * aksi utamanya.
 */
export async function refreshPublicInvitation(weddingId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("invitations")
      .select("slug")
      .eq("wedding_id", weddingId)
      .maybeSingle();
    if (data?.slug) updateTag(`invitation:${String(data.slug).toLowerCase()}`);
  } catch {
    // Cache akan kedaluwarsa sendiri dalam hitungan menit.
  }
}
