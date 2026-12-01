import { z } from "zod";
import { canEdit } from "@/features/members/access";
import type { WeddingContext } from "@/features/weddings/queries";
import { MAX_AMOUNT } from "@/lib/limits";
import { parseRupiah } from "@/lib/money";

export const VENDOR_STATUSES = ["survey", "negotiation", "dp", "paid", "cancelled"] as const;
export type VendorStatus = (typeof VENDOR_STATUSES)[number];

const idSchema = z.uuid();
const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/);

const optionalEmailSchema = z
  .string()
  .trim()
  .max(160)
  .refine((value) => value === "" || z.email().safeParse(value).success, {
    message: "invalid_email",
  });

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(300)
  .refine((value) => {
    if (value === "") return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "invalid_website");

const ratingSchema = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    if (trimmed === "") return null;
    const numeric = Number(trimmed);
    return Number.isInteger(numeric) ? numeric : Number.NaN;
  })
  .refine((value) => value === null || (value >= 1 && value <= 5), {
    message: "invalid_rating",
  });

const priceSchema = z
  .union([z.string(), z.number()])
  .transform((value) => {
    if (typeof value === "number") return Number.isInteger(value) ? value : Number.NaN;
    const parsed = parseRupiah(value);
    return parsed === null ? Number.NaN : parsed;
  })
  .refine((value) => Number.isInteger(value) && value >= 0 && value <= MAX_AMOUNT, {
    message: "invalid_price",
  });

export const vendorSchema = z.object({
  categoryId: idSchema,
  name: z.string().trim().min(1).max(120),
  contactName: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  email: optionalEmailSchema.default(""),
  instagram: z.string().trim().max(80).default(""),
  website: optionalWebsiteSchema.default(""),
  status: z.enum(VENDOR_STATUSES).default("survey"),
  notes: z.string().trim().max(2000).default(""),
  rating: ratingSchema,
});

export type VendorInput = z.infer<typeof vendorSchema>;

export const vendorOfferSchema = z.object({
  packageName: z.string().trim().min(1).max(120),
  price: priceSchema,
  inclusions: z.string().trim().max(4000).default(""),
  notes: z.string().trim().max(2000).default(""),
});

export type VendorOfferInput = z.infer<typeof vendorOfferSchema>;

export type SchedulePaymentKind = "dp" | "termin" | "pelunasan";

export type SchedulePaymentDraft = {
  kind: SchedulePaymentKind;
  amount: number;
  dueDate: string | null;
};

function parseOptionalPositiveAmount(raw: string | undefined): number | null | "invalid" {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") return null;
  const parsed = parseRupiah(trimmed);
  if (parsed === null || parsed <= 0 || parsed > MAX_AMOUNT) return "invalid";
  return parsed;
}

function parseOptionalDate(raw: string | undefined): string | null | "invalid" {
  const trimmed = (raw ?? "").trim();
  if (trimmed === "") return null;
  return dateSchema.safeParse(trimmed).success ? trimmed : "invalid";
}

export const linkOfferSchema = z
  .object({
    offerId: idSchema,
    budgetItemId: z.union([idSchema, z.literal("__new__")]),
    newItemName: z.string().trim().max(120).optional(),
    updateEstimate: z
      .union([z.boolean(), z.string()])
      .optional()
      .transform((value) => value === true || value === "on" || value === "true"),
    dpAmount: z.string().optional(),
    dpDueDate: z.string().optional(),
    terminAmount: z.string().optional(),
    terminDueDate: z.string().optional(),
    pelunasanAmount: z.string().optional(),
    pelunasanDueDate: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.budgetItemId === "__new__" && (!data.newItemName || data.newItemName.length === 0)) {
      ctx.addIssue({ code: "custom", path: ["newItemName"], message: "required" });
    }
    const entries: [SchedulePaymentKind, string | undefined, string | undefined][] = [
      ["dp", data.dpAmount, data.dpDueDate],
      ["termin", data.terminAmount, data.terminDueDate],
      ["pelunasan", data.pelunasanAmount, data.pelunasanDueDate],
    ];
    for (const [kind, amountRaw, dateRaw] of entries) {
      const amount = parseOptionalPositiveAmount(amountRaw);
      const dueDate = parseOptionalDate(dateRaw);
      if (amount === "invalid") {
        ctx.addIssue({ code: "custom", path: [`${kind}Amount`], message: "invalid_amount" });
      }
      if (dueDate === "invalid") {
        ctx.addIssue({ code: "custom", path: [`${kind}DueDate`], message: "invalid_date" });
      }
    }
  })
  .transform((data) => {
    const payments: SchedulePaymentDraft[] = [];
    const entries: [SchedulePaymentKind, string | undefined, string | undefined][] = [
      ["dp", data.dpAmount, data.dpDueDate],
      ["termin", data.terminAmount, data.terminDueDate],
      ["pelunasan", data.pelunasanAmount, data.pelunasanDueDate],
    ];
    for (const [kind, amountRaw, dateRaw] of entries) {
      const amount = parseOptionalPositiveAmount(amountRaw);
      const dueDate = parseOptionalDate(dateRaw);
      if (typeof amount === "number" && dueDate !== "invalid") {
        payments.push({ kind, amount, dueDate });
      }
    }
    return {
      offerId: data.offerId,
      budgetItemId: data.budgetItemId,
      newItemName: data.newItemName ?? "",
      updateEstimate: data.updateEstimate,
      payments,
    };
  });

export type LinkOfferInput = z.infer<typeof linkOfferSchema>;

/**
 * RBAC ganda (SPEC / Phase 1 §3): memilih penawaran & menautkannya ke anggaran
 * atau jadwal pembayaran mensyaratkan izin edit di modul `vendors` DAN `budget`
 * pada wedding aktif.
 */
export function canLinkVendorToBudget(
  context: Pick<WeddingContext, "role" | "permissions" | "status">,
): boolean {
  return canEdit(context, "vendors") && canEdit(context, "budget");
}
