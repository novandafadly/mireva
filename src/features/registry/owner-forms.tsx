"use client";

import { useActionState, useState } from "react";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah } from "@/lib/money";
import {
  cancelRegistryClaim,
  confirmRegistryClaim,
  createRegistryItem,
  deleteRegistryItem,
  type RegistryActionState,
} from "./actions";
import type { OwnerRegistryItem } from "./queries";

const MODE_LABELS = {
  whole: "Barang utuh (1 klaim)",
  group: "Patungan kado",
  fund: "Dana bersama",
} as const;

export function RegistryAddForm({ weddingId, disabled }: { weddingId: string; disabled: boolean }) {
  const [mode, setMode] = useState<"whole" | "group" | "fund">("whole");
  const [state, action, pending] = useActionState<RegistryActionState, FormData>(
    createRegistryItem.bind(null, weddingId),
    {},
  );

  return (
    <form
      action={action}
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card"
    >
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        Tambah item wishlist
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="reg-title">Nama kado / dana</Label>
          <Input
            id="reg-title"
            name="title"
            required
            maxLength={120}
            placeholder="Mis. Mesin Kopi Espresso atau Dana Bulan Madu"
            disabled={disabled || pending}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-mode">Mode klaim</Label>
          <select
            id="reg-mode"
            name="mode"
            className={`${fieldClass} h-12`}
            value={mode}
            onChange={(e) => setMode(e.target.value as "whole" | "group" | "fund")}
            disabled={disabled || pending}
          >
            <option value="whole">{MODE_LABELS.whole}</option>
            <option value="group">{MODE_LABELS.group}</option>
            <option value="fund">{MODE_LABELS.fund}</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-target">
            {mode === "whole" ? "Perkiraan harga (opsional, Rp)" : "Target nominal (wajib, Rp)"}
          </Label>
          <Input
            id="reg-target"
            name="targetAmount"
            inputMode="numeric"
            required={mode !== "whole"}
            placeholder="2500000"
            disabled={disabled || pending}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="reg-url">Tautan referensi produk (opsional)</Label>
          <Input
            id="reg-url"
            name="externalUrl"
            type="url"
            maxLength={500}
            placeholder="https://..."
            disabled={disabled || pending}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="reg-desc">Catatan singkat (opsional)</Label>
          <Input
            id="reg-desc"
            name="description"
            maxLength={500}
            placeholder="Warna, alamat pengiriman, atau informasi rekening/QRIS di undangan"
            disabled={disabled || pending}
          />
        </div>
      </div>

      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {state.error}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm text-brand-text">
          Item wishlist ditambahkan.
        </p>
      ) : null}

      <Button type="submit" disabled={disabled || pending} className="sm:self-start">
        Tambah item
      </Button>
    </form>
  );
}

export function RegistryOwnerList({
  weddingId,
  items,
  canEdit,
}: {
  weddingId: string;
  items: OwnerRegistryItem[];
  canEdit: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
        Belum ada item wishlist kado. Tambahkan item pertama di formulir di atas.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-2xl leading-tight font-normal tracking-[-0.015em]">
                  {item.title}
                </h3>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
                  {MODE_LABELS[item.mode]}
                </span>
              </div>
              {item.description ? (
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
              ) : null}
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {item.targetAmount !== null ? `Target: ${formatRupiah(item.targetAmount)} · ` : ""}
                Terklaim aktif: {item.activeClaimCount} klaim
                {item.claimedAmount > 0 ? ` (${formatRupiah(item.claimedAmount)})` : ""}
              </p>
            </div>
            {canEdit ? (
              <form action={deleteRegistryItem.bind(null, weddingId, item.id)}>
                <Button type="submit" variant="outline" size="sm">
                  Hapus
                </Button>
              </form>
            ) : null}
          </div>

          {item.claims.length > 0 ? (
            <div className="border-t border-line-2 pt-3">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Riwayat klaim tamu</p>
              <ul className="flex flex-col gap-2">
                {item.claims.map((claim) => (
                  <li
                    key={claim.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium tabular-nums">
                        {claim.claimerName}
                        {claim.isAnonymous ? " (tampil anonim di publik)" : ""}
                        {claim.amount ? ` — ${formatRupiah(claim.amount)}` : ""}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            claim.status === "confirmed"
                              ? "bg-ok-wash text-ok"
                              : claim.status === "pending"
                                ? "bg-soon-wash text-soon"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {claim.status}
                        </span>
                        {claim.note ? <span>· &ldquo;{claim.note}&rdquo;</span> : null}
                      </p>
                    </div>
                    {canEdit && claim.status === "pending" ? (
                      <div className="flex flex-wrap gap-2">
                        <form action={confirmRegistryClaim.bind(null, weddingId, claim.id)}>
                          <Button type="submit" size="sm">
                            Konfirmasi &rarr; Catat Kado
                          </Button>
                        </form>
                        <form action={cancelRegistryClaim.bind(null, weddingId, claim.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            Batalkan
                          </Button>
                        </form>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
