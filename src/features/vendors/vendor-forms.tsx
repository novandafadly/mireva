"use client";

import { AmountInput } from "@/components/amount-input";
import { FormError } from "@/components/form-error";
import { useActionState, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { invalidFieldProps } from "@/lib/form-a11y";
import { formatRupiah } from "@/lib/money";
import {
  addVendorOffer,
  createVendor,
  deleteVendor,
  deleteVendorOffer,
  selectOfferAndLinkBudget,
  updateVendor,
  updateVendorOffer,
  type VendorActionState,
} from "./actions";
import type { LinkedBudgetItem, Vendor, VendorCategory, VendorOffer } from "./queries";
import { VENDOR_STATUSES } from "./schema";

const selectClass = `${fieldClass} h-12`;
const textareaClass = `${fieldClass} min-h-24 py-2.5`;

function VendorFields({
  categories,
  vendor,
  idPrefix,
}: {
  categories: VendorCategory[];
  vendor?: Vendor;
  idPrefix: string;
}) {
  const t = useTranslations("vendors");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t("form.name")}</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={120}
          defaultValue={vendor?.name ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-category`}>{t("form.category")}</Label>
        <select
          id={`${idPrefix}-category`}
          name="categoryId"
          required
          defaultValue={vendor?.categoryId ?? categories[0]?.id ?? ""}
          className={selectClass}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-status`}>{t("form.status")}</Label>
        <select
          id={`${idPrefix}-status`}
          name="status"
          defaultValue={vendor?.status ?? "survey"}
          className={selectClass}
        >
          {VENDOR_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`statuses.${status}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-rating`}>{t("form.rating")}</Label>
        <select
          id={`${idPrefix}-rating`}
          name="rating"
          defaultValue={vendor?.rating ? String(vendor.rating) : ""}
          className={selectClass}
        >
          <option value="">{t("form.ratingEmpty")}</option>
          {[1, 2, 3, 4, 5].map((value) => (
            <option key={value} value={String(value)}>
              {t("ratingValue", { rating: value })}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">{t("privateRatingNote")}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-contact`}>{t("form.contactName")}</Label>
        <Input
          id={`${idPrefix}-contact`}
          name="contactName"
          maxLength={120}
          defaultValue={vendor?.contactName ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-phone`}>{t("form.phone")}</Label>
        <Input
          id={`${idPrefix}-phone`}
          name="phone"
          type="tel"
          maxLength={40}
          defaultValue={vendor?.phone ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-email`}>{t("form.email")}</Label>
        <Input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          maxLength={160}
          defaultValue={vendor?.email ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-instagram`}>{t("form.instagram")}</Label>
        <Input
          id={`${idPrefix}-instagram`}
          name="instagram"
          maxLength={80}
          defaultValue={vendor?.instagram ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-website`}>{t("form.website")}</Label>
        <Input
          id={`${idPrefix}-website`}
          name="website"
          type="url"
          maxLength={300}
          defaultValue={vendor?.website ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>{t("form.notes")}</Label>
        <textarea
          id={`${idPrefix}-notes`}
          name="notes"
          maxLength={2000}
          defaultValue={vendor?.notes ?? ""}
          className={textareaClass}
        />
      </div>
    </div>
  );
}

export function AddVendorForm({
  weddingId,
  categories,
}: {
  weddingId: string;
  categories: VendorCategory[];
}) {
  const t = useTranslations("vendors");
  const [state, action, pending] = useActionState<VendorActionState, FormData>(
    createVendor.bind(null, weddingId),
    {},
  );

  if (categories.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noCategories")}</p>;
  }

  return (
    <details className="rounded-3xl border border-border bg-card p-5 shadow-card">
      <summary className={summaryClass}>{t("form.addTitle")}</summary>
      <form
        {...invalidFieldProps}
        action={action}
        className="mt-4 flex flex-col gap-4 border-t border-line-2 pt-4"
      >
        <VendorFields categories={categories} idPrefix="new-vendor" />
        {state.error ? (
          <FormError className="text-sm font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </FormError>
        ) : null}
        {state.saved ? (
          <p role="status" className="text-sm font-medium text-brand-text">
            {t("form.saved")}
          </p>
        ) : null}
        <div>
          <Button type="submit" disabled={pending}>
            {t("form.addSubmit")}
          </Button>
        </div>
      </form>
    </details>
  );
}

export function EditVendorForm({
  weddingId,
  vendor,
  categories,
}: {
  weddingId: string;
  vendor: Vendor;
  categories: VendorCategory[];
}) {
  const t = useTranslations("vendors");
  const [state, action, pending] = useActionState<VendorActionState, FormData>(
    updateVendor.bind(null, weddingId, vendor.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<VendorActionState>(
    deleteVendor.bind(null, weddingId, vendor.id),
    {},
  );

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
        {t("form.editTitle")}
      </h2>
      <form {...invalidFieldProps} action={action} className="flex flex-col gap-4">
        <VendorFields categories={categories} vendor={vendor} idPrefix={`vendor-${vendor.id}`} />
        {state.error ? (
          <FormError className="text-sm font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </FormError>
        ) : null}
        {state.saved ? (
          <p role="status" className="text-sm font-medium text-brand-text">
            {t("form.saved")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>
            {t("form.saveSubmit")}
          </Button>
        </div>
      </form>

      <form
        {...invalidFieldProps}
        action={deleteAction}
        onSubmit={(event) => {
          if (!window.confirm(t("form.deleteConfirm", { name: vendor.name }))) {
            event.preventDefault();
          }
        }}
        className="border-t border-line-2 pt-4"
      >
        <Button type="submit" variant="outline" disabled={deleting}>
          {t("form.delete")}
        </Button>
        {deleteState.error ? (
          <FormError className="mt-2 text-sm font-semibold text-soon">
            {t(`errors.${deleteState.error}`)}
          </FormError>
        ) : null}
      </form>
    </div>
  );
}

function OfferRow({
  weddingId,
  vendorId,
  offer,
  canEdit,
}: {
  weddingId: string;
  vendorId: string;
  offer: VendorOffer;
  canEdit: boolean;
}) {
  const t = useTranslations("vendors");
  const [editing, setEditing] = useState(false);
  const [updateState, updateAction, updating] = useActionState<VendorActionState, FormData>(
    updateVendorOffer.bind(null, weddingId, vendorId, offer.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<VendorActionState>(
    deleteVendorOffer.bind(null, weddingId, vendorId, offer.id),
    {},
  );

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{offer.packageName}</h3>
            {offer.isSelected ? (
              <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-foreground">
                {t("selectedOffer")}
              </span>
            ) : null}
          </div>
          <p className="mt-1 font-semibold tabular-nums">{formatRupiah(offer.price)}</p>
        </div>
        {canEdit ? (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing((v) => !v)}>
              {t("offers.edit")}
            </Button>
            <form
              {...invalidFieldProps}
              action={deleteAction}
              onSubmit={(event) => {
                if (!window.confirm(t("offers.deleteConfirm", { name: offer.packageName }))) {
                  event.preventDefault();
                }
              }}
            >
              <Button type="submit" variant="ghost" size="sm" disabled={deleting}>
                {t("offers.delete")}
              </Button>
            </form>
          </div>
        ) : null}
      </div>

      {offer.inclusions ? <p className="text-sm whitespace-pre-line">{offer.inclusions}</p> : null}
      {offer.notes ? (
        <p className="text-sm whitespace-pre-line text-muted-foreground">{offer.notes}</p>
      ) : null}

      {deleteState.error ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${deleteState.error}`)}
        </FormError>
      ) : null}

      {editing && canEdit ? (
        <form
          {...invalidFieldProps}
          action={updateAction}
          className="mt-2 flex flex-col gap-3 border-t border-line-2 pt-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`offer-name-${offer.id}`}>{t("offers.packageName")}</Label>
              <Input
                id={`offer-name-${offer.id}`}
                name="packageName"
                required
                maxLength={120}
                defaultValue={offer.packageName}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`offer-price-${offer.id}`}>{t("offers.price")}</Label>
              <AmountInput
                id={`offer-price-${offer.id}`}
                name="price"

                required
                defaultValue={String(offer.price)}
              />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor={`offer-inc-${offer.id}`}>{t("offers.inclusions")}</Label>
              <textarea
                id={`offer-inc-${offer.id}`}
                name="inclusions"
                maxLength={4000}
                defaultValue={offer.inclusions}
                className={textareaClass}
              />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor={`offer-notes-${offer.id}`}>{t("offers.notes")}</Label>
              <textarea
                id={`offer-notes-${offer.id}`}
                name="notes"
                maxLength={2000}
                defaultValue={offer.notes}
                className={textareaClass}
              />
            </div>
          </div>
          {updateState.error ? (
            <FormError className="text-sm font-semibold text-soon">
              {t(`errors.${updateState.error}`)}
            </FormError>
          ) : null}
          <div>
            <Button type="submit" disabled={updating}>
              {t("offers.save")}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

export function VendorOffersSection({
  weddingId,
  vendorId,
  offers,
  canEdit,
}: {
  weddingId: string;
  vendorId: string;
  offers: VendorOffer[];
  canEdit: boolean;
}) {
  const t = useTranslations("vendors");
  const [state, action, pending] = useActionState<VendorActionState, FormData>(
    addVendorOffer.bind(null, weddingId, vendorId),
    {},
  );

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
        {t("offers.title")}
      </h2>
      {offers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("offers.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {offers.map((offer) => (
            <OfferRow
              key={offer.id}
              weddingId={weddingId}
              vendorId={vendorId}
              offer={offer}
              canEdit={canEdit}
            />
          ))}
        </ul>
      )}

      {canEdit ? (
        <details className="rounded-2xl border border-border bg-background p-4">
          <summary className={summaryClass}>{t("offers.addTitle")}</summary>
          <form
            {...invalidFieldProps}
            action={action}
            className="mt-4 flex flex-col gap-3 border-t border-line-2 pt-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="new-offer-name">{t("offers.packageName")}</Label>
                <Input id="new-offer-name" name="packageName" required maxLength={120} />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="new-offer-price">{t("offers.price")}</Label>
                <AmountInput id="new-offer-price" name="price" required />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <Label htmlFor="new-offer-inc">{t("offers.inclusions")}</Label>
                <textarea
                  id="new-offer-inc"
                  name="inclusions"
                  maxLength={4000}
                  className={textareaClass}
                />
              </div>
              <div className="flex flex-col gap-1 sm:col-span-2">
                <Label htmlFor="new-offer-notes">{t("offers.notes")}</Label>
                <textarea
                  id="new-offer-notes"
                  name="notes"
                  maxLength={2000}
                  className={textareaClass}
                />
              </div>
            </div>
            {state.error ? (
              <FormError className="text-sm font-semibold text-soon">
                {t(`errors.${state.error}`)}
              </FormError>
            ) : null}
            <div>
              <Button type="submit" disabled={pending}>
                {t("offers.addSubmit")}
              </Button>
            </div>
          </form>
        </details>
      ) : null}
    </section>
  );
}

export function LinkOfferToBudgetForm({
  weddingId,
  vendor,
  offers,
  budgetItems,
}: {
  weddingId: string;
  vendor: Vendor;
  offers: VendorOffer[];
  budgetItems: LinkedBudgetItem[];
}) {
  const t = useTranslations("vendors");
  const defaultOffer = offers.find((o) => o.isSelected) ?? offers[0];
  const linkedItem = budgetItems.find((item) => item.vendorId === vendor.id);
  const [selectedBudgetItem, setSelectedBudgetItem] = useState<string>(
    linkedItem?.id ??
      budgetItems.find((item) => item.categoryId === vendor.categoryId)?.id ??
      "__new__",
  );
  const [state, dispatch, actionPending] = useActionState<VendorActionState, FormData>(
    selectOfferAndLinkBudget.bind(null, weddingId, vendor.id),
    {},
  );
  const [transitionPending, startTransition] = useTransition();
  const pending = actionPending || transitionPending;
  const formRef = useRef<HTMLFormElement>(null);
  const [dismissedState, setDismissedState] = useState<VendorActionState | null>(null);
  const confirmRequest = state.needsConfirm && dismissedState !== state ? state.needsConfirm : null;

  // Dikirim lewat handler, bukan prop `action` pada form: React mengosongkan isian form setelah
  // sebuah action selesai, sehingga konfirmasi akan mengirim paket lama dan jadwal kosong.
  function send(confirm: boolean) {
    const form = formRef.current;
    if (!form) return;
    if (confirm && !form.reportValidity()) return;
    const data = new FormData(form);
    if (confirm && confirmRequest) {
      data.set("confirm", "yes");
      data.set("confirmToken", confirmRequest.token);
    }
    startTransition(() => dispatch(data));
  }

  if (offers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("budgetLink.noOffers")}</p>;
  }

  return (
    <form
      {...invalidFieldProps}
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        send(false);
      }}
      onChange={() => {
        // Isian berubah: konfirmasi yang tampil sudah tidak berlaku.
        if (state.needsConfirm) setDismissedState(state);
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="link-offer-id">{t("budgetLink.offer")}</Label>
          <select
            id="link-offer-id"
            name="offerId"
            defaultValue={defaultOffer?.id ?? ""}
            className={selectClass}
          >
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.packageName} — {formatRupiah(offer.price)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="link-budget-item">{t("budgetLink.budgetItem")}</Label>
          <select
            id="link-budget-item"
            name="budgetItemId"
            value={selectedBudgetItem}
            onChange={(event) => setSelectedBudgetItem(event.target.value)}
            className={selectClass}
          >
            <option value="__new__">{t("budgetLink.createNewItem")}</option>
            {budgetItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({formatRupiah(item.estimatedAmount)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedBudgetItem === "__new__" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="link-new-item-name">{t("budgetLink.newItemName")}</Label>
          <Input
            id="link-new-item-name"
            name="newItemName"
            required
            maxLength={120}
            defaultValue={vendor.name}
          />
        </div>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="updateEstimate"
            defaultChecked
            className="size-4 accent-primary"
          />
          <span>{t("budgetLink.updateEstimate")}</span>
        </label>
      )}

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
        <legend className="px-1 text-sm font-semibold">{t("budgetLink.scheduleTitle")}</legend>
        <p className="text-xs text-muted-foreground">{t("budgetLink.scheduleHint")}</p>
        {(
          [
            ["dp", "dpAmount", "dpDueDate"],
            ["termin", "terminAmount", "terminDueDate"],
            ["pelunasan", "pelunasanAmount", "pelunasanDueDate"],
          ] as const
        ).map(([kind, amountKey, dateKey]) => (
          <div key={kind} className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor={`link-${amountKey}`}>{t(`budgetLink.${amountKey}`)}</Label>
              <AmountInput id={`link-${amountKey}`} name={amountKey} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`link-${dateKey}`}>{t("budgetLink.dueDate")}</Label>
              <Input id={`link-${dateKey}`} name={dateKey} type="date" />
            </div>
          </div>
        ))}
      </fieldset>

      {state.error ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </FormError>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm font-medium text-brand-text">
          {t("budgetLink.saved")}
        </p>
      ) : null}

      {confirmRequest ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4 text-sm"
        >
          <p className="font-semibold">{t("budgetLink.confirm.title")}</p>
          {confirmRequest.replaceCount > 0 ? (
            <p>
              {t("budgetLink.confirm.replace", {
                count: confirmRequest.replaceCount,
                total: formatRupiah(confirmRequest.replaceTotal),
              })}
            </p>
          ) : null}
          {confirmRequest.existingItem ? (
            <p>
              {t("budgetLink.confirm.existingItem", { name: confirmRequest.existingItem.name })}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => send(true)}>
              {t("budgetLink.confirm.proceed")}
            </Button>
            {confirmRequest.existingItem ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSelectedBudgetItem(confirmRequest.existingItem!.id);
                  setDismissedState(state);
                }}
              >
                {t("budgetLink.confirm.useExisting")}
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => setDismissedState(state)}>
              {t("budgetLink.confirm.cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {t("budgetLink.submit")}
        </Button>
      </div>
    </form>
  );
}
