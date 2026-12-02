import { describe, expect, it } from "vitest";
import { presentCustomTemplate, validateCustomsSelection } from "./render";

describe("template adat & review guard (D-023)", () => {
  it("membatasi pilihan adat maksimal 2 dan menolak kunci adat tidak dikenal", () => {
    expect(validateCustomsSelection(["jawa", "sunda"])).toEqual({
      ok: true,
      customs: ["jawa", "sunda"],
    });
    expect(validateCustomsSelection(["jawa", "jawa"])).toEqual({
      ok: true,
      customs: ["jawa"],
    });
    expect(validateCustomsSelection(["jawa", "sunda", "minang"])).toEqual({
      ok: false,
      error: "too_many",
    });
    expect(validateCustomsSelection(["asing"])).toEqual({
      ok: false,
      error: "invalid_key",
    });
  });

  it("selalu menampilkan badge draf dan disclaimer untuk konten yang belum direviu", () => {
    const presented = presentCustomTemplate({
      customKey: "sunda",
      title: "Adat Sunda",
      summary: "Ringkasan",
      disclaimer: "",
      items: [],
      reviewStatus: "draft",
      needsReview: true,
      reviewedBy: null,
      reviewedAt: null,
    });

    expect(presented.isDraft).toBe(true);
    expect(presented.statusBadge).toContain("Draf");
    expect(presented.disclaimer).toContain("KUA");

    const reviewed = presentCustomTemplate({
      customKey: "jawa",
      title: "Adat Jawa",
      summary: "Ringkasan",
      disclaimer: "Verifikasi ke instansi setempat.",
      items: [],
      reviewStatus: "reviewed",
      needsReview: false,
      reviewedBy: "Ibu Kartini",
      reviewedAt: "2026-12-02T00:00:00Z",
    });
    expect(reviewed.isDraft).toBe(false);
    expect(reviewed.statusBadge).toContain("Ibu Kartini");
  });
});
