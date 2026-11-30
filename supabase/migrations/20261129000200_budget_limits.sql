-- Modul 1.4: batas atas nominal dan jumlah orang. Aplikasi menghitung Rupiah
-- sebagai integer JavaScript (D-010). Tanpa batas, satu baris yang diisi lewat
-- API bisa membuat jumlahnya melewati 2^53 dan halaman anggaran gagal dibuka.
-- Angkanya sama dengan src/lib/limits.ts.

alter table public.weddings
  add constraint weddings_total_budget_max check (total_budget <= 1000000000000),
  add constraint weddings_guest_estimate_max check (guest_estimate <= 20000);

alter table public.budget_items
  add constraint budget_items_estimated_amount_max check (estimated_amount <= 1000000000000),
  add constraint budget_items_unit_price_max check (unit_price <= 100000000),
  add constraint budget_items_pax_manual_max check (pax_manual <= 20000);

alter table public.payments
  add constraint payments_amount_max check (amount <= 1000000000000);
