import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Panduan Cepat Crew Hari-H",
  robots: { index: false, follow: false },
};

const STEPS = [
  {
    num: "01",
    title: "Masuk dengan PIN & Simpan Daftar Tamu",
    body: "Buka tautan crew, masukkan nama perangkat (mis. Meja VIP 1) dan PIN 6 digit. Tunggu indikator sinkron selesai agar seluruh daftar tamu tersimpan lokal di ponsel.",
  },
  {
    num: "02",
    title: "Scan QR atau Cari Nama Tamu",
    body: "Gunakan menu Scan QR untuk tamu dengan undangan digital, atau menu Cari Nama (instan bahkan saat offline) bila tamu lupa membawa QR.",
  },
  {
    num: "03",
    title: "Catat Walk-in & Amplop/Kado",
    body: "Tamu dadakan dicatat lewat menu Tamu Baru (walk-in) tanpa terblokir batas kuota. Centang opsi amplop bila tamu menitipkan amplop fisik di meja penerima.",
  },
  {
    num: "04",
    title: "Tetap Jalan Saat Sinyal Hilang",
    body: "Check-in saat offline masuk ke antrean perangkat dengan ID unik. Begitu koneksi kembali, tekan Sinkron Sekarang — sistem otomatis mencegah duplikat antar perangkat.",
  },
];

async function CrewGuideContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-text uppercase">
            Mode Crew
          </p>
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em]">
            Panduan Singkat Hari H
          </h1>
        </div>
        <div className="flex gap-2">
          <Link href={`/crew/${token}/gladi`} className={buttonVariants({ variant: "outline" })}>
            Coba Mode Gladi
          </Link>
          <Link href={`/crew/${token}`} className={buttonVariants({ variant: "default" })}>
            Mulai Check-in
          </Link>
        </div>
      </header>

      <figure className="rounded-3xl border border-border bg-card p-5 shadow-card">
        <svg
          role="img"
          aria-label="Alur check-in crew: Scan QR, Antrean Offline, Sinkron ke Dasbor Owner"
          viewBox="0 0 600 130"
          className="h-auto w-full"
          fill="none"
        >
          <rect
            x="10"
            y="20"
            width="165"
            height="90"
            rx="14"
            stroke="var(--nav)"
            strokeWidth="2"
          />
          <text x="92" y="58" textAnchor="middle" fill="var(--nav)" fontSize="14" fontWeight="700">
            1. Scan QR / Cari
          </text>
          <text x="92" y="80" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">
            Kamera atau ketik nama
          </text>

          <path d="M185 65 H215" stroke="var(--nav)" strokeWidth="2" />
          <path d="M208 59 L216 65 L208 71" stroke="var(--nav)" strokeWidth="2" />

          <rect
            x="220"
            y="20"
            width="165"
            height="90"
            rx="14"
            stroke="var(--nav)"
            strokeWidth="2"
          />
          <text x="302" y="58" textAnchor="middle" fill="var(--nav)" fontSize="14" fontWeight="700">
            2. Antrean Lokal
          </text>
          <text x="302" y="80" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">
            Aman offline (IndexedDB)
          </text>

          <path d="M395 65 H425" stroke="var(--nav)" strokeWidth="2" />
          <path d="M418 59 L426 65 L418 71" stroke="var(--nav)" strokeWidth="2" />

          <rect x="430" y="20" width="160" height="90" rx="14" fill="var(--nav)" />
          <text
            x="510"
            y="58"
            textAnchor="middle"
            fill="var(--nav-text)"
            fontSize="14"
            fontWeight="700"
          >
            3. Dasbor Live
          </text>
          <text x="510" y="80" textAnchor="middle" fill="var(--nav-label)" fontSize="11">
            Anti-duplikat &amp; Realtime
          </text>
        </svg>
      </figure>

      <ol className="grid gap-4 sm:grid-cols-2">
        {STEPS.map((step) => (
          <li
            key={step.num}
            className="flex flex-col gap-1.5 rounded-3xl border border-border bg-card p-5 shadow-card"
          >
            <span className="font-mono text-xs font-semibold text-brand-text">
              LANGKAH {step.num}
            </span>
            <h2 className="font-heading text-2xl leading-tight font-normal">{step.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}

export default function CrewGuidePage({ params }: PageProps<"/crew/[token]/panduan">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <CrewGuideContent params={params} />
    </Suspense>
  );
}
