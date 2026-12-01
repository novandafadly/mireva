import "server-only";
import { listEntityAttachments } from "@/features/attachments/queries";
import type { Attachment } from "@/features/attachments/schema";
import { createClient } from "@/lib/supabase/server";
import type { VendorStatus } from "./schema";

export type VendorCategory = {
  id: string;
  name: string;
};

export type VendorOffer = {
  id: string;
  vendorId: string;
  packageName: string;
  price: number;
  inclusions: string;
  notes: string;
  isSelected: boolean;
};

export type Vendor = {
  id: string;
  categoryId: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  instagram: string;
  website: string;
  status: VendorStatus;
  notes: string;
  /** Penilaian pribadi owner/panitia modul vendor; tidak pernah diekspor ke tamu/crew. */
  rating: number | null;
};

export type LinkedBudgetItem = {
  id: string;
  categoryId: string;
  name: string;
  pricingMode: "fixed" | "per_pax";
  estimatedAmount: number;
  vendorId: string | null;
};

export type LinkedPayment = {
  id: string;
  budgetItemId: string;
  label: string;
  kind: "dp" | "termin" | "pelunasan" | "lainnya";
  amount: number;
  dueDate: string | null;
  status: "scheduled" | "paid" | "cancelled";
};

export type VendorsListData = {
  categories: VendorCategory[];
  vendors: Vendor[];
  offersByVendor: Map<string, VendorOffer[]>;
};

export type VendorDetailData = {
  vendor: Vendor;
  categories: VendorCategory[];
  offers: VendorOffer[];
  attachments: Attachment[];
  budgetItems: LinkedBudgetItem[];
  payments: LinkedPayment[];
};

function mapVendor(row: Record<string, unknown>): Vendor {
  return {
    id: row.id as string,
    categoryId: row.category_id as string,
    name: row.name as string,
    contactName: row.contact_name as string,
    phone: row.phone as string,
    email: row.email as string,
    instagram: row.instagram as string,
    website: row.website as string,
    status: row.status as VendorStatus,
    notes: row.notes as string,
    rating: row.rating === null ? null : Number(row.rating),
  };
}

function mapOffer(row: Record<string, unknown>): VendorOffer {
  return {
    id: row.id as string,
    vendorId: row.vendor_id as string,
    packageName: row.package_name as string,
    price: Number(row.price),
    inclusions: row.inclusions as string,
    notes: row.notes as string,
    isSelected: Boolean(row.is_selected),
  };
}

export async function getVendorsListData(weddingId: string): Promise<VendorsListData> {
  const supabase = await createClient();
  const [categories, vendors, offers] = await Promise.all([
    supabase
      .from("budget_categories")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("vendors")
      .select(
        "id, category_id, name, contact_name, phone, email, instagram, website, status, notes, rating",
      )
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: true }),
    supabase
      .from("vendor_offers")
      .select("id, vendor_id, package_name, price, inclusions, notes, is_selected")
      .eq("wedding_id", weddingId)
      .order("is_selected", { ascending: false })
      .order("price", { ascending: true }),
  ]);

  const failed = categories.error ?? vendors.error ?? offers.error;
  if (failed) throw new Error(`Gagal memuat vendor: ${failed.message}`);

  const offersByVendor = new Map<string, VendorOffer[]>();
  for (const row of offers.data ?? []) {
    const offer = mapOffer(row as Record<string, unknown>);
    const list = offersByVendor.get(offer.vendorId);
    if (list) list.push(offer);
    else offersByVendor.set(offer.vendorId, [offer]);
  }

  return {
    categories: (categories.data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
    })),
    vendors: (vendors.data ?? []).map((row) => mapVendor(row as Record<string, unknown>)),
    offersByVendor,
  };
}

export async function getVendorDetailData(
  weddingId: string,
  vendorId: string,
  includeBudget: boolean,
): Promise<VendorDetailData | null> {
  const supabase = await createClient();
  const [vendorRes, categoriesRes, offersRes, attachments] = await Promise.all([
    supabase
      .from("vendors")
      .select(
        "id, category_id, name, contact_name, phone, email, instagram, website, status, notes, rating",
      )
      .eq("wedding_id", weddingId)
      .eq("id", vendorId)
      .maybeSingle(),
    supabase
      .from("budget_categories")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("vendor_offers")
      .select("id, vendor_id, package_name, price, inclusions, notes, is_selected")
      .eq("wedding_id", weddingId)
      .eq("vendor_id", vendorId)
      .order("is_selected", { ascending: false })
      .order("price", { ascending: true }),
    listEntityAttachments(weddingId, "vendor", vendorId),
  ]);

  const failed = vendorRes.error ?? categoriesRes.error ?? offersRes.error;
  if (failed) throw new Error(`Gagal memuat detail vendor: ${failed.message}`);
  if (!vendorRes.data) return null;

  let budgetItems: LinkedBudgetItem[] = [];
  let payments: LinkedPayment[] = [];
  if (includeBudget) {
    const [itemsRes, paymentsRes] = await Promise.all([
      supabase
        .from("budget_items")
        .select("id, category_id, name, pricing_mode, estimated_amount, vendor_id")
        .eq("wedding_id", weddingId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("payments")
        .select("id, budget_item_id, label, kind, amount, due_date, status")
        .eq("wedding_id", weddingId)
        .eq("vendor_id", vendorId)
        .order("due_date", { ascending: true, nullsFirst: false }),
    ]);
    const budgetError = itemsRes.error ?? paymentsRes.error;
    if (budgetError) throw new Error(`Gagal memuat tautan anggaran: ${budgetError.message}`);
    budgetItems = (itemsRes.data ?? []).map((row) => ({
      id: row.id as string,
      categoryId: row.category_id as string,
      name: row.name as string,
      pricingMode: row.pricing_mode as LinkedBudgetItem["pricingMode"],
      estimatedAmount: Number(row.estimated_amount),
      vendorId: (row.vendor_id as string | null) ?? null,
    }));
    payments = (paymentsRes.data ?? []).map((row) => ({
      id: row.id as string,
      budgetItemId: row.budget_item_id as string,
      label: row.label as string,
      kind: row.kind as LinkedPayment["kind"],
      amount: Number(row.amount),
      dueDate: (row.due_date as string | null) ?? null,
      status: row.status as LinkedPayment["status"],
    }));
  }

  return {
    vendor: mapVendor(vendorRes.data as Record<string, unknown>),
    categories: (categoriesRes.data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
    })),
    offers: (offersRes.data ?? []).map((row) => mapOffer(row as Record<string, unknown>)),
    attachments,
    budgetItems,
    payments,
  };
}
