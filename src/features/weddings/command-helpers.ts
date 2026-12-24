import { canView, type AccessContext } from "@/features/members/access";
import type { ModuleKey } from "@/features/members/schema";

export type AccessGuarded = {
  requiredModules?: readonly ModuleKey[];
};

export type CommandResultGroup = "Tamu" | "Vendor" | "Checklist" | "Anggaran";

export type LiveSearchResult = {
  id: string;
  href: string;
  label: string;
  subtitle?: string;
  group: CommandResultGroup;
};

/** Menyaring item navigasi/perintah sesuai izin modul kolaborator (selaras dengan RLS). */
export function filterByAccess<T extends AccessGuarded>(
  items: readonly T[],
  context: AccessContext | null,
): T[] {
  return items.filter((item) => {
    if (!item.requiredModules || item.requiredModules.length === 0) return true;
    if (!context) return false;
    return item.requiredModules.every((moduleKey) => canView(context, moduleKey));
  });
}

/** Membersihkan query pencarian agar aman untuk `.ilike()` PostgREST (tanpa wildcard/sintaks). */
export function sanitizeSearchQuery(raw: string): string {
  return raw
    .replace(/[%_\\,()"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

/** Menggeser indeks item aktif secara melingkar untuk navigasi ArrowUp/ArrowDown. */
export function stepActiveIndex(current: number, delta: 1 | -1, total: number): number {
  if (total <= 0) return -1;
  if (current < 0 || current >= total) return delta > 0 ? 0 : total - 1;
  return (current + delta + total) % total;
}
