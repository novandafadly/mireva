-- Ikon kategori anggaran. Kunci ikon dipilih pengguna dari daftar di
-- src/features/budget/icons.ts. Kolom ini nullable: kategori tanpa ikon
-- memakai ikon bawaan dari template_key. Database hanya menjaga bentuk kunci
-- (huruf kecil, angka, tanda hubung); daftar kunci yang sah dijaga aplikasi
-- supaya menambah ikon tidak butuh migrasi.

alter table public.budget_categories
  add column icon text
    constraint budget_categories_icon_format
    check (icon is null or (length(icon) <= 40 and icon ~ '^[a-z0-9-]+$'));

-- Rollback: alter table public.budget_categories drop column icon;
