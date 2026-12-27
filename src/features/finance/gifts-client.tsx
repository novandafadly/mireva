"use client";

import { AmountInput } from "@/components/amount-input";
import { useActionState, useMemo, useState, useTransition } from "react";
import { Download } from "lucide-react";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { amountInput, formatRupiah } from "@/lib/money";
import { createGift, deleteGift, updateGift, type FinanceActionState } from "./actions";
import { buildGiftsCsv, formatGiftKind, formatGiftSource } from "./labels";
import type { GiftDetailView } from "./queries";

function GiftRow({
  weddingId,
  gift,
  guests,
  editable,
}: {
  weddingId: string;
  gift: GiftDetailView;
  guests: { id: string; name: string }[];
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    updateGift.bind(null, weddingId, gift.id),
    {},
  );
  const [delError, setDelError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{gift.label || "Amplop / Kado"}</p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
              {formatGiftKind(gift.kind)}
            </span>
            <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-muted-foreground">
              {formatGiftSource(gift.source)}
            </span>
            {gift.guestName ? (
              <span className="text-xs text-muted-foreground">Tamu: {gift.guestName}</span>
            ) : null}
          </div>
          {gift.description ? (
            <p className="text-xs text-muted-foreground">{gift.description}</p>
          ) : null}
        </div>
        <span className="font-semibold tabular-nums">
          {gift.amount !== null ? formatRupiah(gift.amount) : "Kado fisik"}
        </span>
      </div>

      {editable ? (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-brand-text underline underline-offset-4">
            Ubah / hapus
          </summary>
          <form action={action} className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <select name="kind" defaultValue={gift.kind} className={`${fieldClass} h-11`}>
              <option value="envelope_cash">Amplop Tunai</option>
              <option value="envelope_digital">Amplop Digital</option>
              <option value="gift_item">Kado Barang</option>
            </select>
            <Input name="label" required maxLength={120} defaultValue={gift.label} />
            <AmountInput
              name="amount"

              placeholder="Nominal (Rp)"
              defaultValue={gift.amount !== null ? amountInput(gift.amount) : ""}
            />
            {guests.length > 0 ? (
              <select
                name="guestId"
                defaultValue={gift.guestId ?? ""}
                className={`${fieldClass} h-11`}
              >
                <option value="">Tanpa tautan tamu</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            ) : (
              <input type="hidden" name="guestId" value={gift.guestId ?? ""} />
            )}
            <Input
              name="description"
              maxLength={500}
              defaultValue={gift.description}
              placeholder="Catatan (opsional)"
              className="sm:col-span-2"
            />
            <div className="flex items-center gap-2 sm:col-span-2">
              <Button type="submit" size="sm" disabled={pending}>
                Simpan
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => {
                  if (!window.confirm(`Hapus catatan "${gift.label || "Amplop / Kado"}"?`)) return;
                  setDelError(null);
                  startDelete(async () => {
                    const res = await deleteGift(weddingId, gift.id);
                    if (res.error) setDelError(res.error);
                  });
                }}
              >
                Hapus
              </Button>
            </div>
          </form>
          {state.error ? (
            <p role="alert" className="mt-1 text-xs font-semibold text-late">
              {state.error}
            </p>
          ) : null}
          {state.message ? (
            <p role="status" className="mt-1 text-xs font-medium text-brand-text">
              {state.message}
            </p>
          ) : null}
          {delError ? (
            <p role="alert" className="mt-1 text-xs font-semibold text-late">
              {delError}
            </p>
          ) : null}
        </details>
      ) : null}
    </li>
  );
}

export function GiftsManager({
  weddingId,
  gifts,
  guests,
  editable,
}: {
  weddingId: string;
  gifts: GiftDetailView[];
  guests: { id: string; name: string }[];
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionState, FormData>(
    createGift.bind(null, weddingId),
    {},
  );
  const [kindFilter, setKindFilter] = useState("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gifts.filter((g) => {
      if (kindFilter !== "all" && g.kind !== kindFilter) return false;
      if (!q) return true;
      return `${g.label} ${g.guestName ?? ""} ${g.description}`.toLowerCase().includes(q);
    });
  }, [gifts, kindFilter, query]);

  function handleExportCsv() {
    const csv = buildGiftsCsv(visible);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "amplop-dan-kado.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-6">
      {editable ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Catat Amplop / Kado Manual
          </h2>
          <form action={action} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select name="kind" defaultValue="envelope_cash" className={`${fieldClass} h-12`}>
              <option value="envelope_cash">Amplop Tunai</option>
              <option value="envelope_digital">Amplop Digital</option>
              <option value="gift_item">Kado Barang</option>
            </select>
            <Input name="label" required maxLength={120} placeholder="Nama pengirim / label kado" />
            <AmountInput
              name="amount"

              placeholder="Nominal Rp (opsional utk barang)"
            />
            {guests.length > 0 ? (
              <select name="guestId" defaultValue="" className={`${fieldClass} h-12`}>
                <option value="">Tautkan ke tamu (opsional)</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gift-label">Nama pengirim / label kado</Label>
              <Input id="gift-label" name="label" required maxLength={120} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gift-amount">Nominal (Rp)</Label>
              <Input
                id="gift-amount"
                name="amount"
                inputMode="numeric"
                aria-describedby="gift-amount-hint"
              />
              <p id="gift-amount-hint" className="text-xs text-muted-foreground">
                Boleh kosong untuk kado barang.
              </p>
            </div>
            {guests.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="gift-guest">Tautkan ke tamu</Label>
                <select
                  id="gift-guest"
                  name="guestId"
                  defaultValue=""
                  className={`${fieldClass} h-12`}
                >
                  <option value="">Tidak ditautkan (opsional)</option>
                  {guests.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <input type="hidden" name="guestId" value="" />
            )}
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="gift-description">Catatan</Label>
              <Input
                id="gift-description"
                name="description"
                maxLength={500}
                placeholder="Mis. transfer bank atau jenis barang"
              />
            </div>
            <Button type="submit" disabled={pending}>
              Simpan catatan
            </Button>
          </form>
          {state.error ? (
            <p role="alert" className="text-xs font-semibold text-late">
              {state.error}
            </p>
          ) : null}
          {state.message ? (
            <p role="status" className="text-xs font-medium text-brand-text">
              {state.message}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Daftar Amplop &amp; Kado Tercatat
          </h2>
          {visible.length > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
              <Download aria-hidden="true" className="size-4" strokeWidth={1.6} />
              Ekspor CSV
            </Button>
          ) : null}
        </div>

        {gifts.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            <Input
              type="search"
              value={query}
              placeholder="Cari pengirim, tamu, atau catatan"
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-48 flex-1"
            />
            <select
              aria-label="Filter jenis amplop atau kado"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className={`${fieldClass} h-12 sm:w-48`}
            >
              <option value="all">Semua jenis</option>
              <option value="envelope_cash">Amplop Tunai</option>
              <option value="envelope_digital">Amplop Digital</option>
              <option value="gift_item">Kado Barang</option>
            </select>
          </div>
        ) : null}

        {gifts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada catatan amplop atau kado dari check-in Hari H, input manual, maupun Wishlist
            Kado.
          </p>
        ) : visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">Tidak ada catatan yang cocok.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {visible.map((g) => (
              <GiftRow
                key={g.id}
                weddingId={weddingId}
                gift={g}
                guests={guests}
                editable={editable}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
