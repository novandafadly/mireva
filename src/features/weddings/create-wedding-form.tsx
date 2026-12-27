"use client";

import { FocusOnMount } from "@/components/form-error";
import { invalidFieldProps } from "@/lib/form-a11y";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CEREMONY_KEYS, CUSTOM_KEYS, DATE_MODES } from "@/features/onboarding/schema";
import { timezoneLabel, WEDDING_TIMEZONES } from "@/lib/dates";
import { BUDGET_TEMPLATE } from "@/templates/general";
import { NetworkNotice } from "@/components/network-notice";
import { submitWithoutReset } from "@/lib/form-submit";
import { guardNetwork, type NetworkAware } from "@/lib/network-guard";
import { createWedding, type CreateWeddingState } from "./actions";

const selectClass = `${fieldClass} h-12`;
const choiceClass =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border border-border bg-background px-3.5 py-2.5 text-sm transition-colors has-checked:border-primary has-checked:bg-lime/25";
const fieldsetClass = "rounded-3xl border border-border bg-card p-6 shadow-card";
const legendClass =
  "float-left mb-4 w-full font-heading text-3xl leading-none font-normal tracking-[-0.015em]";

type DateMode = (typeof DATE_MODES)[number];

export function CreateWeddingForm({ initialDateStart }: { initialDateStart?: string } = {}) {
  const t = useTranslations("weddings.create");
  const [state, formAction, pending] = useActionState<NetworkAware<CreateWeddingState>, FormData>(
    guardNetwork(createWedding),
    {},
  );
  const [dateMode, setDateMode] = useState<DateMode>("exact");
  const [customs, setCustoms] = useState<string[]>([]);

  function toggleCustom(key: string, checked: boolean) {
    setCustoms((current) => (checked ? [...current, key] : current.filter((k) => k !== key)));
  }

  return (
    <form
      {...invalidFieldProps}
      onSubmit={submitWithoutReset(formAction)}
      className="flex flex-col gap-6"
    >
      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{t("sections.couple")}</legend>
        <div className="clear-both flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="partnerA">{t("partnerA")}</Label>
            <Input id="partnerA" name="partnerA" required maxLength={80} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="partnerB">{t("partnerB")}</Label>
            <Input id="partnerB" name="partnerB" required maxLength={80} />
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{t("sections.date")}</legend>
        <div className="clear-both flex flex-col gap-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {DATE_MODES.map((mode) => (
              <label key={mode} className={choiceClass}>
                <input
                  type="radio"
                  name="dateMode"
                  value={mode}
                  checked={dateMode === mode}
                  onChange={() => setDateMode(mode)}
                  className="size-4 accent-primary"
                />
                {t(`dateMode.${mode}`)}
              </label>
            ))}
          </div>
          {dateMode === "exact" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dateStart">{t("dateStart")}</Label>
              <Input
                id="dateStart"
                name="dateStart"
                type="date"
                defaultValue={initialDateStart ?? ""}
                required
              />
            </div>
          ) : null}
          {dateMode === "range" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dateStart">{t("dateRangeStart")}</Label>
                  <Input
                    id="dateStart"
                    name="dateStart"
                    type="date"
                    defaultValue={initialDateStart ?? ""}
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="dateEnd">{t("dateRangeEnd")}</Label>
                  <Input id="dateEnd" name="dateEnd" type="date" required />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{t("dateRangeHint")}</p>
            </>
          ) : null}
          {dateMode === "unknown" ? (
            <p className="text-sm text-muted-foreground">{t("dateUnknownHint")}</p>
          ) : null}
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{t("sections.place")}</legend>
        <div className="clear-both flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="city">{t("city")}</Label>
              <Input id="city" name="city" maxLength={80} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="timezone">{t("timezone")}</Label>
              <select
                id="timezone"
                name="timezone"
                className={selectClass}
                defaultValue="Asia/Jakarta"
              >
                {WEDDING_TIMEZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {timezoneLabel(zone)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{t("sections.ceremony")}</legend>
        <div className="clear-both flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ceremony">{t("ceremony")}</Label>
            <select
              id="ceremony"
              name="ceremony"
              className={selectClass}
              defaultValue=""
              aria-describedby="ceremony-hint"
            >
              <option value="">{t("ceremonyOptions.none")}</option>
              {CEREMONY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(`ceremonyOptions.${key}`)}
                </option>
              ))}
            </select>
            <p id="ceremony-hint" className="text-sm text-muted-foreground">
              {t("ceremonyHint")}
            </p>
          </div>
          <div className="flex flex-col gap-2" role="group" aria-labelledby="customs-label">
            <span id="customs-label" className="text-sm font-medium">
              {t("customs")}
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CUSTOM_KEYS.map((key) => {
                const checked = customs.includes(key);
                return (
                  <label key={key} className={choiceClass}>
                    <input
                      type="checkbox"
                      name="customs"
                      value={key}
                      checked={checked}
                      disabled={!checked && customs.length >= 2}
                      onChange={(event) => toggleCustom(key, event.target.checked)}
                      className="size-4 accent-primary"
                    />
                    {t(`customOptions.${key}`)}
                  </label>
                );
              })}
            </div>
            <p className="text-sm text-muted-foreground">{t("customsHint")}</p>
          </div>
        </div>
      </fieldset>

      <fieldset className={fieldsetClass}>
        <legend className={legendClass}>{t("sections.scale")}</legend>
        <div className="clear-both flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="guestEstimate">{t("guestEstimate")}</Label>
              <Input id="guestEstimate" name="guestEstimate" inputMode="numeric" pattern="[0-9]*" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="totalBudget">{t("totalBudget")}</Label>
              <Input
                id="totalBudget"
                name="totalBudget"
                inputMode="numeric"
                aria-describedby="budget-hint"
              />
              <p id="budget-hint" className="text-sm text-muted-foreground">
                {t("totalBudgetHint")}
              </p>
            </div>
          </div>
          <div
            className="flex flex-col gap-2"
            role="group"
            aria-labelledby="budget-categories-label"
          >
            <span id="budget-categories-label" className="text-sm font-medium">
              {t("categories")}
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {BUDGET_TEMPLATE.map((category) => (
                <label key={category.key} className={choiceClass}>
                  <input
                    type="checkbox"
                    name="categories"
                    value={category.key}
                    defaultChecked
                    className="size-4 accent-primary"
                  />
                  {category.name}
                </label>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{t("categoriesHint")}</p>
          </div>
        </div>
      </fieldset>

      <NetworkNotice show={state.networkLost} />
      {state.error ? (
        <FocusOnMount>
          <Alert variant="destructive" role="alert">
            <AlertDescription>{t(`errors.${state.error}`)}</AlertDescription>
          </Alert>
        </FocusOnMount>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
