import { z } from "zod";
import { isCalendarDate, WEDDING_TIMEZONES } from "@/lib/dates";
import { MAX_AMOUNT, MAX_PAX } from "@/lib/limits";
import { parseRupiah } from "@/lib/money";
import { BUDGET_TEMPLATE } from "@/templates/general";

/** Kunci adat yang bisa dipilih di wizard. Template adat menyusul di Fase 2. */
export const CUSTOM_KEYS = [
  "nasional",
  "jawa",
  "sunda",
  "minang",
  "batak",
  "bugis",
  "betawi",
  "bali",
] as const;

export const CEREMONY_KEYS = ["akad", "pemberkatan", "lainnya"] as const;
export const DATE_MODES = ["exact", "range", "unknown"] as const;

const BUDGET_CATEGORY_KEYS: readonly string[] = BUDGET_TEMPLATE.map((category) => category.key);

const name = z.string().trim().min(1).max(80);
const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === "" || isCalendarDate(value));

const wholeNumber = (max: number) =>
  z
    .string()
    .trim()
    .transform((value, context) => {
      if (value === "") return 0;
      const number = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      if (!Number.isSafeInteger(number) || number > max) {
        context.addIssue({ code: "custom", message: "invalid_number" });
        return z.NEVER;
      }
      return number;
    });

const rupiah = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === "") return 0;
    const amount = parseRupiah(value);
    if (amount === null || amount > MAX_AMOUNT) {
      context.addIssue({ code: "custom", message: "invalid_amount" });
      return z.NEVER;
    }
    return amount;
  });

export const wizardSchema = z
  .object({
    partnerA: name,
    partnerB: name,
    dateMode: z.enum(DATE_MODES),
    dateStart: optionalDate,
    dateEnd: optionalDate,
    city: z.string().trim().max(80),
    timezone: z.enum(WEDDING_TIMEZONES as [string, ...string[]]),
    customs: z
      .array(z.enum(CUSTOM_KEYS))
      .transform((values) => [...new Set(values)])
      .pipe(z.array(z.enum(CUSTOM_KEYS)).max(2)),
    ceremony: z.enum(["", ...CEREMONY_KEYS]).transform((value) => (value === "" ? null : value)),
    guestEstimate: wholeNumber(MAX_PAX),
    totalBudget: rupiah,
    /** Kategori anggaran awal yang dicentang. Tanpa isian, semua kategori template. */
    categories: z
      .array(z.string().refine((key) => BUDGET_CATEGORY_KEYS.includes(key)))
      .optional()
      .transform((keys) => (keys ? [...new Set(keys)] : [...BUDGET_CATEGORY_KEYS])),
  })
  .transform((input, context) => {
    const { dateMode, dateStart, dateEnd, ...rest } = input;
    const displayName = `${input.partnerA} & ${input.partnerB}`;
    if (displayName.length > 120) {
      context.addIssue({ code: "custom", message: "display_name_too_long", path: ["partnerB"] });
      return z.NEVER;
    }
    if (dateMode === "unknown") {
      return { ...rest, displayName, dateStart: null, dateEnd: null, dateIsFinal: false };
    }
    if (dateStart === "") {
      context.addIssue({ code: "custom", message: "date_required", path: ["dateStart"] });
      return z.NEVER;
    }
    if (dateMode === "exact") {
      return { ...rest, displayName, dateStart, dateEnd: null, dateIsFinal: true };
    }
    if (dateEnd === "" || dateEnd < dateStart) {
      context.addIssue({ code: "custom", message: "date_range_invalid", path: ["dateEnd"] });
      return z.NEVER;
    }
    return { ...rest, displayName, dateStart, dateEnd, dateIsFinal: false };
  });

export type WizardInput = z.infer<typeof wizardSchema>;
