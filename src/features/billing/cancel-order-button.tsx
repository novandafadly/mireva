"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cancelPendingOrder } from "./actions";

export function CancelOrderButton({ weddingId, orderId }: { weddingId: string; orderId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startCancel] = useTransition();

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        className="text-late hover:text-late"
        onClick={() => {
          if (!window.confirm("Batalkan tagihan menunggu pembayaran ini?")) return;
          setError(null);
          startCancel(async () => {
            const res = await cancelPendingOrder(weddingId, orderId);
            if (res.error) {
              setError(
                res.error === "notPending"
                  ? "Tagihan sudah tidak berstatus menunggu."
                  : res.error === "forbidden"
                    ? "Hanya pemilik yang dapat membatalkan tagihan."
                    : "Gagal membatalkan tagihan. Coba lagi.",
              );
            } else {
              router.refresh();
            }
          });
        }}
      >
        {pending ? "Membatalkan…" : "Batalkan"}
      </Button>
      {error ? (
        <p role="alert" className="text-[11px] font-medium text-late">
          {error}
        </p>
      ) : null}
    </div>
  );
}
