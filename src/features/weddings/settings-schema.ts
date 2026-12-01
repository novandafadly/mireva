import { z } from "zod";
import { DATE_MODES } from "@/features/onboarding/schema";
import { isCalendarDate, WEDDING_TIMEZONES } from "@/lib/dates";
import { MAX_AMOUNT, MAX_PAX } from "@/lib/limits";
import { parseRupiah } from "@/lib/money";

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

export const weddingSettingsSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120),
    partnerA: z.string().trim().min(1).max(80),
    partnerB: z.string().trim().min(1).max(80),
    dateMode: z.enum(DATE_MODES),
    dateStart: optionalDate,
    dateEnd: optionalDate,
    city: z.string().trim().max(80),
    timezone: z.enum(WEDDING_TIMEZONES as [string, ...string[]]),
    guestEstimate: wholeNumber(MAX_PAX),
    totalBudget: rupiah,
  })
  .transform((input, context) => {
    const { dateMode, dateStart, dateEnd, ...rest } = input;
    if (dateMode === "unknown") {
      return { ...rest, dateStart: null, dateEnd: null, dateIsFinal: false };
    }
    if (dateStart === "") {
      context.addIssue({ code: "custom", message: "date_required", path: ["dateStart"] });
      return z.NEVER;
    }
    if (dateMode === "exact") {
      return { ...rest, dateStart, dateEnd: null, dateIsFinal: true };
    }
    if (dateEnd === "" || dateEnd < dateStart) {
      context.addIssue({ code: "custom", message: "date_range_invalid", path: ["dateEnd"] });
      return z.NEVER;
    }
    return { ...rest, dateStart, dateEnd, dateIsFinal: false };
  });

export type WeddingSettingsInput = z.infer<typeof weddingSettingsSchema>;
