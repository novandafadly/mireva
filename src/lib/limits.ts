/**
 * Batas atas isian uang dan jumlah orang. Sama dengan constraint di migrasi
 * 20261129000200_budget_limits.sql (dijaga tes), supaya semua penjumlahan
 * tetap di dalam integer aman JavaScript.
 */
export const MAX_AMOUNT = 1_000_000_000_000;
export const MAX_UNIT_PRICE = 100_000_000;
export const MAX_PAX = 20_000;
