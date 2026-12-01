import { describe, expect, it } from "vitest";
import { INVITATION_TEMPLATE_LIST } from "@/invitation/templates";
import {
  buildWaShareUrl,
  defaultInvitationSections,
  invitationSectionSchema,
  invitationSlugSchema,
  publicRsvpPayloadSchema,
  RESERVED_SLUGS,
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
  });
});
