import "server-only";
import { can } from "@/lib/entitlements";
import { assertOk } from "@/lib/supabase/assert-ok";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { ALBUM_BUCKET, type AlbumStatus } from "./schema";

export type AlbumPhoto = {
  id: string;
  uploaderName: string;
  status: AlbumStatus;
  sizeBytes: number;
  url: string | null;
};

export type ThankYou = {
  id: string;
  guestId: string | null;
  recipientName: string;
  message: string;
  phone: string | null;
  sentAt: string | null;
};

export type PublicAlbum = {
  displayName: string;
  templateKey: string;
  theme: unknown;
  uploadEnabled: boolean;
  photos: { url: string; uploaderName: string }[];
};

/** RLS membatasi ke anggota ber-izin `album`. URL bertanda tangan 1 jam. */
export async function getAlbumPhotos(weddingId: string): Promise<AlbumPhoto[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("album_photos")
    .select("id, path, uploader_name, status, size_bytes")
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
    .limit(500);
  assertOk({ error }, "foto album");
  const rows = data ?? [];
  const urls = new Map<string, string>();
  if (rows.length > 0) {
    const { data: signed } = await supabase.storage.from(ALBUM_BUCKET).createSignedUrls(
      rows.map((row) => row.path),
      3600,
    );
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }
  return rows.map((row) => ({
    id: row.id,
    uploaderName: row.uploader_name,
    status: row.status as AlbumStatus,
    sizeBytes: row.size_bytes,
    url: urls.get(row.path) ?? null,
  }));
}

export async function getThankYouMessages(weddingId: string): Promise<ThankYou[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("thank_you_messages")
    .select("id, guest_id, recipient_name, message, sent_at, guests (phone)")
    .eq("wedding_id", weddingId)
    .order("created_at");
  assertOk({ error }, "ucapan terima kasih");
  return (data ?? []).map((row) => {
    const guest = Array.isArray(row.guests) ? row.guests[0] : row.guests;
    return {
      id: row.id,
      guestId: row.guest_id,
      recipientName: row.recipient_name,
      message: row.message,
      phone: guest?.phone ?? null,
      sentAt: row.sent_at,
    };
  });
}

/** Galeri tamu: hanya foto approved pada undangan terbit (disaring di fungsi database). */
export async function getPublicAlbum(slug: string): Promise<PublicAlbum | null> {
  const service = createServiceClient();
  const { data, error } = await service.rpc("rpc_public_album", { p_slug: slug });
  // Galat basis data bukan "tidak ditemukan": dilempar supaya tidak tampil sebagai halaman 404.
  if (error) throw new Error("Gagal memuat album publik");
  const rows: { path: string; uploader_name: string }[] = data ?? [];
  const { data: info, error: infoError } = await service
    .from("invitations")
    .select("template_key, theme, weddings (display_name, status, limits)")
    .eq("slug", slug.trim().toLowerCase())
    .eq("status", "published")
    .maybeSingle();
  if (infoError) throw new Error("Gagal memuat album publik");
  const wedding = Array.isArray(info?.weddings) ? info.weddings[0] : info?.weddings;
  if (!wedding || wedding.status !== "active") return null;

  const urls = new Map<string, string>();
  if (rows.length > 0) {
    const { data: signed } = await service.storage.from(ALBUM_BUCKET).createSignedUrls(
      rows.map((row) => row.path),
      3600,
    );
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }
  const { limits } = wedding as { limits: unknown };
  return {
    displayName: wedding.display_name,
    templateKey: info?.template_key ?? "kertas-klasik",
    theme: info?.theme ?? null,
    uploadEnabled: can({ limits }, "album.enabled"),
    photos: rows.flatMap((row) => {
      const url = urls.get(row.path);
      return url ? [{ url, uploaderName: row.uploader_name }] : [];
    }),
  };
}
