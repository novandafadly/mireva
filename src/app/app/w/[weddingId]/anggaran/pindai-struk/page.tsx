import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { getReceiptScannerData } from "@/features/ai-receipt/queries";
import { ReceiptScannerClient } from "@/features/ai-receipt/receipt-scanner-client";
import { isAiAvailable } from "@/lib/ai/availability";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";

export const metadata: Metadata = {
  title: "AI Pemindai Struk",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ReceiptScannerPage({
  params,
}: PageProps<"/app/w/[weddingId]/anggaran/pindai-struk">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/anggaran/pindai-struk`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  if (!canView(context, "budget")) {
    return <p className="text-muted-foreground">Kamu nggak punya izin buat melihat fitur ini.</p>;
  }

  if (!isAiAvailable()) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          AI Pemindai Struk
        </h1>
        <p className="text-sm text-muted-foreground">
          Pemindai struk belum tersedia saat ini. Kamu tetap bisa mencatat pembayaran secara manual.
        </p>
        <Link
          href={`/app/w/${weddingId}/anggaran/pembayaran`}
          className={buttonVariants({ variant: "outline" })}
        >
          Daftar Pembayaran
        </Link>
      </div>
    );
  }

  const data = await getReceiptScannerData(weddingId);
  if (!data) notFound();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            AI Pemindai Struk
          </h1>
          <p className="text-sm text-muted-foreground">
            Ekstrak nominal &amp; tanggal pembayaran dari foto atau teks struk. Hasil AI selalu
            berupa usulan dan wajib kamu konfirmasi sebelum masuk ke catatan pembayaran.
          </p>
        </div>
        <Link
          href={`/app/w/${weddingId}/anggaran/pembayaran`}
          className={buttonVariants({ variant: "outline" })}
        >
          Daftar Pembayaran
        </Link>
      </header>

      <ReceiptScannerClient
        weddingId={weddingId}
        monthlyQuota={data.monthlyQuota}
        usedThisMonth={data.usedThisMonth}
        monthWib={data.monthWib}
        budgetItems={data.budgetItems}
        scans={data.scans}
        canEditBudget={canEdit(context, "budget") && context.status === "active"}
        isDemoMode={!process.env.ANTHROPIC_API_KEY?.trim()}
      />
    </div>
  );
}
