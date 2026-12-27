import "server-only";
import { parseSections, visibleSections } from "@/features/invitation/schema";
import { assertOk } from "@/lib/supabase/assert-ok";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { RegistryMode } from "./schema";

export type OwnerRegistryClaim = {
  id: string;
  itemId: string;
  claimerName: string;
  claimerContact: string;
  amount: number | null;
  note: string;
  isAnonymous: boolean;
  status: "pending" | "confirmed" | "cancelled" | "expired";
  expiresAt: string;
  confirmedAt: string | null;
  giftId: string | null;
  createdAt: string;
};

export type OwnerRegistryItem = {
  id: string;
  title: string;
  description: string;
  mode: RegistryMode;
  targetAmount: number | null;
  externalUrl: string;
  isActive: boolean;
  claimedAmount: number;
  activeClaimCount: number;
  claims: OwnerRegistryClaim[];
};

export type PublicRegistryItem = {
  id: string;
  title: string;
  description: string;
  mode: RegistryMode;
  targetAmount: number | null;
  externalUrl: string;
  claimedAmount: number;
  remainingAmount: number | null;
  isFullyClaimed: boolean;
};

export type PublicRegistryGiftInfo = {
  accounts: { bankName: string; accountNumber: string; accountHolder: string }[];
  qrisImageUrl: string;
  note: string;
};

export type PublicRegistryViewData = {
  weddingId: string;
  slug: string;
  weddingName: string;
  templateKey: string;
  theme: unknown;
  giftInfo: PublicRegistryGiftInfo;
  items: PublicRegistryItem[];
};

export async function getOwnerRegistryData(weddingId: string): Promise<{
  slug: string | null;
  items: OwnerRegistryItem[];
}> {
  const supabase = await createClient();
  const [invRes, itemsRes, claimsRes] = await Promise.all([
    supabase.from("invitations").select("slug, status").eq("wedding_id", weddingId).maybeSingle(),
    supabase
      .from("registry_items")
      .select("id, title, description, mode, target_amount, external_url, is_active, sort_order")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("registry_claims")
      .select(
        "id, item_id, claimer_name, claimer_contact, amount, note, is_anonymous, status, expires_at, confirmed_at, gift_id, created_at",
      )
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false }),
  ]);

  assertOk(invRes, "undangan");
  assertOk(itemsRes, "daftar hadiah");
  assertOk(claimsRes, "klaim hadiah");

  const nowMs = Date.now();
  const claimsByItem = new Map<string, OwnerRegistryClaim[]>();
  for (const row of claimsRes.data ?? []) {
    const claim: OwnerRegistryClaim = {
      id: row.id,
      itemId: row.item_id,
      claimerName: row.claimer_name,
      claimerContact: row.claimer_contact,
      amount: row.amount,
      note: row.note,
      isAnonymous: row.is_anonymous,
      status: row.status as OwnerRegistryClaim["status"],
      expiresAt: row.expires_at,
      confirmedAt: row.confirmed_at,
      giftId: row.gift_id,
      createdAt: row.created_at,
    };
    const list = claimsByItem.get(claim.itemId) ?? [];
    list.push(claim);
    claimsByItem.set(claim.itemId, list);
  }

  const items: OwnerRegistryItem[] = (itemsRes.data ?? []).map((item) => {
    const claims = claimsByItem.get(item.id) ?? [];
    const activeClaims = claims.filter(
      (c) =>
        c.status === "confirmed" || (c.status === "pending" && Date.parse(c.expiresAt) > nowMs),
    );
    const claimedAmount = activeClaims.reduce((sum, c) => sum + (c.amount ?? 0), 0);
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      mode: item.mode as RegistryMode,
      targetAmount: item.target_amount,
      externalUrl: item.external_url,
      isActive: item.is_active,
      claimedAmount,
      activeClaimCount: activeClaims.length,
      claims,
    };
  });

  return {
    slug: invRes.data?.status === "published" ? invRes.data.slug : null,
    items,
  };
}

export async function getPublicRegistryBySlug(
  slug: string,
): Promise<PublicRegistryViewData | null> {
  const service = createServiceClient();
  const normalizedSlug = slug.trim().toLowerCase();

  const { data: inv } = await service
    .from("invitations")
    .select(
      "wedding_id, slug, status, template_key, theme, sections, weddings (display_name, partner_a_name, partner_b_name, status)",
    )
    .eq("slug", normalizedSlug)
    .eq("status", "published")
    .maybeSingle();

  if (!inv) return null;
  const wedding = Array.isArray(inv.weddings) ? inv.weddings[0] : inv.weddings;
  if (!wedding || wedding.status !== "active") return null;

  // Hanya baca rekening/QRIS bila blok envelope terlihat di undangan publik.
  const envelope = visibleSections(
    parseSections(inv.sections, wedding.partner_a_name ?? "", wedding.partner_b_name ?? ""),
  ).find((section) => section.type === "envelope");
  const giftInfo: PublicRegistryGiftInfo =
    envelope && envelope.type === "envelope"
      ? {
          accounts: envelope.data.bankAccounts,
          qrisImageUrl: envelope.data.qrisImageUrl,
          note: envelope.data.note,
        }
      : { accounts: [], qrisImageUrl: "", note: "" };

  const [itemsRes, claimsRes] = await Promise.all([
    service
      .from("registry_items")
      .select("id, title, description, mode, target_amount, external_url")
      .eq("wedding_id", inv.wedding_id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    service
      .from("registry_claims")
      .select("item_id, amount, status, expires_at")
      .eq("wedding_id", inv.wedding_id)
      .in("status", ["pending", "confirmed"]),
  ]);

  assertOk(itemsRes, "daftar hadiah");
  assertOk(claimsRes, "klaim hadiah");

  const nowMs = Date.now();
  const activeByItem = new Map<string, { count: number; sum: number }>();
  for (const row of claimsRes.data ?? []) {
    const active =
      row.status === "confirmed" ||
      (row.status === "pending" && Date.parse(row.expires_at) > nowMs);
    if (!active) continue;
    const cur = activeByItem.get(row.item_id) ?? { count: 0, sum: 0 };
    cur.count += 1;
    cur.sum += row.amount ?? 0;
    activeByItem.set(row.item_id, cur);
  }

  const items: PublicRegistryItem[] = (itemsRes.data ?? []).map((item) => {
    const mode = item.mode as RegistryMode;
    const stats = activeByItem.get(item.id) ?? { count: 0, sum: 0 };
    const remainingAmount =
      mode === "whole" || item.target_amount == null
        ? null
        : Math.max(0, item.target_amount - stats.sum);
    const isFullyClaimed =
      mode === "whole" ? stats.count > 0 : remainingAmount !== null && remainingAmount <= 0;

    return {
      id: item.id,
      title: item.title,
      description: item.description,
      mode,
      targetAmount: item.target_amount,
      externalUrl: item.external_url,
      claimedAmount: stats.sum,
      remainingAmount,
      isFullyClaimed,
    };
  });

  return {
    weddingId: inv.wedding_id,
    slug: inv.slug,
    weddingName: wedding.display_name,
    templateKey: inv.template_key ?? "kertas-klasik",
    theme: inv.theme ?? null,
    giftInfo,
    items,
  };
}
