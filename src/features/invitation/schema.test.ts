import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  INVITATION_TEMPLATE_LIST,
  isPremiumTemplate,
  PREMIUM_TEMPLATE_KEYS,
  TEMPLATE_KEYS,
} from "@/invitation/templates";
import {
  buildWaShareUrl,
  DEFAULT_WA_FOLLOWUP_TEMPLATE,
  DEFAULT_WA_TEMPLATE,
  defaultInvitationSections,
  formatWaMessage,
  greetingFor,
  invitationConfigSchema,
  invitationSectionSchema,
  invitationSlugSchema,
  moveSection,
  publicRsvpPayloadSchema,
  RESERVED_SLUGS,
  visibleSections,
} from "./schema";

describe("template undangan orisinal", () => {
  it("menyediakan minimal 5 template unik", () => {
    expect(INVITATION_TEMPLATE_LIST.length).toBeGreaterThanOrEqual(5);
    const keys = new Set(INVITATION_TEMPLATE_LIST.map((t) => t.key));
    expect(keys.size).toBe(INVITATION_TEMPLATE_LIST.length);
  });
});

describe("invitationSlugSchema", () => {
  it("menerima slug valid 3-40 karakter huruf kecil, angka, dan tanda hubung", () => {
    expect(invitationSlugSchema.safeParse("rina-budi-2027").success).toBe(true);
    expect(invitationSlugSchema.safeParse("abc").success).toBe(true);
  });

  it.each(["ab", "-rina", "rina-", "rina_budi", "admin", "api", "crew", "u", "privasi"])(
    "menolak slug tidak sah atau reserved: %s",
    (slug) => {
      expect(invitationSlugSchema.safeParse(slug).success).toBe(false);
    },
  );

  it("memuat slug sistem penting di RESERVED_SLUGS", () => {
    expect(RESERVED_SLUGS.has("admin")).toBe(true);
    expect(RESERVED_SLUGS.has("crew")).toBe(true);
    expect(RESERVED_SLUGS.has("undangan")).toBe(true);
  });
});

describe("validasi blok undangan (Zod per tipe)", () => {
  it("bagian default lulus validasi semua blok", () => {
    const sections = defaultInvitationSections("Rina", "Budi");
    for (const section of sections) {
      expect(invitationSectionSchema.safeParse(section).success).toBe(true);
    }
  });

  it("menolak URL javascript: pada blok amplop digital / hero", () => {
    expect(
      invitationSectionSchema.safeParse({
        id: "hero",
        type: "hero",
        visible: true,
        data: { headline: "A", subheadline: "B", coverImageUrl: "javascript:alert(1)" },
      }).success,
    ).toBe(false);

    expect(
      invitationSectionSchema.safeParse({
        id: "envelope",
        type: "envelope",
        visible: true,
        data: {
          title: "Tanda Kasih",
          note: "",
          bankAccounts: [],
          qrisImageUrl: "javascript:alert(1)",
        },
      }).success,
    ).toBe(false);
  });
});

describe("publicRsvpPayloadSchema & buildWaShareUrl", () => {
  it("memvalidasi payload RSVP publik", () => {
    const parsed = publicRsvpPayloadSchema.safeParse({
      token: "a".repeat(22),
      responses: [
        {
          eventSessionId: "11111111-1111-4111-8111-111111111111",
          status: "attending",
          paxCount: 2,
        },
      ],
      displayName: "Pak Budi",
      message: "Selamat menempuh hidup baru!",
    });
    expect(parsed.success).toBe(true);
  });

  it("membentuk tautan wa.me dengan nomor +62 tanpa '+' dan placeholder terisi", () => {
    const url = buildWaShareUrl(
      "+6281234567890",
      "Halo {nama}, undangan: {link}",
      "Budi",
      "https://example.com/u/rina-budi?to=tok123",
    );
    expect(url).toContain("https://wa.me/6281234567890?text=");
    expect(decodeURIComponent(url)).toContain(
      "Halo Budi, undangan: https://example.com/u/rina-budi?to=tok123",
    );

    const richUrl = buildWaShareUrl(
      "+6281234567890",
      "Halo {nama} ({kuota}) — {sesi}, {tanggal} di {lokasi}. Link: {link}",
      "Budi",
      "https://example.test/u/rina-budi?to=tok123",
      {
        sesi: "Akad & Resepsi",
        tanggal: "12 Jun 2027 · 08.00 WIB",
        lokasi: "Pendopo Bandung",
        kuota: "2 orang",
      },
    );
    expect(decodeURIComponent(richUrl)).toContain(
      "Halo Budi (2 orang) — Akad & Resepsi, 12 Jun 2027 · 08.00 WIB di Pendopo Bandung. Link: https://example.test/u/rina-budi?to=tok123",
    );
  });
});

describe("susunan blok undangan", () => {
  const base = () => ({
    slug: "rina-budi",
    templateKey: "kertas-klasik" as const,
    status: "draft" as const,
    sections: defaultInvitationSections("Rina", "Budi"),
  });

  it("menerima urutan blok apa pun selama tiap tipe tepat satu", () => {
    const sections = [...base().sections].reverse();
    expect(invitationConfigSchema.safeParse({ ...base(), sections }).success).toBe(true);
  });

  it("menolak blok ganda, blok hilang, id ganda, dan blok tak dikenal", () => {
    const sections = base().sections;
    expect(
      invitationConfigSchema.safeParse({ ...base(), sections: [...sections, sections[0]] }).success,
    ).toBe(false);
    expect(
      invitationConfigSchema.safeParse({ ...base(), sections: sections.slice(1) }).success,
    ).toBe(false);
    const dupId = sections.map((s, i) => (i === 1 ? { ...s, id: sections[0]!.id } : s));
    expect(invitationConfigSchema.safeParse({ ...base(), sections: dupId }).success).toBe(false);
    const unknown = [...sections.slice(1), { id: "x", type: "script", visible: true, data: {} }];
    expect(invitationConfigSchema.safeParse({ ...base(), sections: unknown }).success).toBe(false);
  });

  it("moveSection menukar posisi dan menjaga batas", () => {
    const sections = defaultInvitationSections("Rina", "Budi");
    const moved = moveSection(sections, "couple", -1);
    expect(moved.map((s) => s.id).slice(0, 2)).toEqual(["couple", "hero"]);
    expect(moveSection(sections, "hero", -1)).toBe(sections);
    expect(moveSection(sections, "messages", 1)).toBe(sections);
    expect(moveSection(sections, "tidak-ada", 1)).toBe(sections);
  });

  it("visibleSections membuang blok tersembunyi", () => {
    const sections = defaultInvitationSections("Rina", "Budi");
    const ids = visibleSections(sections).map((s) => s.id);
    expect(ids).not.toContain("envelope");
    expect(ids).toContain("hero");
  });
});

describe("template premium", () => {
  it("hanya template yang dikenal bisa premium dan minimal satu template gratis", () => {
    for (const key of PREMIUM_TEMPLATE_KEYS) expect(TEMPLATE_KEYS).toContain(key);
    expect(TEMPLATE_KEYS.some((key) => !isPremiumTemplate(key))).toBe(true);
    expect(isPremiumTemplate("kertas-klasik")).toBe(false);
    expect(isPremiumTemplate("adat-anggun")).toBe(true);
    expect(isPremiumTemplate("tidak-ada")).toBe(false);
  });

  it("daftar premium sama dengan trigger invitations_premium_guard di database", () => {
    const sql = readFileSync(
      "supabase/migrations/20261221000100_add_sinema_hangat_template.sql",
      "utf8",
    );
    const match = /new\.template_key in \(([^)]*)\)/.exec(sql);
    const keys = [...(match?.[1] ?? "").matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect([...keys].sort()).toEqual([...PREMIUM_TEMPLATE_KEYS].sort());
  });
});

describe("pesan WhatsApp bawaan", () => {
  const link = "https://example.test/u/rina-dimas?to=tok";
  const full = {
    mempelai: "Rina & Dimas",
    tanggal: "Sabtu, 3 Okt 2026",
    lokasi: "Gedung Serbaguna",
    sesi: "Akad & Resepsi",
    kuota: "2 orang",
  };

  it("menyebut nama mempelai, tanggal, dan lokasi", () => {
    const text = formatWaMessage(DEFAULT_WA_TEMPLATE, "Budi", link, full);
    expect(text).toContain("Bapak/Ibu/Saudara/i Budi");
    expect(text).toContain("pernikahan Rina & Dimas pada Sabtu, 3 Okt 2026 di Gedung Serbaguna.");
    expect(text).toContain(link);
  });

  it("membuang bagian yang kosong tanpa kata pengisi", () => {
    const text = formatWaMessage(DEFAULT_WA_TEMPLATE, "Budi", link, { mempelai: "Rina & Dimas" });
    expect(text).toContain("ke pernikahan Rina & Dimas. Informasi");
    expect(text).not.toMatch(/jadwal di undangan|lokasi di undangan|\[\[|\]\]|\{/);
    const bare = formatWaMessage(DEFAULT_WA_TEMPLATE, "Budi", link);
    expect(bare).toContain("ke pernikahan. Informasi");
  });

  it("pengingat RSVP juga membuang bagian kosong", () => {
    const text = formatWaMessage(DEFAULT_WA_FOLLOWUP_TEMPLATE, "Budi", link, {
      mempelai: "Rina & Dimas",
      tanggal: "Sabtu, 3 Okt 2026",
    });
    expect(text).toContain("untuk pernikahan Rina & Dimas pada Sabtu, 3 Okt 2026. Mohon");
    expect(text).not.toMatch(/acara kami|sesuai undangan|\(\)|undangan berlaku/i);
    const withQuota = formatWaMessage(DEFAULT_WA_FOLLOWUP_TEMPLATE, "Budi", link, full);
    expect(withQuota).toContain("(Akad & Resepsi)");
    expect(withQuota).toContain("Undangan berlaku untuk 2 orang.");
  });

  it("sapaan tidak dobel bila nama sudah diawali sebutan hormat", () => {
    for (const name of ["Bapak Budi", "Ibu Sari", "Keluarga Wijaya", "Dr. Andi", "Pak Joko"]) {
      const text = formatWaMessage(DEFAULT_WA_TEMPLATE, name, link);
      expect(text.startsWith(`Halo ${name},`), name).toBe(true);
    }
    expect(greetingFor("Budi")).toBe("Bapak/Ibu/Saudara/i Budi");
    expect(greetingFor("Bambang")).toBe("Bapak/Ibu/Saudara/i Bambang");
  });

  it("teks lama yang tersimpan tidak berubah, kecuali sapaan dobel", () => {
    const legacy = "Halo Bapak/Ibu/Saudara/i {nama}, lokasi {lokasi}: {link}";
    expect(formatWaMessage(legacy, "Budi", link)).toBe(
      `Halo Bapak/Ibu/Saudara/i Budi, lokasi lokasi di undangan: ${link}`,
    );
    expect(formatWaMessage(legacy, "Ibu Sari", link)).toBe(
      `Halo Ibu Sari, lokasi lokasi di undangan: ${link}`,
    );
  });

  it("nilai tamu yang berisi placeholder tidak diproses ulang", () => {
    const text = formatWaMessage("Halo {nama}: {link}", "{link}[[x]]", link);
    expect(text).toBe(`Halo {link}[[x]]: ${link}`);
  });
});
