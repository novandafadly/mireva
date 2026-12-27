import type { ModuleKey } from "./schema";

/**
 * Modul yang hasilnya bergantung pada izin modul lain. Tanpa izin Tamu, anggota Hari H hanya
 * melihat angka tanpa nama dan PDF daftar tamu ditolak, jadi formulir izin menjelaskannya.
 */
export function permissionHintKey(key: ModuleKey): "eventDayNeedsGuests" | null {
  return key === "event_day" ? "eventDayNeedsGuests" : null;
}
