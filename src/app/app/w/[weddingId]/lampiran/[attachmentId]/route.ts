import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ATTACHMENT_BUCKET } from "@/features/attachments/schema";
import { getUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Cukup untuk memulai unduhan, tidak cukup untuk jadi link yang dibagikan. */
const SIGNED_URL_SECONDS = 60;

const idSchema = z.uuid();
const notFound = () => new NextResponse(null, { status: 404 });

/**
 * Unduh lampiran: server membuat signed URL berumur pendek dengan sesi
 * pengguna (RLS dan kebijakan Storage berlaku), lalu mengalihkan ke sana.
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext<"/app/w/[weddingId]/lampiran/[attachmentId]">,
) {
  const { weddingId, attachmentId } = await context.params;
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(attachmentId).success) {
    return notFound();
  }
  if (!(await getUser())) return new NextResponse(null, { status: 401 });

  const supabase = await createClient();
  const { data: attachment } = await supabase
    .from("attachments")
    .select("path, file_name")
    .eq("id", attachmentId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!attachment) return notFound();

  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(attachment.path as string, SIGNED_URL_SECONDS, {
      download: attachment.file_name as string,
    });
  if (error) return notFound();

  const response = NextResponse.redirect(data.signedUrl, 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
