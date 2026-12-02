import { CUSTOM_KEYS } from "@/features/onboarding/schema";

export type CustomKey = (typeof CUSTOM_KEYS)[number];

export type CustomTemplateItem = {
  key: string;
  stage: string;
  kind: "adat" | "admin_docs";
  title: string;
  description: string;
};

export type CustomTemplateRecord = {
  customKey: CustomKey;
  title: string;
  summary: string;
  disclaimer: string;
  items: CustomTemplateItem[];
  reviewStatus: "draft" | "reviewed";
  needsReview: boolean;
  reviewedBy: string | null;
  reviewedAt: string | null;
};

export type PresentedCustomTemplate = CustomTemplateRecord & {
  isDraft: boolean;
  statusBadge: string;
};

const ALLOWED_CUSTOMS = new Set<string>(CUSTOM_KEYS);

/** Memastikan maksimal 2 adat unik yang sah (D-023 / Phase 2.2). */
export function validateCustomsSelection(raw: readonly string[]):
  | {
      ok: true;
      customs: CustomKey[];
    }
  | {
      ok: false;
      error: "invalid_key" | "too_many";
    } {
  const unique: CustomKey[] = [];
  for (const value of raw) {
    const clean = value.trim().toLowerCase();
    if (!clean) continue;
    if (!ALLOWED_CUSTOMS.has(clean)) return { ok: false, error: "invalid_key" };
    if (!unique.includes(clean as CustomKey)) {
      unique.push(clean as CustomKey);
    }
  }
  if (unique.length > 2) {
    return { ok: false, error: "too_many" };
  }
  return { ok: true, customs: unique };
}

/**
 * Menjamin setiap template berstatus `draft` atau `needsReview = true` SELALU
 * membawa badge "Draf — belum direviu" dan disclaimer verifikasi (D-023).
 */
export function presentCustomTemplate(record: CustomTemplateRecord): PresentedCustomTemplate {
  const isDraft = record.reviewStatus !== "reviewed" || record.needsReview;
  return {
    ...record,
    isDraft,
    statusBadge: isDraft
      ? "Draf — belum direviu"
      : `Direviu oleh ${record.reviewedBy ?? "Tim Reviewer Adat"}`,
    disclaimer:
      record.disclaimer.trim() ||
      "Panduan ini bersifat referensi umum. Verifikasi ulang detail adat bersama pemuka adat/keluarga serta cek syarat dokumen terbaru ke KUA atau Dinas Dukcapil setempat.",
  };
}
