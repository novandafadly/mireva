import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, Radio } from "lucide-react";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: "Status Layanan & Protokol Hari-H",
};

export default function ServiceStatusPage() {
  return (
    <>
      <header className="flex h-16 items-center justify-between bg-nav px-4 md:px-10">
        <Link
          href="/"
          className="font-heading text-[1.375rem] leading-none font-extrabold text-white"
        >
          {brand.name}
        </Link>
        <Link href="/masuk" className="flex min-h-11 items-center px-3 font-semibold text-white">
          Masuk
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-12 md:px-8">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl font-extrabold">Status Layanan &amp; Hari-H</h1>
          <p className="text-muted-foreground">
            Informasi kesiapan sistem {brand.name} serta panduan darurat untuk acara yang sedang
            berlangsung.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card">
            <CheckCircle2 className="size-5 text-brand-text" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold">Aplikasi Web</h2>
            <p className="text-sm text-muted-foreground">
              Endpoint kesehatan tersedia di /api/health.
            </p>
          </div>
          <div className="flex flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card">
            <ShieldCheck className="size-5 text-brand-text" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold">Basis Data &amp; Auth</h2>
            <p className="text-sm text-muted-foreground">
              Cek kesiapan langsung di /api/health/ready.
            </p>
          </div>
          <div className="flex flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card">
            <Radio className="size-5 text-brand-text" aria-hidden="true" />
            <h2 className="font-heading text-base font-extrabold">Mode Crew Offline</h2>
            <p className="text-sm text-muted-foreground">
              Check-in tetap berjalan lokal di perangkat walau jaringan venue terputus.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="font-heading text-xl font-extrabold">Kanal Darurat Hari-H</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Bila panitia mengalami kendala jaringan saat acara berlangsung:
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              <strong>Jangan refresh/hapus cache browser crew</strong> — antrean check-in tetap aman
              di penyimpanan lokal ponsel dan akan tersinkron otomatis saat sinyal pulih.
            </li>
            <li>
              <strong>Gunakan cadangan PDF Daftar Tamu Alfabetis</strong> yang dicetak dari menu
              Hari-H &rarr; Kesiapan H-1 sebagai pencatatan sementara.
            </li>
            <li>
              <strong>Freeze deploy H-1:</strong> pembaruan sistem ditahan pada akhir pekan acara
              utama agar sesi check-in tetap stabil.
            </li>
          </ol>
        </section>
      </main>
    </>
  );
}
