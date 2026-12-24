import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, AlertTriangle, Printer, ArrowLeft } from "lucide-react";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { ProgressBar } from "@/components/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { computeEventDayReadiness, type ReadinessCheckItem } from "@/features/event-day/readiness";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone, DEFAULT_TIMEZONE, isWeddingTimezone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Kesiapan H-1 Hari-H",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function itemCopy(weddingId: string, item: ReadinessCheckItem) {
  switch (item.key) {
    case "sessions":
      return {
        title: "Sesi acara terjadwal",
        detail:
          item.count > 0
            ? `${item.count} sesi acara siap digunakan untuk RSVP & check-in.`
            : "Tambahkan minimal satu sesi acara (mis. Akad / Resepsi).",
        href: `/app/w/${weddingId}/acara`,
        cta: "Kelola sesi",
      };
    case "rundown":
      return {
        title: "Rundown Hari-H terisi",
        detail:
          item.count > 0
            ? `${item.count} agenda rundown siap dicetak untuk panitia.`
            : "Lengkapi rundown acara agar panitia memiliki panduan waktu.",
        href: `/app/w/${weddingId}/rundown`,
        cta: "Isi rundown",
      };
    case "guests":
      return {
        title: "Daftar tamu tercatat",
        detail:
          item.count > 0
            ? `${item.count} tamu terdaftar dan siap disinkronkan ke perangkat crew.`
            : "Tambahkan atau impor daftar tamu sebelum Hari-H.",
        href: `/app/w/${weddingId}/tamu`,
        cta: "Kelola tamu",
      };
    case "invitation":
      return {
        title: "Undangan digital diterbitkan",
        detail: item.ready
          ? "Undangan aktif dan tamu dapat mengonfirmasi RSVP serta melihat QR."
          : "Terbitkan undangan agar tamu bisa menerima kode QR check-in.",
        href: `/app/w/${weddingId}/undangan`,
        cta: "Atur undangan",
      };
    case "crew":
      return {
        title: "Akses perangkat crew siap",
        detail:
          item.count > 0
            ? `${item.count} tautan crew aktif. Pastikan panitia mencoba Mode Gladi pada H-1.`
            : "Buat tautan & PIN 6 digit untuk panitia penerima tamu.",
        href: `/app/w/${weddingId}/hari-h/crew`,
        cta: "Atur crew",
      };
    case "payments":
      return {
        title: "Pembayaran jatuh tempo tertangani",
        detail:
          item.count === 0
            ? "Tidak ada tagihan terjadwal yang melewati jatuh tempo hari ini."
            : `${item.count} pembayaran terjadwal melewati tanggal jatuh tempo.`,
        href: `/app/w/${weddingId}/anggaran/pembayaran`,
        cta: "Cek pembayaran",
      };
  }
}

export default async function EventDayReadinessPage({
  params,
}: PageProps<"/app/w/[weddingId]/hari-h/kesiapan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/hari-h/kesiapan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context || !canView(context, "event_day")) notFound();

  const supabase = await createClient();
  const { data: weddingRow } = await supabase
    .from("weddings")
    .select("timezone")
    .eq("id", weddingId)
    .maybeSingle();
  const rawTz = (weddingRow?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const timezone = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;
  const today = dateInZone(new Date(), timezone);

  const [sessions, rundown, guests, invitation, crewLinks, overduePayments] = await Promise.all([
    supabase
      .from("event_sessions")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase
      .from("rundown_items")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase.from("invitations").select("status").eq("wedding_id", weddingId).maybeSingle(),
    supabase
      .from("crew_access")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId)
      .is("revoked_at", null),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId)
      .eq("status", "scheduled")
      .lt("due_date", today),
  ]);

  const report = computeEventDayReadiness({
    sessionCount: sessions.count ?? 0,
    rundownCount: rundown.count ?? 0,
    guestCount: guests.count ?? 0,
    invitationPublished: invitation.data?.status === "published",
    activeCrewLinks: crewLinks.count ?? 0,
    overduePayments: overduePayments.count ?? 0,
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link
            href={`/app/w/${weddingId}/hari-h`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Kembali ke Hari-H
          </Link>
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            Kesiapan H-1 Hari-H
          </h1>
          <p className="text-sm text-muted-foreground">
            Periksa semua kelengkapan sebelum acara dan cetak cadangan PDF offline.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/app/w/${weddingId}/hari-h/cetak?doc=rundown`}
            download
            className={buttonVariants({ variant: "outline" })}
          >
            <Printer className="mr-1.5 size-4" aria-hidden="true" />
            PDF Rundown
          </a>
          <a
            href={`/app/w/${weddingId}/hari-h/cetak?doc=tamu`}
            download
            className={buttonVariants({ variant: "outline" })}
          >
            <Printer className="mr-1.5 size-4" aria-hidden="true" />
            PDF Daftar Tamu
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7">
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <div className="relative flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="font-heading text-2xl leading-none font-normal text-white">
              Skor Kesiapan
            </h2>
            <span className="text-2xl leading-none font-bold text-lime tabular-nums md:text-3xl">
              {report.percent}% ({report.readyCount}/{report.totalCount})
            </span>
          </div>
          <ProgressBar
            percent={report.percent}
            label={`Skor Kesiapan ${report.percent}%`}
            onBrand
          />
        </div>
      </section>

      <ul className="flex flex-col gap-3">
        {report.items.map((item) => {
          const copy = itemCopy(weddingId, item);
          return (
            <li
              key={item.key}
              className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-5 shadow-card"
            >
              <div className="flex items-start gap-3">
                {item.ready ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-soon" aria-hidden="true" />
                )}
                <div>
                  <p className="font-semibold">{copy.title}</p>
                  <p className="text-sm text-muted-foreground">{copy.detail}</p>
                </div>
              </div>
              <Link href={copy.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                {copy.cta}
              </Link>
            </li>
          );
        })}
      </ul>

      <section className="rounded-3xl border border-border bg-muted/60 p-6 text-sm text-muted-foreground">
        <h2 className="font-heading text-2xl leading-none font-normal text-foreground">
          Protokol Darurat H-1
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Buka tautan Crew PWA di setiap ponsel panitia saat Wi-Fi stabil agar daftar tamu
            tersimpan di IndexedDB.
          </li>
          <li>Coba 1x Mode Gladi (tanpa mengubah data asli) di tiap perangkat panitia.</li>
          <li>
            Cetak PDF Daftar Tamu Alfabetis &amp; Rundown sebagai cadangan fisik bila jaringan venue
            terganggu.
          </li>
          <li>
            Pantau status layanan dan kanal bantuan Hari-H di{" "}
            <Link href="/status" className="font-semibold text-brand-text underline">
              halaman /status
            </Link>
            .
          </li>
        </ul>
      </section>
    </div>
  );
}
