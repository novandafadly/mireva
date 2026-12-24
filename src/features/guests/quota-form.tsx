"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateGuestQuotas, type SettingsActionState } from "@/features/weddings/settings-actions";

/** Form khusus owner untuk mengatur kuota tamu pihak pria dan wanita. */
export function GuestQuotaForm({
  weddingId,
  groomQuota,
  brideQuota,
}: {
  weddingId: string;
  groomQuota: number | null;
  brideQuota: number | null;
}) {
  const [state, action, pending] = useActionState<SettingsActionState, FormData>(
    updateGuestQuotas.bind(null, weddingId),
    {},
  );

  return (
    <details className="rounded-3xl border border-border bg-card shadow-card">
      <summary className="flex min-h-12 cursor-pointer items-center px-5 text-sm font-semibold text-foreground hover:opacity-80 md:px-6">
        Atur kuota tamu pria &amp; wanita
      </summary>
      <form
        action={action}
        className="flex flex-wrap items-end gap-3 border-t border-line-2 p-5 md:px-6"
      >
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Label htmlFor="quota-groom">Kuota pihak pria (pax)</Label>
          <Input
            id="quota-groom"
            name="guestQuotaGroom"
            type="number"
            min={0}
            max={100000}
            placeholder="Kosong = tanpa batas"
            defaultValue={groomQuota ?? ""}
          />
        </div>
        <div className="flex min-w-40 flex-1 flex-col gap-1.5">
          <Label htmlFor="quota-bride">Kuota pihak wanita (pax)</Label>
          <Input
            id="quota-bride"
            name="guestQuotaBride"
            type="number"
            min={0}
            max={100000}
            placeholder="Kosong = tanpa batas"
            defaultValue={brideQuota ?? ""}
          />
        </div>
        <Button type="submit" disabled={pending}>
          Simpan kuota
        </Button>
        {state.error ? (
          <p role="alert" className="w-full text-xs font-semibold text-late">
            {state.error === "forbidden"
              ? "Hanya pemilik wedding yang dapat mengubah kuota tamu."
              : "Periksa kembali angka kuota kamu."}
          </p>
        ) : null}
        {state.saved ? (
          <p role="status" className="w-full text-xs font-medium text-brand-text">
            Kuota tamu tersimpan.
          </p>
        ) : null}
      </form>
    </details>
  );
}
