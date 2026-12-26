import { describe, expect, it } from "vitest";
import messages from "../../messages/id.json";

const privacy = messages.legal.privacy;
const collected = privacy.sections.collected.body.toLowerCase();

describe("teks /privasi", () => {
  it("menyebut semua kategori data yang benar-benar dikumpulkan", () => {
    for (const term of ["rsvp", "ucapan", "foto", "nama pengunggah", "kado", "check-in", "audio"]) {
      expect(collected).toContain(term);
    }
  });

  it("tidak mengklaim foto struk disensor dan tidak mengarang kontak atau angka retensi", () => {
    expect(privacy.sections.ai.body).toContain("foto struk dikirim apa adanya");
    expect(privacy.sections.retention.body).not.toMatch(/\d+\s*(hari|bulan|tahun)/i);
    const all = JSON.stringify(privacy);
    expect(all).not.toMatch(/[\w.-]+@[\w-]+\.[a-z]{2,}/i);
  });

  it("kontak memakai kalimat netral bila belum diatur", () => {
    expect(privacy.contact.unset).toMatch(/akan dicantumkan/);
    expect(privacy.contact.set).toContain("{email}");
  });
});
