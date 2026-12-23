import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { fieldClass } from "@/components/form-styles";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import {
  createContribution,
  createGuestSimulation,
  createParty,
  createSavingsDeposit,
  createSavingsGoal,
  saveBudgetItemShares,
} from "@/features/finance/actions";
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
        <Link
          href={`/app/w/${weddingId}/anggaran`}
          className={buttonVariants({ variant: "outline", className: "self-start" })}
        >
          Kembali ke Anggaran
        </Link>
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

      {/* 1. Pihak & Kontribusi */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Pihak Patungan &amp; Saldo
        </h2>
        {data.partyBalances.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-nav text-nav-text">
                <tr className="text-xs font-semibold">
                  <th className="px-4 py-3">Pihak</th>
                  <th className="px-4 py-3">Porsi Estimasi</th>
                  <th className="px-4 py-3">Bayar Langsung</th>
                  <th className="px-4 py-3">Kontribusi</th>
                  <th className="px-4 py-3">Selisih Bersih</th>
                </tr>
              </thead>
              <tbody>
                {data.partyBalances.map((p) => (
                  <tr key={p.partyId} className="border-b border-line-2 last:border-0">
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {formatRupiah(p.allocatedEstimate)}
                    </td>
                    <td className="px-4 py-3 tabular-nums">{formatRupiah(p.paidDirectly)}</td>
                    <td className="px-4 py-3 tabular-nums">{formatRupiah(p.contributed)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {p.netBalance >= 0
                        ? `+${formatRupiah(p.netBalance)}`
                        : `-${formatRupiah(Math.abs(p.netBalance))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Tambahkan pihak (mis. Keluarga Mempelai Wanita, Keluarga Mempelai Pria, Pasangan) untuk
            membagi porsi anggaran.
          </p>
        )}

        {editable ? (
          <div className="grid gap-4 border-t border-line-2 pt-4 md:grid-cols-2">
            <form action={createParty.bind(null, weddingId)} className="flex flex-col gap-3">
              <p className="text-sm font-semibold">Tambah pihak</p>
              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <Input name="name" required maxLength={100} placeholder="Nama pihak" />
                <select name="role" className={`${fieldClass} h-12 sm:w-44`}>
                  <option value="couple">Pasangan</option>
                  <option value="bride_family">Keluarga Wanita</option>
                  <option value="groom_family">Keluarga Pria</option>
                  <option value="sponsor">Sponsor</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
              <Button type="submit" size="sm" className="self-start">
                Tambah pihak
              </Button>
            </form>

            {data.parties.length > 0 ? (
              <form
                action={createContribution.bind(null, weddingId)}
                className="flex flex-col gap-3"
              >
                <p className="text-sm font-semibold">Catat kontribusi dana</p>
                <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <select name="partyId" className={`${fieldClass} h-12 flex-1`}>
                    {data.parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    name="amount"
                    required
                    inputMode="numeric"
                    placeholder="Nominal (Rp)"
                    className="sm:w-40"
                  />
                </div>
                <Button type="submit" size="sm" variant="outline" className="self-start">
                  Simpan kontribusi
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* 2. Pembagian Porsi Item (10.000 basis poin = 100%) */}
      {editable && data.parties.length >= 2 && data.items.length > 0 ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
          <div>
            <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
              Pembagian Porsi Item (Total = 100%)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Total persentase seluruh pihak pada satu item wajib tepat 100% (10.000 basis poin).
            </p>
          </div>
          <form action={saveBudgetItemShares.bind(null, weddingId)} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="share-item">Pilih item anggaran</Label>
              <select id="share-item" name="budgetItemId" className={`${fieldClass} h-12`}>
                {data.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.categoryName} — {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.parties.map((p, idx) => (
                <div key={p.id} className="flex flex-col gap-1">
                  <Label htmlFor={`pct-${p.id}`}>{p.name} (%)</Label>
                  <Input
                    id={`pct-${p.id}`}
                    name={`pct:${p.id}`}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    defaultValue={idx === 0 ? 50 : idx === 1 ? 50 : 0}
                  />
                </div>
              ))}
            </div>
            <Button type="submit" size="sm" className="self-start">
              Simpan pembagian 100%
            </Button>
          </form>
        </section>
      ) : null}

      {/* 3. Arus Kas Bulanan & Simulasi Tamu */}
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

        <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Simulasi Jumlah Tamu
          </h2>
          <p className="text-xs text-muted-foreground">
            Estimasi saat ini: {data.guestEstimate} pax · RSVP hadir: {data.rsvpAttendingPax} pax.
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {data.simulations.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3"
              >
                <span>
                  <strong>{s.label}</strong> ({s.simulatedPax} pax)
                </span>
                <span className="font-semibold text-brand-text tabular-nums">
                  {formatRupiah(s.projectedTotal)}
                </span>
              </li>
            ))}
          </ul>
          {editable ? (
            <form action={createGuestSimulation.bind(null, weddingId)} className="flex gap-2 pt-2">
              <Input name="label" required placeholder="Mis. Intimate" />
              <Input
                name="simulatedPax"
                required
                type="number"
                min={0}
                max={100000}
                placeholder="Pax"
                className="w-28"
              />
              <Button type="submit" size="sm">
                Simulasi
              </Button>
            </form>
          ) : null}
        </section>
      </div>

      {/* 4. Target Tabungan */}
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Target Tabungan
        </h2>
        {data.savingsGoals.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.savingsGoals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((goal.depositedTotal / goal.targetAmount) * 100),
              );
              return (
                <li
                  key={goal.id}
                  className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-4"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">{goal.title}</p>
                    <span className="text-xs font-semibold text-brand-text tabular-nums">
                      {pct}%
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatRupiah(goal.depositedTotal)} / {formatRupiah(goal.targetAmount)}
                    {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
                  </p>
                  {editable ? (
                    <form
                      action={createSavingsDeposit.bind(null, weddingId)}
                      className="flex gap-2 pt-1"
                    >
                      <input type="hidden" name="goalId" value={goal.id} />
                      <Input name="amount" required inputMode="numeric" placeholder="Setor (Rp)" />
                      <Button type="submit" size="sm" variant="outline">
                        Catat Setoran
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada target tabungan.</p>
        )}

        {editable ? (
          <form
            action={createSavingsGoal.bind(null, weddingId)}
            className="flex flex-wrap gap-2 border-t border-line-2 pt-4"
          >
            <Input
              name="title"
              required
              placeholder="Nama target tabungan"
              className="min-w-48 flex-1"
            />
            <Input
              name="targetAmount"
              required
              inputMode="numeric"
              placeholder="Target (Rp)"
              className="w-40"
            />
            <Input name="targetDate" type="date" className="w-40" />
            <Button type="submit" size="sm">
              Tambah target
            </Button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
