"use client";

import { AmountInput } from "@/components/amount-input";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { NetworkNotice } from "@/components/network-notice";
import { submitWithoutReset } from "@/lib/form-submit";
import { amountInput } from "@/lib/money";
import { guardNetwork, type NetworkAware } from "@/lib/network-guard";
import { useResetOnSuccess } from "@/lib/use-reset-on-success";
import {
  addBudgetItem,
  addCategory,
  deleteBudgetItem,
  deleteCategory,
  renameCategory,
  updateBudgetItem,
  type BudgetActionState,
} from "./actions";
import { CategoryIcon } from "./category-icon";
import { ICON_GROUPS } from "./icons";
import { availablePresets, type CategoryPreset } from "./presets";
import type { BudgetCategory, BudgetItem } from "./queries";

function ActionError({ state }: { state: NetworkAware<BudgetActionState> }) {
  const t = useTranslations("budget.errors");
  if (state.networkLost) return <NetworkNotice show />;
  if (!state.error) return null;
  return (
    <p role="alert" className="font-semibold text-soon">
      {t(state.error)}
    </p>
  );
}

function confirmSubmit(message: string) {
  return (event: React.FormEvent) => {
    if (!window.confirm(message)) event.preventDefault();
  };
}

type CategoryDraft = { name: string; icon: string; presetKey: string | null; items: string[] };
const EMPTY_DRAFT: CategoryDraft = { name: "", icon: "", presetKey: null, items: [] };

const chipClass =
  "inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 outline-none";

export function AddCategoryForm({
  weddingId,
  existingNames,
}: {
  weddingId: string;
  existingNames: readonly string[];
}) {
  const t = useTranslations("budget.category");
  const tIcon = useTranslations("budget.icon");
  const tGroup = useTranslations("budget.iconGroup");
  const [draft, setDraft] = useState<CategoryDraft>(EMPTY_DRAFT);
  const [state, action, pending] = useActionState<NetworkAware<BudgetActionState>, FormData>(
    guardNetwork(async (previous: BudgetActionState, formData: FormData) => {
      const next = await addCategory(weddingId, previous, formData);
      if (!next.error) setDraft(EMPTY_DRAFT);
      return next;
    }),
    {},
  );
  const presets = availablePresets(existingNames);
  const preset = presets.find((candidate) => candidate.key === draft.presetKey) ?? null;

  const choosePreset = (next: CategoryPreset | null) =>
    setDraft(
      next
        ? { name: next.name, icon: next.icon, presetKey: next.key, items: [...next.items] }
        : EMPTY_DRAFT,
    );

  return (
    <form
      onSubmit={submitWithoutReset(action)}
      className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card"
    >
      {presets.length > 0 ? (
        <div className="flex flex-col gap-2" role="group" aria-labelledby="preset-label">
          <span id="preset-label" className="text-sm font-medium">
            {t("preset")}
          </span>
          <p className="text-sm text-muted-foreground">{t("presetHint")}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={draft.presetKey === null && draft.name === ""}
              className={chipClass}
              onClick={() => choosePreset(null)}
            >
              {t("presetCustom")}
            </button>
            {presets.map((candidate) => (
              <button
                key={candidate.key}
                type="button"
                aria-pressed={draft.presetKey === candidate.key}
                className={chipClass}
                onClick={() => choosePreset(candidate)}
              >
                <CategoryIcon name={candidate.icon} className="size-4" />
                {candidate.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Label htmlFor="new-category">{t("name")}</Label>
      <Input
        id="new-category"
        name="name"
        required
        maxLength={80}
        value={draft.name}
        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
      />

      <details>
        <summary className={summaryClass}>{t("iconLegend")}</summary>
        <div className="flex max-h-72 flex-col gap-3 overflow-y-auto py-2">
          <label className={`${chipClass} w-fit has-checked:border-primary has-checked:bg-muted`}>
            <input
              type="radio"
              name="icon"
              value=""
              className="sr-only"
              checked={draft.icon === ""}
              onChange={() => setDraft({ ...draft, icon: "" })}
            />
            {t("iconAuto")}
          </label>
          {ICON_GROUPS.map((group) => (
            <fieldset key={group.key} className="flex flex-col gap-1.5">
              <legend className="mb-1 text-sm font-medium text-muted-foreground">
                {tGroup(group.key)}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {group.icons.map((icon) => (
                  <label
                    key={icon}
                    className="grid size-11 cursor-pointer place-items-center rounded-full border has-checked:border-primary has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name="icon"
                      value={icon}
                      className="sr-only"
                      checked={draft.icon === icon}
                      onChange={() => setDraft({ ...draft, icon })}
                    />
                    <CategoryIcon name={icon} className="size-5" />
                    <span className="sr-only">{tIcon(icon)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </details>

      {preset ? (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-medium">{t("itemsLegend")}</legend>
          {preset.items.map((item) => (
            <label key={item} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="items"
                value={item}
                checked={draft.items.includes(item)}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    items: event.target.checked
                      ? [...draft.items, item]
                      : draft.items.filter((value) => value !== item),
                  })
                }
              />
              {item}
            </label>
          ))}
        </fieldset>
      ) : null}

      <Button type="submit" variant="outline" disabled={pending} className="self-start">
        {t("addSubmit")}
      </Button>
      <ActionError state={state} />
    </form>
  );
}

export function CategoryControls({
  weddingId,
  category,
}: {
  weddingId: string;
  category: BudgetCategory;
}) {
  const t = useTranslations("budget.category");
  const [renameState, renameAction, renaming] = useActionState<BudgetActionState, FormData>(
    renameCategory.bind(null, weddingId, category.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<BudgetActionState>(
    deleteCategory.bind(null, weddingId, category.id),
    {},
  );
  const id = `category-name-${category.id}`;
  return (
    <details>
      <summary className={summaryClass}>{t("rename")}</summary>
      <div className="flex flex-col gap-3 pt-2">
        <form action={renameAction} className="flex flex-col gap-2">
          <Label htmlFor={id}>{t("name")}</Label>
          <div className="flex gap-2">
            <Input id={id} name="name" required maxLength={80} defaultValue={category.name} />
            <Button type="submit" disabled={renaming}>
              {t("save")}
            </Button>
          </div>
        </form>
        <form
          action={deleteAction}
          onSubmit={confirmSubmit(t("deleteConfirm", { name: category.name }))}
        >
          <Button type="submit" variant="destructive" disabled={deleting}>
            {t("delete")}
          </Button>
        </form>
        <ActionError state={renameState} />
        <ActionError state={deleteState} />
      </div>
    </details>
  );
}

/**
 * Kolom item. Kolom yang tidak berlaku disembunyikan lewat CSS `:has()`, jadi
 * tetap benar saat React mengosongkan formulir setelah dikirim.
 */
function ItemFields({
  idPrefix,
  item,
  categories,
  categoryId,
  guestEstimate,
}: {
  idPrefix: string;
  item?: BudgetItem;
  categories: BudgetCategory[];
  categoryId: string;
  guestEstimate: number;
}) {
  const t = useTranslations("budget.item");
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="group/item grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={id("name")}>{t("name")}</Label>
        <Input id={id("name")} name="name" required maxLength={120} defaultValue={item?.name} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("category")}>{t("category")}</Label>
        <select
          id={id("category")}
          name="categoryId"
          className={`${fieldClass} h-12`}
          defaultValue={categoryId}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("mode")}>{t("pricingMode")}</Label>
        <select
          id={id("mode")}
          name="pricingMode"
          className={`${fieldClass} h-12`}
          defaultValue={item?.pricingMode ?? "fixed"}
        >
          <option value="fixed">{t("fixed")}</option>
          <option value="per_pax">{t("per_pax")}</option>
        </select>
      </div>

      <div className="flex flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:hidden sm:col-span-2">
        <Label htmlFor={id("estimate")}>{t("estimatedAmount")}</Label>
        <AmountInput
          id={id("estimate")}
          name="estimatedAmount"

          defaultValue={item ? amountInput(item.estimatedAmount) : ""}
        />
      </div>

      <div className="hidden flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("price")}>{t("unitPrice")}</Label>
        <AmountInput
          id={id("price")}
          name="unitPrice"
          defaultValue={item?.unitPrice ? amountInput(item.unitPrice) : ""}
        />
      </div>
      <div className="hidden flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("basis")}>{t("paxBasis")}</Label>
        <select
          id={id("basis")}
          name="paxBasis"
          className={`${fieldClass} h-12`}
          defaultValue={item?.paxBasis ?? "guest_estimate"}
        >
          <option value="guest_estimate">{t("guest_estimate", { count: guestEstimate })}</option>
          <option value="rsvp">{t("rsvp")}</option>
          <option value="manual">{t("manual")}</option>
        </select>
      </div>
      <div className="hidden flex-col gap-1.5 group-has-[option[value=manual]:checked]/item:group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("pax")}>{t("paxManual")}</Label>
        <Input
          id={id("pax")}
          name="paxManual"
          inputMode="numeric"
          defaultValue={item?.paxManual ?? ""}
        />
      </div>

      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={id("notes")}>{t("notes")}</Label>
        <textarea
          id={id("notes")}
          name="notes"
          rows={2}
          maxLength={2000}
          className={`${fieldClass} py-2`}
          defaultValue={item?.notes}
        />
      </div>
    </div>
  );
}

export function AddItemForm({
  weddingId,
  categoryId,
  categories,
  guestEstimate,
}: {
  weddingId: string;
  categoryId: string;
  categories: BudgetCategory[];
  guestEstimate: number;
}) {
  const t = useTranslations("budget.item");
  const [state, action, pending] = useActionState<NetworkAware<BudgetActionState>, FormData>(
    guardNetwork(addBudgetItem.bind(null, weddingId)),
    {},
  );
  const formRef = useResetOnSuccess(state, (s) => !s.error && !s.networkLost);
  return (
    <details>
      <summary className={summaryClass}>{t("add")}</summary>
      <form
        ref={formRef}
        onSubmit={submitWithoutReset(action)}
        className="flex flex-col gap-4 pt-2"
      >
        <ItemFields
          idPrefix={`new-item-${categoryId}`}
          categories={categories}
          categoryId={categoryId}
          guestEstimate={guestEstimate}
        />
        <ActionError state={state} />
        <Button type="submit" className="sm:self-start" disabled={pending}>
          {t("addSubmit")}
        </Button>
      </form>
    </details>
  );
}

export function ItemControls({
  weddingId,
  item,
  categories,
  guestEstimate,
}: {
  weddingId: string;
  item: BudgetItem;
  categories: BudgetCategory[];
  guestEstimate: number;
}) {
  const t = useTranslations("budget.item");
  const [editState, editAction, saving] = useActionState<NetworkAware<BudgetActionState>, FormData>(
    guardNetwork(updateBudgetItem.bind(null, weddingId, item.id)),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<BudgetActionState>(
    deleteBudgetItem.bind(null, weddingId, item.id),
    {},
  );
  return (
    <details>
      <summary className={summaryClass}>{t("edit")}</summary>
      <div className="flex flex-col gap-4 pt-2">
        <form onSubmit={submitWithoutReset(editAction)} className="flex flex-col gap-4">
          <ItemFields
            idPrefix={`item-${item.id}`}
            item={item}
            categories={categories}
            categoryId={item.categoryId}
            guestEstimate={guestEstimate}
          />
          <Button type="submit" className="sm:self-start" disabled={saving}>
            {t("save")}
          </Button>
        </form>
        <form
          action={deleteAction}
          onSubmit={confirmSubmit(t("deleteConfirm", { name: item.name }))}
        >
          <Button type="submit" variant="destructive" disabled={deleting}>
            {t("delete")}
          </Button>
        </form>
        <ActionError state={editState} />
        <ActionError state={deleteState} />
      </div>
    </details>
  );
}
