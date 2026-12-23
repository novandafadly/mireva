"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { startCheckout, type CheckoutState } from "./actions";

/** Satu tombol beli: jenis dan kunci tetap, harga tidak pernah dikirim dari klien. */
export function CheckoutButton({
  weddingId,
  kind,
  itemKey,
  label,
  quantity = 1,
  variant = "default",
}: {
  weddingId: string;
  kind: "plan" | "addon";
  itemKey: string;
  label: string;
  quantity?: number;
  variant?: "default" | "lime";
}) {
  const t = useTranslations("billing.errors");
  const [state, action, pending] = useActionState<CheckoutState, FormData>(
    startCheckout.bind(null, weddingId),
    {},
  );

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="key" value={itemKey} />
      <input type="hidden" name="quantity" value={quantity} />
      <Button type="submit" variant={variant} disabled={pending} className="sm:self-start">
        {label}
      </Button>
      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-late">
          {t(state.error)}
        </p>
      ) : null}
    </form>
  );
}
