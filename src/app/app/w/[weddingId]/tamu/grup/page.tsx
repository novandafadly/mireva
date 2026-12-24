import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { AddGuestGroupForm, GuestGroupRow } from "@/features/guests/guest-forms";
import { listGuestGroups } from "@/features/guests/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("guests");
  return { title: t("groups.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GuestGroupsPage({
  params,
}: PageProps<"/app/w/[weddingId]/tamu/grup">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/tamu/grup`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("guests");
  if (!canView(context, "guests")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const supabase = await createClient();
  const [groups, guestsRes] = await Promise.all([
    listGuestGroups(weddingId),
    supabase.from("guests").select("group_id").eq("wedding_id", weddingId),
  ]);
  if (guestsRes.error) {
    throw new Error(`Gagal memuat hitungan grup tamu: ${guestsRes.error.message}`);
  }
  const countsByGroup = new Map<string, number>();
  for (const row of guestsRes.data ?? []) {
    const groupId = row.group_id as string | null;
    if (!groupId) continue;
    countsByGroup.set(groupId, (countsByGroup.get(groupId) ?? 0) + 1);
  }
  const editable = canEdit(context, "guests");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/tamu`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToList")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("groups.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("groups.lead")}</p>
      </div>

      {editable ? <AddGuestGroupForm weddingId={weddingId} /> : null}

      {groups.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("groups.empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {groups.map((group) => (
            <GuestGroupRow
              key={group.id}
              weddingId={weddingId}
              group={group}
              guestCount={countsByGroup.get(group.id) ?? 0}
              canEdit={editable}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
