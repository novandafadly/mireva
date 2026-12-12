# Runbook: Billing, Midtrans, dan Paywall

Berlaku untuk Phase 3 / M-23b (issue #29, DG-07, D-035).

## Arsitektur singkat

- Klien tidak pernah menulis `weddings.plan` atau `weddings.limits` (dijaga `weddings_guard`).
- Pembelian: Server Action `startCheckout` memanggil `rpc_create_order` (sesi user, hanya owner). Harga selalu dari `plans.price_idr` / `addon_catalog`, bukan dari klien. Lalu Snap Midtrans dibuat dan pembeli diarahkan ke `payment_url`.
- Pelunasan hanya lewat webhook `POST /api/webhooks/payment`: signature SHA-512 diverifikasi, lalu `rpc_apply_payment_event` (service_role) bekerja dalam satu transaksi: idempoten (`payment_events.event_key` unik), menolak regresi status, mencocokkan nominal, menghitung ulang `plan` dan `limits`, menulis `audit_logs`.
- Add-on: `addons` + `addon_catalog`; `limits` = limit paket + add-on yang order-nya `paid`. Refund mencabut keduanya.

## Mengaktifkan penjualan (dilakukan pemilik, bukan agen)

1. Daftar Midtrans (akun Individu: KTP + NPWP), ambil **Server Key sandbox**.
2. Di server (bukan di repo) set: `PAYMENT_PROVIDER=midtrans`, `MIDTRANS_SERVER_KEY=...`, `MIDTRANS_IS_PRODUCTION=false`.
3. Di dashboard Midtrans isi Payment Notification URL: `https://<domain>/api/webhooks/payment`.
4. Uji di sandbox: upgrade wedding berpaket `free`, bayar via simulator, pastikan `orders.status='paid'`, `weddings.plan='paid'`, dan `audit_logs` berisi `billing.applied`.
5. Setelah sandbox lulus dan kebijakan refund/pajak ditinjau (Gate G3), ganti ke kunci produksi dan `MIDTRANS_IS_PRODUCTION=true`.

## Saklar paywall

Default **mati**: wedding baru tetap berpaket `beta`. Untuk peluncuran komersial (wedding baru mulai `free`):

```sql
update private.platform_settings set value = 'true' where key = 'paywall_enabled';
```

Wedding `beta` yang sudah ada tidak berubah (grandfathering, DG-07). Harga paket dan add-on adalah placeholder; ubah lewat `update public.plans set price_idr = ... where key = 'paid'` dan `update public.addon_catalog ...` sebelum G3.

## Insiden

| Gejala                              | Tindakan                                                                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pembeli sudah bayar, paket belum naik | Cek `payment_events` untuk `provider_order_id`. `unknown_order`/`amount_mismatch` = periksa order dan nominal. Jika event tidak ada, kirim ulang notifikasi dari dashboard Midtrans. |
| Webhook 401                         | Server Key salah/berbeda lingkungan (sandbox vs produksi).                                                                                              |
| Webhook 503                         | `PAYMENT_PROVIDER`/`MIDTRANS_SERVER_KEY` belum diset.                                                                                                   |
| Refund                              | Proses di dashboard Midtrans; notifikasi `refund` menurunkan order ke `refunded` dan paket kembali `free`. Refund parsial tidak diproses otomatis.      |
