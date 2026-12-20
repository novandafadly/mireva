import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { getAdvancedFinanceData } from "@/features/finance/queries";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = {
  title: "Rekap Amplop & Kado",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GiftRecapPage({
  params,
}: PageProps<"/app/w/[weddingId]/anggaran/amplop-kado">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/anggaran/amplop-kado`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  if (!canView(context, "budget")) {
    return (
      <p className="text-muted-foreground">
        Kamu nggak punya izin buat melihat rekap amplop &amp; kado.
      </p>
    );
  }

  const data = await getAdvancedFinanceData(weddingId);
  if (!data) notFound();

  const { giftRecap } = data;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-extrabold">Rekap Amplop &amp; Kado</h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan amplop tunai, transfer/dana digital, kado barang (dari Hari-H &amp; Wishlist),
            dan estimasi biaya bersih pernikahan.
          </p>
        </div>
        <Link
          href={`/app/w/${weddingId}/anggaran/lanjutan`}
          className={buttonVariants({ variant: "outline" })}
        >
          Keuangan Lanjutan
        </Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <p className="text-xs text-muted-foreground">Amplop Tunai</p>
          <p className="mt-1 font-heading text-xl font-extrabold">
            {formatRupiah(giftRecap.cashTotal)}
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <p className="text-xs text-muted-foreground">Amplop Digital / Dana</p>
          <p className="mt-1 font-heading text-xl font-extrabold">
            {formatRupiah(giftRecap.digitalTotal)}
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <p className="text-xs text-muted-foreground">Kado Barang</p>
          <p className="mt-1 font-heading text-xl font-extrabold">{giftRecap.itemCount} item</p>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <p className="text-xs text-muted-foreground">Biaya Bersih (Realisasi - Amplop)</p>
          <p className="mt-1 font-heading text-xl font-extrabold text-brand-text">
            {giftRecap.netWeddingCost >= 0
              ? formatRupiah(giftRecap.netWeddingCost)
              : `Surplus ${formatRupiah(Math.abs(giftRecap.netWeddingCost))}`}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5 shadow-card">
        <h2 className="mb-3 font-heading text-lg font-extrabold">
          Daftar Amplop &amp; Kado Tercatat
        </h2>
        {data.gifts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada catatan amplop atau kado dari check-in Hari-H maupun Wishlist Kado.
          </p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {data.gifts.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background px-3.5 py-2.5"
              >
                <div>
                  <p className="font-medium">{g.label || "Amplop / Kado"}</p>
                  <p className="text-xs text-muted-foreground">
                    Jenis: {g.kind} · Sumber: {g.source}
                  </p>
                </div>
                <span className="font-semibold">
                  {g.amount !== null ? formatRupiah(g.amount) : "Kado fisik"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
