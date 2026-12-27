import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { netCostLine } from "@/features/finance/calc";
import { GiftsManager } from "@/features/finance/gifts-client";
import { getAdvancedFinanceData } from "@/features/finance/queries";
import { canEdit, canView } from "@/features/members/access";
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
  const netLine = netCostLine(giftRecap.netWeddingCost);
  const editable = canEdit(context, "budget") && context.status === "active";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            Rekap Amplop &amp; Kado
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat dan pantau amplop tunai, transfer/dana digital, kado barang (dari Hari H, manual,
            &amp; Wishlist), dan estimasi biaya bersih pernikahan.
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
              {netLine.isSurplus
                ? `Surplus ${formatRupiah(netLine.amount)}`
                : formatRupiah(netLine.amount)}
            </dd>
          </div>
        </dl>
      </section>

      <GiftsManager
        weddingId={weddingId}
        gifts={data.gifts}
        guests={data.guests}
        editable={editable}
      />
    </div>
  );
}
