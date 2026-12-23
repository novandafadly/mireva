import type { Metadata } from "next";
import { CheckCircle2, Radio, ShieldCheck } from "lucide-react";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { brand } from "@/config/brand";
import { EditorialPageShell } from "@/features/landing/editorial-shell";

export const metadata: Metadata = {
  title: "Status Layanan & Protokol Hari-H",
};

const STATUS_CARDS = [
  {
    icon: CheckCircle2,
    title: "Aplikasi Web",
    body: "Endpoint kesehatan tersedia di /api/health.",
  },
  {
    icon: ShieldCheck,
    title: "Basis Data & Auth",
    body: "Cek kesiapan langsung di /api/health/ready.",
  },
  {
    icon: Radio,
    title: "Mode Crew Offline",
    body: "Check-in tetap berjalan lokal di perangkat walau jaringan venue terputus.",
  },
] as const;

export default function ServiceStatusPage() {
  return (
    <EditorialPageShell>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-5 py-14 md:px-8 md:py-20">
        <header className="max-w-xl">
          <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
            Kesiapan sistem
          </div>
          <h1
            className="lp-display mt-3 text-[2.25rem] leading-[1.08] font-normal text-balance md:text-[3rem]"
            style={{ color: "var(--lp-ink)" }}
          >
            Status Layanan &amp; Hari-H
          </h1>
          <p
            className="mt-4 text-[0.9375rem] leading-relaxed text-pretty"
            style={{ color: "var(--lp-ink-2)" }}
          >
            Informasi kesiapan sistem {brand.name} serta panduan darurat untuk acara yang sedang
            berlangsung.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          {STATUS_CARDS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="lp-card flex flex-col gap-3 rounded-3xl p-6">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--lp-lime)",
                  color: "var(--lp-lime-ink)",
                }}
                aria-hidden="true"
              >
                <Icon className="size-5" strokeWidth={1.8} />
              </span>
              <h2 className="text-base font-medium" style={{ color: "var(--lp-ink)" }}>
                {title}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--lp-ink-2)" }}>
                {body}
              </p>
            </div>
          ))}
        </section>

        <section
          className="relative flex flex-col gap-4 overflow-hidden rounded-3xl p-6 md:p-9"
          style={{
            backgroundColor: "var(--lp-dark-panel)",
            color: "var(--lp-dark-ink)",
            boxShadow: "var(--lp-shadow-frame)",
          }}
        >
          <BotanicalFlourish className="absolute -right-6 -bottom-8 w-56 opacity-75" />
          <div className="relative font-mono text-xs" style={{ color: "var(--lp-lime)" }}>
            Protokol darurat
          </div>
          <h2
            className="lp-display relative text-[1.85rem] leading-tight font-normal md:text-[2.25rem]"
            style={{ color: "var(--lp-dark-ink)" }}
          >
            Kanal Darurat Hari-H
          </h2>
          <p className="relative text-sm leading-relaxed" style={{ color: "var(--lp-dark-muted)" }}>
            Bila panitia mengalami kendala jaringan saat acara berlangsung:
          </p>
          <ol
            className="relative divide-y text-sm leading-relaxed"
            style={{ borderColor: "var(--lp-dark-line)", color: "var(--lp-dark-muted)" }}
          >
            <li className="flex items-start gap-3.5 py-4">
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: "var(--lp-lime)",
                  color: "var(--lp-lime-ink)",
                }}
              >
                01
              </span>
              <span>
                <strong className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                  Jangan refresh atau hapus cache browser crew
                </strong>{" "}
                — antrean check-in tetap aman di penyimpanan lokal ponsel dan akan tersinkron
                otomatis saat sinyal pulih.
              </span>
            </li>
            <li
              className="flex items-start gap-3.5 py-4"
              style={{ borderColor: "var(--lp-dark-line)" }}
            >
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: "var(--lp-lime)",
                  color: "var(--lp-lime-ink)",
                }}
              >
                02
              </span>
              <span>
                <strong className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                  Gunakan cadangan PDF Daftar Tamu Alfabetis
                </strong>{" "}
                yang dicetak dari menu Hari-H &rarr; Kesiapan H-1 sebagai pencatatan sementara.
              </span>
            </li>
            <li
              className="flex items-start gap-3.5 py-4"
              style={{ borderColor: "var(--lp-dark-line)" }}
            >
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: "var(--lp-lime)",
                  color: "var(--lp-lime-ink)",
                }}
              >
                03
              </span>
              <span>
                <strong className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                  Freeze deploy H-1:
                </strong>{" "}
                pembaruan sistem ditahan pada akhir pekan acara utama agar sesi check-in tetap
                stabil.
              </span>
            </li>
          </ol>
        </section>
      </main>
    </EditorialPageShell>
  );
}
