import "server-only";
import { DEFAULT_TIMEZONE, isWeddingTimezone, type WeddingTimezone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { permissionsSchema, type MemberRole, type Permissions } from "@/features/members/schema";

export type WeddingSummary = {
  id: string;
  displayName: string;
  dateStart: string | null;
  status: "active" | "archived";
  role: MemberRole;
  timezone: WeddingTimezone;
};

/** Wedding milik pengguna yang sedang login. RLS membatasi hasilnya. */
export async function listMyWeddings(userId: string): Promise<WeddingSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_members")
    .select("role, weddings (id, display_name, date_start, status, timezone)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Gagal memuat wedding: ${error.message}`);

  return (data ?? []).flatMap((row) => {
    const wedding = Array.isArray(row.weddings) ? row.weddings[0] : row.weddings;
    if (!wedding) return [];
    return [
      {
        id: wedding.id as string,
        displayName: wedding.display_name as string,
        dateStart: (wedding.date_start as string | null) ?? null,
        status: wedding.status as "active" | "archived",
        role: row.role as MemberRole,
        timezone: isWeddingTimezone(wedding.timezone as string)
          ? (wedding.timezone as WeddingTimezone)
          : DEFAULT_TIMEZONE,
      },
    ];
  });
}

export type WeddingContext = {
  id: string;
  displayName: string;
  status: "active" | "archived";
  /** Hanya untuk diteruskan ke `src/lib/entitlements.ts`. */
  entitlements: { limits: unknown };
  role: MemberRole;
  /** Izin per modul milik pengguna. Diabaikan untuk owner. */
  permissions: Permissions;
  /** Baris `wedding_members` milik pengguna di wedding ini. */
  memberId: string;
};

/** Wedding dan peran pengguna di dalamnya, atau null bila bukan anggota. */
export async function getWeddingContext(
  weddingId: string,
  userId: string,
): Promise<WeddingContext | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wedding_members")
    .select("id, role, permissions, weddings (id, display_name, status, limits)")
    .eq("wedding_id", weddingId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat wedding: ${error.message}`);
  if (!data) return null;

  const wedding = Array.isArray(data.weddings) ? data.weddings[0] : data.weddings;
  if (!wedding) return null;
  const { limits, ...rest } = wedding as {
    id: string;
    display_name: string;
    status: "active" | "archived";
    limits: unknown;
  };
  return {
    id: rest.id,
    displayName: rest.display_name,
    status: rest.status,
    entitlements: { limits },
    role: data.role as MemberRole,
    permissions: permissionsSchema.safeParse(data.permissions).data ?? {},
    memberId: data.id as string,
  };
}

export type WeddingDetails = {
  id: string;
  displayName: string;
  partnerA: string;
  partnerB: string;
  dateStart: string | null;
  dateEnd: string | null;
  dateIsFinal: boolean;
  city: string;
  timezone: WeddingTimezone;
  guestEstimate: number;
  totalBudget: number;
  status: "active" | "archived";
};

export async function getWeddingDetails(weddingId: string): Promise<WeddingDetails | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .select(
      "id, display_name, partner_a_name, partner_b_name, date_start, date_end, date_is_final, city, timezone, guest_estimate, total_budget, status",
    )
    .eq("id", weddingId)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat pengaturan wedding: ${error.message}`);
  if (!data) return null;

  return {
    id: data.id as string,
    displayName: data.display_name as string,
    partnerA: data.partner_a_name as string,
    partnerB: data.partner_b_name as string,
    dateStart: (data.date_start as string | null) ?? null,
    dateEnd: (data.date_end as string | null) ?? null,
    dateIsFinal: data.date_is_final as boolean,
    city: data.city as string,
    timezone: isWeddingTimezone(data.timezone as string)
      ? (data.timezone as WeddingTimezone)
      : DEFAULT_TIMEZONE,
    guestEstimate: Number(data.guest_estimate),
    totalBudget: Number(data.total_budget),
    status: data.status as "active" | "archived",
  };
}
