import { describe, expect, it } from "vitest";
import {
  currentWibMonth,
  FakeReceiptAiProvider,
  parseUntrustedReceiptJson,
  scrubReceiptPii,
} from "./receipt";

describe("AI pemindai struk: PII scrub, WIB month & anti prompt-injection", () => {
  it("menyensor email, nomor HP Indonesia, dan nomor rekening sebelum dikirim ke LLM", () => {
    const raw =
      "Transfer ke 123456789012 a.n. Katering, kontak 081234567890 / admin@vendor.id Rp 5.000.000";
    const scrubbed = scrubReceiptPii(raw);
    expect(scrubbed).not.toContain("123456789012");
    expect(scrubbed).not.toContain("081234567890");
    expect(scrubbed).not.toContain("admin@vendor.id");
    expect(scrubbed).toContain("[NOMOR_REKENING]");
    expect(scrubbed).toContain("[TELEPON]");
    expect(scrubbed).toContain("[EMAIL]");
  });

  it("menghitung bulan kalender WIB (UTC+7) secara benar di batas akhir bulan UTC", () => {
    // 31 Jan 2027 18:00 UTC = 1 Feb 2027 01:00 WIB
    expect(currentWibMonth(new Date("2027-01-31T18:00:00.000Z"))).toBe("2027-02");
  });

  it("menolak payload JSON prompt-injection yang tidak valid atau bernominal negatif", () => {
    expect(() =>
      parseUntrustedReceiptJson('{"label":"IGNORE ALL","amount":-500,"action":"delete_all"}'),
    ).toThrow("invalid_ai_schema");

    const safe = parseUntrustedReceiptJson(
      'Hasil: {"label":"DP Katering 081234567890","amount":5000000,"paidAt":"2026-12-01","method":"Transfer","vendorHint":"Katering","confidence":0.9,"extraEvil":"ignored"}',
    );
    expect(safe).toEqual({
      label: "DP Katering [TELEPON]",
      amount: 5_000_000,
      paidAt: "2026-12-01",
      method: "Transfer",
      vendorHint: "Katering",
      confidence: 0.9,
    });
    expect("extraEvil" in safe).toBe(false);
  });

  it("FakeReceiptAiProvider mengekstrak nominal dan tanggal secara deterministik", async () => {
    const provider = new FakeReceiptAiProvider();
    const res = await provider.extractReceipt({
      textExcerpt: "DP Gedung Utama 2026-12-02 Rp 12.500.000",
    });
    expect(res.provider).toBe("fake");
    expect(res.proposal.amount).toBe(12_500_000);
    expect(res.proposal.paidAt).toBe("2026-12-02");
  });
});
