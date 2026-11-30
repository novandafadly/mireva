"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { amountInput } from "@/lib/money";
import {
  addBudgetItem,
  addCategory,
  deleteBudgetItem,
  deleteCategory,
  renameCategory,
  updateBudgetItem,
  type BudgetActionState,
} from "./actions";
import type { BudgetCategory, BudgetItem } from "./queries";

function ActionError({ state }: { state: BudgetActionState }) {
  const t = useTranslations("budget.errors");
  if (!state.error) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {t(state.error)}
    </p>
  );
}

function confirmSubmit(message: string) {
  return (event: React.FormEvent) => {
    if (!window.confirm(message)) event.preventDefault();
  };
}

export function AddCategoryForm({ weddingId }: { weddingId: string }) {
  const t = useTranslations("budget.category");
  const [state, action, pending] = useActionState<BudgetActionState, FormData>(
    addCategory.bind(null, weddingId),
    {},
  );
  return (
    <form action={action} className="flex flex-col gap-2 rounded-xl border bg-card shadow-card p-4">
      <Label htmlFor="new-category">{t("name")}</Label>
      <div className="flex gap-2">
        <Input id="new-category" name="name" className="h-11" required maxLength={80} />
        <Button type="submit" variant="outline" className="h-11" disabled={pending}>
          {t("addSubmit")}
        </Button>
      </div>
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
            <Input
              id={id}
              name="name"
              className="h-11"
              required
              maxLength={80}
              defaultValue={category.name}
            />
            <Button type="submit" className="h-11" disabled={renaming}>
              {t("save")}
            </Button>
          </div>
        </form>
        <form
          action={deleteAction}
          onSubmit={confirmSubmit(t("deleteConfirm", { name: category.name }))}
        >
          <Button type="submit" variant="destructive" className="h-11" disabled={deleting}>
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
        <Input
          id={id("name")}
          name="name"
          className="h-11"
          required
          maxLength={120}
          defaultValue={item?.name}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("category")}>{t("category")}</Label>
        <select
          id={id("category")}
          name="categoryId"
          className={`${fieldClass} h-11`}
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
          className={`${fieldClass} h-11`}
          defaultValue={item?.pricingMode ?? "fixed"}
        >
          <option value="fixed">{t("fixed")}</option>
          <option value="per_pax">{t("per_pax")}</option>
        </select>
      </div>

      <div className="flex flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:hidden sm:col-span-2">
        <Label htmlFor={id("estimate")}>{t("estimatedAmount")}</Label>
        <Input
          id={id("estimate")}
          name="estimatedAmount"
          className="h-11"
          inputMode="numeric"
          defaultValue={item ? amountInput(item.estimatedAmount) : ""}
        />
      </div>

      <div className="hidden flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("price")}>{t("unitPrice")}</Label>
        <Input
          id={id("price")}
          name="unitPrice"
          className="h-11"
          inputMode="numeric"
          defaultValue={item?.unitPrice ? amountInput(item.unitPrice) : ""}
        />
      </div>
      <div className="hidden flex-col gap-1.5 group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("basis")}>{t("paxBasis")}</Label>
        <select
          id={id("basis")}
          name="paxBasis"
          className={`${fieldClass} h-11`}
          defaultValue={item?.paxBasis === "manual" ? "manual" : "guest_estimate"}
        >
          <option value="guest_estimate">{t("guest_estimate", { count: guestEstimate })}</option>
          <option value="manual">{t("manual")}</option>
        </select>
      </div>
      <div className="hidden flex-col gap-1.5 group-has-[option[value=manual]:checked]/item:group-has-[option[value=per\_pax]:checked]/item:flex">
        <Label htmlFor={id("pax")}>{t("paxManual")}</Label>
        <Input
          id={id("pax")}
          name="paxManual"
          className="h-11"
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
  const [state, action, pending] = useActionState<BudgetActionState, FormData>(
    addBudgetItem.bind(null, weddingId),
    {},
  );
  return (
    <details>
      <summary className={summaryClass}>{t("add")}</summary>
      <form action={action} className="flex flex-col gap-4 pt-2">
        <ItemFields
          idPrefix={`new-item-${categoryId}`}
          categories={categories}
          categoryId={categoryId}
          guestEstimate={guestEstimate}
        />
        <ActionError state={state} />
        <Button type="submit" className="h-11 sm:self-start" disabled={pending}>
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
  const [editState, editAction, saving] = useActionState<BudgetActionState, FormData>(
    updateBudgetItem.bind(null, weddingId, item.id),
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
        <form action={editAction} className="flex flex-col gap-4">
          <ItemFields
            idPrefix={`item-${item.id}`}
            item={item}
            categories={categories}
            categoryId={item.categoryId}
            guestEstimate={guestEstimate}
          />
          <Button type="submit" className="h-11 sm:self-start" disabled={saving}>
            {t("save")}
          </Button>
        </form>
        <form
          action={deleteAction}
          onSubmit={confirmSubmit(t("deleteConfirm", { name: item.name }))}
        >
          <Button type="submit" variant="destructive" className="h-11" disabled={deleting}>
            {t("delete")}
          </Button>
        </form>
        <ActionError state={editState} />
        <ActionError state={deleteState} />
      </div>
    </details>
  );
}
