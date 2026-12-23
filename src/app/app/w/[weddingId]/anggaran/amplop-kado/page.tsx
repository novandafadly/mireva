import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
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
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            Rekap Amplop &amp; Kado
          </h1>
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

      <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7">
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <dl className="relative grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-0">
          <div className="lg:pr-6">
            <dt className="text-xs text-nav-label">Amplop Tunai</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-white tabular-nums md:text-2xl">
              {formatRupiah(giftRecap.cashTotal)}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">Amplop Digital / Dana</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-white tabular-nums md:text-2xl">
              {formatRupiah(giftRecap.digitalTotal)}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">Kado Barang</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-white tabular-nums md:text-2xl">
              {giftRecap.itemCount} item
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:pl-6">
            <dt className="text-xs text-nav-label">Biaya Bersih (Realisasi - Amplop)</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-lime tabular-nums md:text-2xl">
              {giftRecap.netWeddingCost >= 0
                ? formatRupiah(giftRecap.netWeddingCost)
                : `Surplus ${formatRupiah(Math.abs(giftRecap.netWeddingCost))}`}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="mb-4 font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Daftar Amplop &amp; Kado Tercatat
        </h2>
        {data.gifts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada catatan amplop atau kado dari check-in Hari-H maupun Wishlist Kado.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5 text-sm">
            {data.gifts.map((g) => (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3"
              >
                <div className="flex flex-col gap-1">
                  <p className="font-semibold">{g.label || "Amplop / Kado"}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                      {g.kind}
                    </span>
                    <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-muted-foreground">
                      {g.source}
                    </span>
                  </div>
                </div>
                <span className="font-semibold tabular-nums">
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
