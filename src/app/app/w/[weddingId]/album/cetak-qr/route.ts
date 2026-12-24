import { NextResponse } from "next/server";
import { z } from "zod";
import { buildAlbumTableTentPdf } from "@/features/album/table-tent-pdf";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, context: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await context.params;
  if (!idSchema.safeParse(weddingId).success) {
    return NextResponse.json({ error: "invalid_wedding_id" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const access = await getWeddingContext(weddingId, user.id);
  if (!access || !canView(access, "album")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const [{ data: wedding }, { data: invitation }, origin] = await Promise.all([
    supabase.from("weddings").select("display_name, date_start").eq("id", weddingId).maybeSingle(),
    supabase.from("invitations").select("slug, status").eq("wedding_id", weddingId).maybeSingle(),
    siteUrl(),
  ]);

  if (!wedding) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }
  if (!invitation || invitation.status !== "published") {
    return NextResponse.json(
      { error: "invitation_not_published" },
      { status: 409, headers: NO_STORE },
    );
  }

  const slug = String(invitation.slug).toLowerCase();
  const albumUrl = `${origin}/u/${slug}/album`;
  const bytes = await buildAlbumTableTentPdf({
    weddingName: String(wedding.display_name),
    albumUrl,
    dateLabel: (wedding.date_start as string | null) ?? undefined,
  });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="qr-meja-album-${slug}.pdf"`,
      ...NO_STORE,
    },
  });
}
