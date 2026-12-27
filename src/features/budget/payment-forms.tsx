"use client";

import { FormError } from "@/components/form-error";
import { invalidFieldProps } from "@/lib/form-a11y";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { amountInput } from "@/lib/money";
import {
  addPayment,
  deletePayment,
  markPaymentPaid,
  setPaymentStatus,
  updatePayment,
  type BudgetActionState,
} from "./actions";
import type { Payment } from "./queries";
import { PAYMENT_KINDS } from "./schema";

export type ItemOption = { id: string; name: string };

function PaymentError({ states }: { states: BudgetActionState[] }) {
  const t = useTranslations("payments.errors");
  const error = states.find((state) => state.error)?.error;
  if (!error) return null;
  return (
    <FormError className="font-semibold text-soon">
      {t(error === "invalidInput" || error === "forbidden" ? error : "generic")}
    </FormError>
  );
}

function PaymentFields({
  idPrefix,
  items,
  parties = [],
  payment,
}: {
  idPrefix: string;
  items: ItemOption[];
  parties?: { id: string; name: string }[];
  payment?: Payment;
}) {
  const t = useTranslations("payments");
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={id("item")}>{t("fields.item")}</Label>
        <select
          id={id("item")}
          name="budgetItemId"
          className={`${fieldClass} h-12`}
          defaultValue={payment?.budgetItemId ?? items[0]?.id}
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("label")}>{t("fields.label")}</Label>
        <Input
          id={id("label")}
          name="label"
          required
          maxLength={120}
          defaultValue={payment?.label}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("kind")}>{t("fields.kind")}</Label>
        <select
          id={id("kind")}
          name="kind"
          className={`${fieldClass} h-12`}
          defaultValue={payment?.kind ?? "dp"}
        >
          {PAYMENT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`kinds.${kind}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("amount")}>{t("fields.amount")}</Label>
        <Input
          id={id("amount")}
          name="amount"
          required
          inputMode="numeric"
          defaultValue={payment ? amountInput(payment.amount) : ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("due")}>{t("fields.dueDate")}</Label>
        <Input id={id("due")} name="dueDate" type="date" defaultValue={payment?.dueDate ?? ""} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("method")}>{t("fields.method")}</Label>
        <Input id={id("method")} name="method" maxLength={80} defaultValue={payment?.method} />
      </div>
      {parties.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("party")}>Dibayar oleh pihak (opsional)</Label>
          <select
            id={id("party")}
            name="paidByPartyId"
            className={`${fieldClass} h-12`}
            defaultValue={payment?.paidByPartyId ?? ""}
          >
            <option value="">Belum ditentukan</option>
            {parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <input type="hidden" name="paidByPartyId" value={payment?.paidByPartyId ?? ""} />
      )}
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={id("notes")}>{t("fields.notes")}</Label>
        <textarea
          id={id("notes")}
          name="notes"
          rows={2}
          maxLength={2000}
          className={`${fieldClass} py-2`}
          defaultValue={payment?.notes}
        />
      </div>
    </div>
  );
}

export function AddPaymentForm({
  weddingId,
  items,
  parties = [],
}: {
  weddingId: string;
  items: ItemOption[];
  parties?: { id: string; name: string }[];
}) {
  const t = useTranslations("payments");
  const [state, action, pending] = useActionState<BudgetActionState, FormData>(
    addPayment.bind(null, weddingId),
    {},
  );
  return (
    <details className="rounded-3xl border border-border bg-card shadow-card">
      <summary className="flex min-h-14 cursor-pointer items-center px-5 font-semibold transition-opacity hover:opacity-80 md:px-6">
        {t("add")}
      </summary>
      <form
        {...invalidFieldProps}
        action={action}
        className="flex flex-col gap-4 border-t border-line-2 p-5 md:p-6"
      >
        <PaymentFields idPrefix="new-payment" items={items} parties={parties} />
        <PaymentError states={[state]} />
        <Button type="submit" className="sm:self-start" disabled={pending}>
          {t("addSubmit")}
        </Button>
      </form>
    </details>
  );
}

export function PaymentControls({
  weddingId,
  payment,
  items,
  parties = [],
  today,
}: {
  weddingId: string;
  payment: Payment;
  items: ItemOption[];
  parties?: { id: string; name: string }[];
  /** Tanggal hari ini di zona wedding, sebagai isian awal tanggal bayar. */
  today: string;
}) {
  const t = useTranslations("payments");
  const [paidState, paidAction, paying] = useActionState<BudgetActionState, FormData>(
    markPaymentPaid.bind(null, weddingId, payment.id),
    {},
  );
  const [cancelState, cancelAction, cancelling] = useActionState<BudgetActionState>(
    setPaymentStatus.bind(null, weddingId, payment.id, "cancelled"),
    {},
  );
  const [scheduleState, scheduleAction, scheduling] = useActionState<BudgetActionState>(
    setPaymentStatus.bind(null, weddingId, payment.id, "scheduled"),
    {},
  );
  const [editState, editAction, saving] = useActionState<BudgetActionState, FormData>(
    updatePayment.bind(null, weddingId, payment.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<BudgetActionState>(
    deletePayment.bind(null, weddingId, payment.id),
    {},
  );
  const id = (name: string) => `payment-${payment.id}-${name}`;

  return (
    <div className="flex flex-col gap-3">
      {payment.status === "scheduled" ? (
        <details>
          <summary className={summaryClass}>{t("markPaid")}</summary>
          <form
            {...invalidFieldProps}
            action={paidAction}
            className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-end"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={id("paid-at")}>{t("fields.paidAt")}</Label>
              <Input id={id("paid-at")} name="paidAt" type="date" required defaultValue={today} />
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor={id("paid-method")}>{t("fields.method")}</Label>
              <Input
                id={id("paid-method")}
                name="method"
                maxLength={80}
                defaultValue={payment.method}
              />
            </div>
            <Button type="submit" disabled={paying}>
              {t("markPaid")}
            </Button>
          </form>
        </details>
      ) : null}

      <details>
        <summary className={summaryClass}>{t("edit")}</summary>
        <div className="flex flex-col gap-4 pt-2">
          <form {...invalidFieldProps} action={editAction} className="flex flex-col gap-4">
            <PaymentFields
              idPrefix={id("edit")}
              items={items}
              parties={parties}
              payment={payment}
            />
            <Button type="submit" className="sm:self-start" disabled={saving}>
              {t("save")}
            </Button>
          </form>
          <div className="flex flex-wrap gap-2">
            {payment.status === "scheduled" ? (
              <form {...invalidFieldProps} action={cancelAction}>
                <Button type="submit" variant="outline" disabled={cancelling}>
                  {t("cancel")}
                </Button>
              </form>
            ) : (
              <form {...invalidFieldProps} action={scheduleAction}>
                <Button type="submit" variant="outline" disabled={scheduling}>
                  {t("reschedule")}
                </Button>
              </form>
            )}
            <form
              {...invalidFieldProps}
              action={deleteAction}
              onSubmit={(event) => {
                if (!window.confirm(t("deleteConfirm", { label: payment.label }))) {
                  event.preventDefault();
                }
              }}
            >
              <Button type="submit" variant="destructive" disabled={deleting}>
                {t("delete")}
              </Button>
            </form>
          </div>
        </div>
      </details>

      <PaymentError states={[paidState, cancelState, scheduleState, editState, deleteState]} />
    </div>
  );
}
