import { describe, expect, it } from "vitest";
import type { WeddingContext } from "@/features/weddings/queries";
import { MAX_AMOUNT } from "@/lib/limits";
import { canLinkVendorToBudget, linkOfferSchema, vendorOfferSchema, vendorSchema } from "./schema";

const CATEGORY_ID = "11111111-1111-4111-8111-111111111111";
const OFFER_ID = "22222222-2222-4222-8222-222222222222";
const BUDGET_ITEM_ID = "33333333-3333-4333-8333-333333333333";

function makeContext(
  role: WeddingContext["role"],
  permissions: WeddingContext["permissions"],
  status: WeddingContext["status"] = "active",
): Pick<WeddingContext, "role" | "permissions" | "status"> {
  return { status, role, permissions };
}

describe("vendorSchema", () => {
  const valid = {
    categoryId: CATEGORY_ID,
    name: "Katering Melati",
    contactName: "Bu Sari",
    phone: "081234567890",
    email: "sari@example.com",
    instagram: "@kateringmelati",
    website: "https://example.com/melati",
    status: "negotiation",
    notes: "Bisa test food minggu depan",
    rating: "4",
  };

  it("menerima data vendor lengkap dan mengonversi rating ke angka", () => {
    const parsed = vendorSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.rating).toBe(4);
      expect(parsed.data.email).toBe("sari@example.com");
    }
  });

  it("menerima field opsional kosong dan rating kosong menjadi null", () => {
    const parsed = vendorSchema.safeParse({
      categoryId: CATEGORY_ID,
      name: "Dekorasi Nusantara",
      contactName: "",
      phone: "",
      email: "",
      instagram: "",
      website: "",
      status: "survey",
      notes: "",
      rating: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.rating).toBeNull();
    }
  });

  it.each([
    ["nama kosong", { ...valid, name: "   " }],
    ["categoryId bukan uuid", { ...valid, categoryId: "bukan-uuid" }],
    ["status tidak dikenal", { ...valid, status: "booked" }],
    ["rating 0", { ...valid, rating: "0" }],
    ["rating 6", { ...valid, rating: "6" }],
    ["email tidak valid", { ...valid, email: "bukan-email" }],
    ["website skema javascript", { ...valid, website: "javascript:alert(1)" }],
  ])("menolak %s", (_label, input) => {
    expect(vendorSchema.safeParse(input).success).toBe(false);
  });
});

describe("vendorOfferSchema", () => {
  const valid = {
    packageName: "Paket 500 Pax",
    price: "45.000.000",
    inclusions: "Buffet utama + 3 gubukan",
    notes: "Termasuk dekorasi meja buffet",
  };

  it("menerima harga format Rupiah dan mengonversi ke angka", () => {
    const parsed = vendorOfferSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.price).toBe(45_000_000);
    }
  });

  it.each([
    ["nama paket kosong", { ...valid, packageName: "  " }],
    ["harga negatif", { ...valid, price: "-1000" }],
    ["harga melewati batas D-030", { ...valid, price: String(MAX_AMOUNT + 1) }],
    ["harga bukan angka", { ...valid, price: "gratis" }],
  ])("menolak %s", (_label, input) => {
    expect(vendorOfferSchema.safeParse(input).success).toBe(false);
  });
});

describe("linkOfferSchema", () => {
  it("menerima tautan ke item anggaran yang ada beserta jadwal pembayaran opsional", () => {
    const parsed = linkOfferSchema.safeParse({
      offerId: OFFER_ID,
      budgetItemId: BUDGET_ITEM_ID,
      updateEstimate: "on",
      dpAmount: "10.000.000",
      dpDueDate: "2027-01-15",
      terminAmount: "15.000.000",
      terminDueDate: "2027-02-15",
      pelunasanAmount: "20.000.000",
      pelunasanDueDate: "2027-03-01",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.updateEstimate).toBe(true);
      expect(parsed.data.payments).toHaveLength(3);
      expect(parsed.data.payments[0]).toEqual({
        kind: "dp",
        amount: 10_000_000,
        dueDate: "2027-01-15",
      });
    }
  });

  it("menerima pembuatan item anggaran baru (__new__) dengan nama", () => {
    const parsed = linkOfferSchema.safeParse({
      offerId: OFFER_ID,
      budgetItemId: "__new__",
      newItemName: "Katering Melati - Paket 500 Pax",
    });
    expect(parsed.success).toBe(true);
  });

  it("menolak __new__ tanpa newItemName", () => {
    const parsed = linkOfferSchema.safeParse({
      offerId: OFFER_ID,
      budgetItemId: "__new__",
      newItemName: "   ",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("canLinkVendorToBudget (RBAC ganda)", () => {
  it("mengizinkan owner aktif", () => {
    expect(canLinkVendorToBudget(makeContext("owner", {}))).toBe(true);
  });

  it("mengizinkan kolaborator dengan vendors:edit DAN budget:edit", () => {
    expect(
      canLinkVendorToBudget(makeContext("collaborator", { vendors: "edit", budget: "edit" })),
    ).toBe(true);
  });

  it("menolak kolaborator dengan hanya vendors:edit", () => {
    expect(canLinkVendorToBudget(makeContext("collaborator", { vendors: "edit" }))).toBe(false);
  });

  it("menolak kolaborator dengan vendors:edit dan budget:view", () => {
    expect(
      canLinkVendorToBudget(makeContext("collaborator", { vendors: "edit", budget: "view" })),
    ).toBe(false);
  });

  it("menolak pada wedding yang diarsipkan", () => {
    expect(canLinkVendorToBudget(makeContext("owner", {}, "archived"))).toBe(false);
  });
});
