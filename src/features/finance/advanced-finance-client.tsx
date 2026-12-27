"use client";

import { useActionState, useState, useTransition } from "react";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { amountInput, formatRupiah } from "@/lib/money";
import {
  createContribution,
  createGuestSimulation,
  createParty,
  createSavingsDeposit,
  createSavingsGoal,
  deleteContribution,
  deleteGuestSimulation,
  deleteParty,
  deleteSavingsDeposit,
  deleteSavingsGoal,
  saveBudgetItemShares,
  updateContribution,
  updateGuestSimulation,
  updateParty,
  updateSavingsGoal,
  type FinanceActionState,
} from "./actions";
import {
  hasDoubleCountRisk,
  type FinanceBudgetItem,
  type FinanceParty,
  type PartyBalanceSummary,
} from "./calc";
import { formatPartyRole } from "./labels";
import type { ContributionDetail, GuestSimulationView, SavingsGoalView } from "./queries";

function ActionFeedback({ state }: { state: FinanceActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-xs font-semibold text-late">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="text-xs font-medium text-brand-text">
        {state.message}
      </p>
    );
  }
  return null;
}

function PartyRow({
  weddingId,
  party,
  editable,
}: {
  weddingId: string;
  party: PartyBalanceSummary;
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    updateParty.bind(null, weddingId, party.partyId),
    {},
  );
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">{party.name}</p>
          <p className="text-xs text-muted-foreground">{formatPartyRole(party.role)}</p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs tabular-nums">
          <span>
            Porsi: <strong>{formatRupiah(party.allocatedEstimate)}</strong>
          </span>
          <span>
            Bayar langsung: <strong>{formatRupiah(party.paidDirectly)}</strong>
          </span>
          <span>
            Kontribusi: <strong>{formatRupiah(party.contributed)}</strong>
          </span>
          <span className={party.netBalance >= 0 ? "text-ok" : "text-late"}>
            Selisih:{" "}
            <strong>
              {party.netBalance >= 0
                ? `+${formatRupiah(party.netBalance)}`
                : `-${formatRupiah(Math.abs(party.netBalance))}`}
            </strong>
          </span>
        </div>
      </div>
      {hasDoubleCountRisk(party) ? (
        <p className="text-xs text-muted-foreground">
          Pihak ini punya pembayaran langsung dan kontribusi. Kalau uang yang sama dicatat di
          keduanya, totalnya terhitung dua kali. Catat sebagai kontribusi bila uangnya diserahkan ke
          pasangan, atau sebagai pembayaran langsung bila pihak ini yang membayar vendor.
        </p>
      ) : null}
      {editable ? (
        <details className="pt-1">
          <summary className="cursor-pointer text-xs font-medium text-brand-text underline underline-offset-4">
            Ubah / hapus pihak
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            <form action={action} className="flex flex-wrap items-center gap-2">
              <Input
                name="name"
                required
                maxLength={100}
                defaultValue={party.name}
                aria-label={`Nama pihak ${party.name}`}
                className="min-w-44 flex-1"
              />
              <select
                name="role"
                defaultValue={party.role}
                aria-label={`Peran pihak ${party.name}`}
                className={`${fieldClass} h-11 sm:w-44`}
              >
                <option value="couple">Pasangan</option>
                <option value="bride_family">Keluarga Wanita</option>
                <option value="groom_family">Keluarga Pria</option>
                <option value="sponsor">Sponsor</option>
                <option value="other">Lainnya</option>
              </select>
              <Button type="submit" size="sm" disabled={pending}>
                Simpan
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => {
                  if (!window.confirm(`Hapus pihak "${party.name}"?`)) return;
                  setDelError(null);
                  startDelete(async () => {
                    const res = await deleteParty(weddingId, party.partyId);
                    if (res.error) setDelError(res.error);
                  });
                }}
              >
                Hapus
              </Button>
            </form>
            <ActionFeedback state={state} />
            {delError ? (
              <p role="alert" className="text-xs font-semibold text-late">
                {delError}
              </p>
            ) : null}
          </div>
        </details>
      ) : null}
    </li>
  );
}

function ContributionRow({
  weddingId,
  item,
  editable,
}: {
  weddingId: string;
  item: ContributionDetail;
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    updateContribution.bind(null, weddingId, item.id),
    {},
  );
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">
            {item.partyName} ·{" "}
            <span className="font-semibold tabular-nums">{formatRupiah(item.amount)}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {item.contributedAt.slice(0, 10)}
            {item.notes ? ` · ${item.notes}` : ""}
          </p>
        </div>
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={deleting}
            onClick={() => {
              if (!window.confirm("Hapus catatan kontribusi ini?")) return;
              setDelError(null);
              startDelete(async () => {
                const res = await deleteContribution(weddingId, item.id);
                if (res.error) setDelError(res.error);
              });
            }}
          >
            Hapus
          </Button>
        ) : null}
      </div>
      {editable ? (
        <details>
          <summary className="cursor-pointer text-xs text-brand-text underline underline-offset-4">
            Ubah kontribusi
          </summary>
          <form action={action} className="mt-2 flex flex-wrap gap-2">
            <Input
              name="amount"
              required
              inputMode="numeric"
              defaultValue={amountInput(item.amount)}
              className="w-36"
            />
            <Input
              name="notes"
              maxLength={500}
              defaultValue={item.notes}
              placeholder="Catatan (opsional)"
              className="min-w-44 flex-1"
            />
            <Button type="submit" size="sm" disabled={pending}>
              Simpan
            </Button>
          </form>
          <ActionFeedback state={state} />
        </details>
      ) : null}
      {delError ? (
        <p role="alert" className="text-xs font-semibold text-late">
          {delError}
        </p>
      ) : null}
    </li>
  );
}

export function PartiesAndContributionsSection({
  weddingId,
  parties,
  partyBalances,
  contributions,
  editable,
}: {
  weddingId: string;
  parties: FinanceParty[];
  partyBalances: PartyBalanceSummary[];
  contributions: ContributionDetail[];
  editable: boolean;
}) {
  const [partyState, partyAction, addingParty] = useActionState<FinanceActionState, FormData>(
    createParty.bind(null, weddingId),
    {},
  );
  const [contribState, contribAction, addingContrib] = useActionState<FinanceActionState, FormData>(
    createContribution.bind(null, weddingId),
    {},
  );

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        Pihak Patungan &amp; Saldo
      </h2>
      {partyBalances.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {partyBalances.map((p) => (
            <PartyRow key={p.partyId} weddingId={weddingId} party={p} editable={editable} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tambahkan pihak (mis. Keluarga Mempelai Wanita, Keluarga Mempelai Pria, Pasangan) untuk
          membagi porsi anggaran.
        </p>
      )}

      {editable ? (
        <div className="grid gap-4 border-t border-line-2 pt-4 md:grid-cols-2">
          <form action={partyAction} className="flex flex-col gap-3">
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
            <ActionFeedback state={partyState} />
            <Button type="submit" size="sm" disabled={addingParty} className="self-start">
              Tambah pihak
            </Button>
          </form>

          {parties.length > 0 ? (
            <form action={contribAction} className="flex flex-col gap-3">
              <p className="text-sm font-semibold">Catat kontribusi dana</p>
              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="contrib-party">Pihak</Label>
                  <select id="contrib-party" name="partyId" className={`${fieldClass} h-12 w-full`}>
                    {parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5 sm:w-40">
                  <Label htmlFor="contrib-amount">Nominal (Rp)</Label>
                  <Input id="contrib-amount" name="amount" required inputMode="numeric" />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="contrib-notes">Catatan transfer (opsional)</Label>
                <Input id="contrib-notes" name="notes" maxLength={500} />
              </div>
              <ActionFeedback state={contribState} />
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={addingContrib}
                className="self-start"
              >
                Simpan kontribusi
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {contributions.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line-2 pt-4">
          <h3 className="text-sm font-semibold">Riwayat Kontribusi</h3>
          <ul className="flex flex-col gap-2">
            {contributions.map((c) => (
              <ContributionRow key={c.id} weddingId={weddingId} item={c} editable={editable} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function SharesFormSection({
  weddingId,
  parties,
  items,
}: {
  weddingId: string;
  parties: FinanceParty[];
  items: FinanceBudgetItem[];
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    saveBudgetItemShares.bind(null, weddingId),
    {},
  );
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <div>
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Pembagian Porsi Item (Total = 100%)
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Total persentase seluruh pihak pada satu item wajib tepat 100% (10.000 basis poin).
        </p>
      </div>
      <form action={action} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="share-item">Pilih item anggaran</Label>
          <select id="share-item" name="budgetItemId" className={`${fieldClass} h-12`}>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.categoryName} — {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {parties.map((p, idx) => (
            <div key={p.id} className="flex flex-col gap-1">
              <Label htmlFor={`pct-${p.id}`}>{p.name} (%)</Label>
              <Input
                id={`pct-${p.id}`}
                name={`pct:${p.id}`}
                type="number"
                min={0}
                max={100}
                step="0.5"
                defaultValue={idx === 0 ? 50 : idx === 1 ? 50 : 0}
              />
            </div>
          ))}
        </div>
        <ActionFeedback state={state} />
        <Button type="submit" size="sm" disabled={pending} className="self-start">
          Simpan pembagian 100%
        </Button>
      </form>
    </section>
  );
}

function SimulationRow({
  weddingId,
  sim,
  editable,
}: {
  weddingId: string;
  sim: GuestSimulationView;
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    updateGuestSimulation.bind(null, weddingId, sim.id),
    {},
  );
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>{sim.label}</strong> ({sim.simulatedPax} pax)
        </span>
        <span className="font-semibold text-brand-text tabular-nums">
          {formatRupiah(sim.projectedTotal)}
        </span>
      </div>
      {editable ? (
        <details>
          <summary className="cursor-pointer text-xs text-brand-text underline underline-offset-4">
            Ubah / hapus
          </summary>
          <form action={action} className="mt-2 flex flex-wrap gap-2">
            <Input
              name="label"
              required
              maxLength={100}
              defaultValue={sim.label}
              className="flex-1"
            />
            <Input
              name="simulatedPax"
              required
              type="number"
              min={0}
              max={100000}
              defaultValue={sim.simulatedPax}
              className="w-24"
            />
            <Button type="submit" size="sm" disabled={pending}>
              Simpan
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={() => {
                if (!window.confirm(`Hapus skenario "${sim.label}"?`)) return;
                setDelError(null);
                startDelete(async () => {
                  const res = await deleteGuestSimulation(weddingId, sim.id);
                  if (res.error) setDelError(res.error);
                });
              }}
            >
              Hapus
            </Button>
          </form>
          <ActionFeedback state={state} />
          {delError ? (
            <p role="alert" className="text-xs font-semibold text-late">
              {delError}
            </p>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}

export function SimulationsSection({
  weddingId,
  guestEstimate,
  rsvpAttendingPax,
  simulations,
  editable,
}: {
  weddingId: string;
  guestEstimate: number;
  rsvpAttendingPax: number;
  simulations: GuestSimulationView[];
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    createGuestSimulation.bind(null, weddingId),
    {},
  );
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        Simulasi Jumlah Tamu
      </h2>
      <p className="text-xs text-muted-foreground">
        Estimasi saat ini: {guestEstimate} pax · RSVP hadir: {rsvpAttendingPax} pax.
      </p>
      <ul className="flex flex-col gap-2 text-sm">
        {simulations.map((s) => (
          <SimulationRow key={s.id} weddingId={weddingId} sim={s} editable={editable} />
        ))}
      </ul>
      {editable ? (
        <form action={action} className="flex flex-col gap-2 pt-2">
          <div className="flex gap-2">
            <Input name="label" required maxLength={100} placeholder="Mis. Intimate" />
            <Input
              name="simulatedPax"
              required
              type="number"
              min={0}
              max={100000}
              placeholder="Pax"
              className="w-28"
            />
            <Button type="submit" size="sm" disabled={pending}>
              Simulasi
            </Button>
          </div>
          <ActionFeedback state={state} />
        </form>
      ) : null}
    </section>
  );
}

function SavingsGoalCard({
  weddingId,
  goal,
  editable,
}: {
  weddingId: string;
  goal: SavingsGoalView;
  editable: boolean;
}) {
  const [depState, depAction, depositing] = useActionState<FinanceActionState, FormData>(
    createSavingsDeposit.bind(null, weddingId),
    {},
  );
  const [editState, editAction, saving] = useActionState<FinanceActionState, FormData>(
    updateSavingsGoal.bind(null, weddingId, goal.id),
    {},
  );
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const pct = Math.min(100, Math.round((goal.depositedTotal / goal.targetAmount) * 100));

  return (
    <li className="flex flex-col gap-2.5 rounded-2xl border border-border bg-background p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">{goal.title}</p>
        <span className="text-xs font-semibold text-brand-text tabular-nums">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-nav" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {formatRupiah(goal.depositedTotal)} / {formatRupiah(goal.targetAmount)}
        {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
      </p>

      {editable ? (
        <form action={depAction} className="flex flex-col gap-2 pt-1">
          <input type="hidden" name="goalId" value={goal.id} />
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor={`deposit-${goal.id}`}>Setor (Rp)</Label>
              <Input id={`deposit-${goal.id}`} name="amount" required inputMode="numeric" />
            </div>
            <Button type="submit" size="sm" variant="outline" disabled={depositing}>
              Catat Setoran
            </Button>
          </div>
          <ActionFeedback state={depState} />
        </form>
      ) : null}

      {goal.deposits.length > 0 ? (
        <ul className="flex flex-col gap-1 border-t border-border/60 pt-2 text-xs">
          {goal.deposits.slice(0, 5).map((dep) => (
            <li key={dep.id} className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground tabular-nums">
                {dep.depositedAt.slice(0, 10)} · {formatRupiah(dep.amount)}
              </span>
              {editable ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm("Hapus setoran ini?")) return;
                    setActionErr(null);
                    startTransition(async () => {
                      const res = await deleteSavingsDeposit(weddingId, dep.id);
                      if (res.error) setActionErr(res.error);
                    });
                  }}
                  className="text-late underline underline-offset-2 disabled:opacity-50"
                >
                  Hapus
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {editable ? (
        <details className="pt-1">
          <summary className="cursor-pointer text-xs text-brand-text underline underline-offset-4">
            Ubah / hapus target
          </summary>
          <form action={editAction} className="mt-2 flex flex-wrap gap-2">
            <Input
              name="title"
              required
              maxLength={120}
              defaultValue={goal.title}
              className="min-w-40 flex-1"
            />
            <Input
              name="targetAmount"
              required
              inputMode="numeric"
              defaultValue={amountInput(goal.targetAmount)}
              className="w-36"
            />
            <Input
              name="targetDate"
              type="date"
              defaultValue={goal.targetDate ?? ""}
              className="w-40"
            />
            <Button type="submit" size="sm" disabled={saving}>
              Simpan
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Hapus target "${goal.title}" beserta setorannya?`)) return;
                setActionErr(null);
                startTransition(async () => {
                  const res = await deleteSavingsGoal(weddingId, goal.id);
                  if (res.error) setActionErr(res.error);
                });
              }}
            >
              Hapus
            </Button>
          </form>
          <ActionFeedback state={editState} />
        </details>
      ) : null}

      {actionErr ? (
        <p role="alert" className="text-xs font-semibold text-late">
          {actionErr}
        </p>
      ) : null}
    </li>
  );
}

export function SavingsSection({
  weddingId,
  savingsGoals,
  editable,
}: {
  weddingId: string;
  savingsGoals: SavingsGoalView[];
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    createSavingsGoal.bind(null, weddingId),
    {},
  );
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        Target Tabungan
      </h2>
      {savingsGoals.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {savingsGoals.map((goal) => (
            <SavingsGoalCard key={goal.id} weddingId={weddingId} goal={goal} editable={editable} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada target tabungan.</p>
      )}

      {editable ? (
        <form action={action} className="flex flex-col gap-2 border-t border-line-2 pt-4">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <Label htmlFor="goal-title">Nama target tabungan</Label>
              <Input id="goal-title" name="title" required maxLength={120} />
            </div>
            <div className="flex w-40 flex-col gap-1.5">
              <Label htmlFor="goal-amount">Target (Rp)</Label>
              <Input id="goal-amount" name="targetAmount" required inputMode="numeric" />
            </div>
            <div className="flex w-40 flex-col gap-1.5">
              <Label htmlFor="goal-date">Tanggal target</Label>
              <Input id="goal-date" name="targetDate" type="date" />
            </div>
            <Button type="submit" size="sm" disabled={pending}>
              Tambah target
            </Button>
          </div>
          <ActionFeedback state={state} />
        </form>
      ) : null}
    </section>
  );
}
