import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { RegistryAddForm, RegistryOwnerList } from "@/features/registry/owner-forms";
import { getOwnerRegistryData } from "@/features/registry/queries";
import { getWeddingContext } from "@/features/weddings/queries";

export const metadata: Metadata = {
  title: "Wishlist Kado",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OwnerRegistryPage({ params }: PageProps<"/app/w/[weddingId]/kado">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/kado`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  if (!canView(context, "registry")) {
    return (
      <p className="text-muted-foreground">Kamu nggak punya izin buat melihat Wishlist Kado.</p>
    );
  }

  const data = await getOwnerRegistryData(weddingId);
  const editable = canEdit(context, "registry") && context.status === "active";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            Wishlist Kado
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat daftar kado atau dana bersama tanpa memproses pembayaran di platform. Konfirmasi
            klaim tamu akan otomatis dicatat ke daftar kado Hari-H.
          </p>
        </div>
        {data.slug ? (
          <Link
            href={`/u/${data.slug}/kado`}
            target="_blank"
            className={buttonVariants({ variant: "outline" })}
          >
            Buka Halaman Publik
          </Link>
        ) : null}
      </header>

      {editable ? <RegistryAddForm weddingId={weddingId} disabled={!editable} /> : null}
      <RegistryOwnerList weddingId={weddingId} items={data.items} canEdit={editable} />
    </div>
  );
}
