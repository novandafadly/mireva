"use client";

import { useState } from "react";
import { formatRupiah } from "@/lib/money";
import { CheckoutButton } from "./checkout-form";
import type { AddonOption } from "./queries";

function describeAddon(limitKey: string, increment: number): string {
  switch (limitKey) {
    case "album.max_storage_mb":
      return `Menambah +${increment >= 1024 ? `${Math.round(increment / 1024)} GB` : `${increment} MB`} penyimpanan album bersama.`;
    case "album.max_photos":
      return `Menambah +${increment} kuota foto di album bersama.`;
    case "ai.monthly_tokens":
      return `Menambah +${increment.toLocaleString("id-ID")} token AI per bulan (reset kalender WIB).`;
    case "guests.max":
      return `Menambah +${increment} kuota tamu undangan.`;
    case "sessions.max":
      return `Menambah +${increment} sesi acara.`;
    default:
      return `Menambah +${increment} kuota fitur.`;
  }
}

export function AddonCheckoutRow({
  weddingId,
  addon,
  buyLabelTemplate,
}: {
  weddingId: string;
  addon: AddonOption;
  buyLabelTemplate: string;
}) {
  const [quantity, setQuantity] = useState(1);
  const subtotal = addon.priceIdr * quantity;
  const label = buyLabelTemplate.replace("{price}", formatRupiah(subtotal));

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <span className="font-semibold text-foreground">{addon.name}</span>
        <p className="text-xs text-muted-foreground">
          {describeAddon(addon.limitKey, addon.increment)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Jumlah
          <select
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
            aria-label={`Jumlah ${addon.name}`}
            className="h-9 rounded-full border border-input bg-card px-3 text-sm font-medium text-foreground tabular-nums"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((qty) => (
              <option key={qty} value={qty}>
                {qty}×
              </option>
            ))}
          </select>
        </label>
        <CheckoutButton
          weddingId={weddingId}
          kind="addon"
          itemKey={addon.key}
          quantity={quantity}
          label={label}
        />
      </div>
    </li>
  );
}
