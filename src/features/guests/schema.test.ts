import { describe, expect, it } from "vitest";
import {
  detectImportDuplicates,
  eventSessionSchema,
  guestGroupSchema,
  guestSchema,
  importGuestsBatchSchema,
} from "./schema";

const SESSION_A = "11111111-1111-4111-8111-111111111111";
const GROUP_A = "22222222-2222-4222-8222-222222222222";

describe("guestSchema", () => {
  it("menerima data tamu valid dengan field opsional", () => {
    const parsed = guestSchema.safeParse({
      name: "Budi Santoso",
      phone: "081234567890",
      groupId: GROUP_A,
      category: "vip",
      side: "groom",
      paxQuota: "2",
      notes: "Kursi depan",
      sessionIds: [SESSION_A],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.paxQuota).toBe(2);
      expect(parsed.data.groupId).toBe(GROUP_A);
      expect(parsed.data.phone).toBe("081234567890");
    }
  });

  it("mengubah phone dan groupId kosong menjadi null", () => {
    const parsed = guestSchema.safeParse({
      name: "Tamu Tanpa HP",
      phone: "   ",
      groupId: "",
      category: "regular",
      side: "both",
      paxQuota: "1",
      notes: "",
      sessionIds: [],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.phone).toBeNull();
      expect(parsed.data.groupId).toBeNull();
    }
  });

  it.each([
    ["nama kosong", { name: "   ", category: "regular", side: "both", paxQuota: "1" }],
    ["paxQuota 0", { name: "A", category: "regular", side: "both", paxQuota: "0" }],
    ["paxQuota 51", { name: "A", category: "regular", side: "both", paxQuota: "51" }],
    ["kategori tidak dikenal", { name: "A", category: "vvip", side: "both", paxQuota: "1" }],
    ["side tidak dikenal", { name: "A", category: "regular", side: "family", paxQuota: "1" }],
  ])("menolak %s", (_label, input) => {
    expect(guestSchema.safeParse(input).success).toBe(false);
  });
});

describe("guestGroupSchema", () => {
  it("menerima nama grup valid dan menolak kosong", () => {
    expect(guestGroupSchema.safeParse({ name: "Keluarga Besar" }).success).toBe(true);
    expect(guestGroupSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});

describe("eventSessionSchema", () => {
  it("menerima sesi acara dengan waktu valid dan menolak endsAt < startsAt", () => {
    const valid = eventSessionSchema.safeParse({
      kind: "akad",
      name: "Akad Nikah",
      startsAt: "2027-05-10T08:00",
      endsAt: "2027-05-10T10:00",
      venueName: "Masjid Al-Ikhlas",
      venueAddress: "Jl. Merdeka 10",
      mapsUrl: "https://maps.google.com/?q=-6.2,106.8",
    });
    expect(valid.success).toBe(true);

    const invalidRange = eventSessionSchema.safeParse({
      kind: "akad",
      name: "Akad Nikah",
      startsAt: "2027-05-10T11:00",
      endsAt: "2027-05-10T10:00",
      venueName: "",
      venueAddress: "",
      mapsUrl: "",
    });
    expect(invalidRange.success).toBe(false);

    const invalidUrl = eventSessionSchema.safeParse({
      kind: "resepsi",
      name: "Resepsi",
      startsAt: "",
      endsAt: "",
      venueName: "",
      venueAddress: "",
      mapsUrl: "javascript:alert(1)",
    });
    expect(invalidUrl.success).toBe(false);
  });
});

describe("detectImportDuplicates", () => {
  it("mendeteksi duplikat terhadap DB dan duplikat di dalam file", () => {
    const existing = [
      { nameNormalized: "budi santoso", phoneNormalized: "+6281234567890" },
      { nameNormalized: "siti aminah", phoneNormalized: null },
    ];
    const rows = [
      { name: "Budi  Santoso", phone: "0812-3456-7890" }, // cocok DB (nama + HP)
      { name: "Rani Putri", phone: "081900001111" }, // unik
      { name: "rani putri", phone: "+6281900001111" }, // duplikat dalam file
      { name: "Siti Aminah", phone: null }, // cocok DB (nama tanpa HP)
    ];

    const flags = detectImportDuplicates(rows, existing);
    expect(flags).toEqual(["in_db", null, "in_file", "in_db"]);
  });
});

describe("importGuestsBatchSchema", () => {
  it("menerima batch valid dan menolak batch kosong", () => {
    expect(
      importGuestsBatchSchema.safeParse({
        rows: [
          {
            name: "Tamu 1",
            phone: "08123456789",
            groupName: "Kantor",
            category: "regular",
            side: "groom",
            paxQuota: 2,
            notes: "",
          },
        ],
        sessionIds: [SESSION_A],
      }).success,
    ).toBe(true);

    expect(importGuestsBatchSchema.safeParse({ rows: [], sessionIds: [] }).success).toBe(false);
  });
});
