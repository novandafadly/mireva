import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import {
  PartiesAndContributionsSection,
  SavingsSection,
  SharesFormSection,
  SimulationsSection,
} from "@/features/finance/advanced-finance-client";
import { getAdvancedFinanceData } from "@/features/finance/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export const metadata: Metadata = {
  title: "Keuangan Lanjutan",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdvancedFinancePage({
  params,
}: PageProps<"/app/w/[weddingId]/anggaran/lanjutan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  if (!canView(context, "budget")) {
    return <p className="text-muted-foreground">Kamu nggak punya izin buat melihat anggaran.</p>;
  }

  const data = await getAdvancedFinanceData(weddingId);
  if (!data) notFound();

  if (!data.hasAdvancedFinance) {
    return (
      <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em]">
          Keuangan Lanjutan
        </h1>
        <p className="text-sm text-muted-foreground">
          Fitur patungan pihak (basis poin), arus kas bulanan, simulasi RSVP, target tabungan, dan
          ekspor laporan Excel/PDF tidak tersedia pada paket wedding ini.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/app/w/${weddingId}/pengaturan/paket`}
            className={buttonVariants({ variant: "default" })}
          >
            Lihat Paket &amp; Kuota
          </Link>
          <Link
            href={`/app/w/${weddingId}/anggaran`}
            className={buttonVariants({ variant: "outline" })}
          >
            Kembali ke Anggaran
          </Link>
        </div>
      </div>
    );
  }

  const editable = canEdit(context, "budget") && context.status === "active";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            Keuangan Lanjutan
          </h1>
          <p className="text-sm text-muted-foreground">
            Patungan pihak (100% / 10.000 basis poin), arus kas bulanan, simulasi jumlah tamu RSVP (
            {data.rsvpAttendingPax} pax hadir), dan target tabungan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/app/w/${weddingId}/anggaran/amplop-kado`}
            className={buttonVariants({ variant: "outline" })}
          >
            Rekap Amplop &amp; Kado
          </Link>
          <a
            href={`/app/w/${weddingId}/anggaran/laporan?format=xlsx`}
            download
            className={buttonVariants({ variant: "outline" })}
          >
            Unduh Excel
          </a>
          <a
            href={`/app/w/${weddingId}/anggaran/laporan?format=pdf`}
            download
            className={buttonVariants({ variant: "default" })}
          >
            Unduh PDF
          </a>
        </div>
      </header>

      <PartiesAndContributionsSection
        weddingId={weddingId}
        parties={data.parties}
        partyBalances={data.partyBalances}
        contributions={data.contributions}
        editable={editable}
      />

      {editable && data.parties.length >= 2 && data.items.length > 0 ? (
        <SharesFormSection weddingId={weddingId} parties={data.parties} items={data.items} />
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Arus Kas Bulanan
          </h2>
          {data.cashflow.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada jadwal pembayaran.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {data.cashflow.map((row) => (
                <li
                  key={row.month}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3"
                >
                  <span className="font-mono font-semibold">{row.month}</span>
                  <span className="tabular-nums">
                    Terbayar: <strong>{formatRupiah(row.paidAmount)}</strong> · Terjadwal:{" "}
                    {formatRupiah(row.scheduledAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <SimulationsSection
          weddingId={weddingId}
          guestEstimate={data.guestEstimate}
          rsvpAttendingPax={data.rsvpAttendingPax}
          simulations={data.simulations}
          editable={editable}
        />
      </div>

      <SavingsSection weddingId={weddingId} savingsGoals={data.savingsGoals} editable={editable} />
    </div>
  );
}
