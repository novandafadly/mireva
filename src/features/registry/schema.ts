import { z } from "zod";
import { parseRupiah } from "@/lib/money";

export const REGISTRY_MODES = ["whole", "group", "fund"] as const;
export type RegistryMode = (typeof REGISTRY_MODES)[number];

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Tautan harus berupa URL http/https yang sah." },
  );

export const registryItemSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).default(""),
    mode: z.enum(REGISTRY_MODES),
    targetAmountRaw: z.string().trim().optional().default(""),
    externalUrl: safeHttpUrl.default(""),
  })
  .transform((val, ctx) => {
    let targetAmount: number | null = null;
    if (val.targetAmountRaw !== "") {
      const parsed = parseRupiah(val.targetAmountRaw);
      if (parsed === null || parsed < 1 || parsed > 1_000_000_000_000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["targetAmountRaw"],
          message: "Nominal target tidak sah.",
        });
        return z.NEVER;
      }
      targetAmount = parsed;
    }

    if (val.mode !== "whole" && targetAmount === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetAmountRaw"],
        message: "Target nominal wajib diisi untuk mode patungan atau dana.",
      });
      return z.NEVER;
    }

    return {
      title: val.title,
      description: val.description,
      mode: val.mode,
      targetAmount,
      externalUrl: val.externalUrl,
    };
  });

export const publicRegistryClaimSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$/),
  itemId: z.uuid(),
  claimerName: z.string().trim().min(1).max(120),
  claimerContact: z.string().trim().max(120).optional().default(""),
  amount: z.number().int().min(1).max(1_000_000_000_000).nullable().optional().default(null),
  note: z.string().trim().max(500).optional().default(""),
  isAnonymous: z.boolean().optional().default(false),
  inviteToken: z.string().trim().min(22).max(64).optional(),
});
