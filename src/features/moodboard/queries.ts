import "server-only";
import { assertOk } from "@/lib/supabase/assert-ok";
import { createClient } from "@/lib/supabase/server";
import { MOODBOARD_BUCKET } from "./schema";

export type MoodboardImage = {
  id: string;
  caption: string;
  palette: string[];
  url: string | null;
};

export type MoodboardData = {
  id: string;
  title: string;
  images: MoodboardImage[];
};

function toPalette(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** RLS membatasi ke anggota ber-izin `moodboard`. URL gambar bertanda tangan 1 jam. */
export async function getMoodboards(weddingId: string): Promise<MoodboardData[]> {
  const supabase = await createClient();
  const [boardsRes, imagesRes] = await Promise.all([
    supabase
      .from("moodboards")
      .select("id, title")
      .eq("wedding_id", weddingId)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("moodboard_images")
      .select("id, moodboard_id, path, caption, palette")
      .eq("wedding_id", weddingId)
      .order("sort_order")
      .order("created_at"),
  ]);

  assertOk(boardsRes, "moodboard");
  assertOk(imagesRes, "gambar moodboard");
  const boards = boardsRes.data;
  const images = imagesRes.data;
  const rows = images ?? [];
  const urls = new Map<string, string>();
  if (rows.length > 0) {
    const { data: signed } = await supabase.storage.from(MOODBOARD_BUCKET).createSignedUrls(
      rows.map((row) => row.path),
      3600,
    );
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }

  return (boards ?? []).map((board) => ({
    id: board.id,
    title: board.title,
    images: rows
      .filter((row) => row.moodboard_id === board.id)
      .map((row) => ({
        id: row.id,
        caption: row.caption,
        palette: toPalette(row.palette),
        url: urls.get(row.path) ?? null,
      })),
  }));
}
