import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { InvitationView } from "@/invitation/invitation-view";
import {
  getInvitationTemplate,
  INVITATION_TEMPLATE_LIST,
  TEMPLATE_KEYS,
  type TemplateKey,
} from "@/invitation/templates";

export function generateStaticParams() {
  return TEMPLATE_KEYS.map((template) => ({ template }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ template: string }>;
}): Promise<Metadata> {
  const { template } = await params;
  if (!(TEMPLATE_KEYS as readonly string[]).includes(template)) {
    return { title: "Demo Template Undangan" };
  }
  const tpl = getInvitationTemplate(template);
  return {
    title: `Demo ${tpl.name} — Undangan Digital`,
    description: tpl.description,
  };
}

function buildDemoInvitation(templateKey: TemplateKey): PublicInvitationData {
  return {
    weddingId: "00000000-0000-4000-8000-000000000000",
    slug: "demo",
    displayName: "Nadia & Raka",
    partnerAName: "Nadia",
    partnerBName: "Raka",
    dateStart: "2027-08-14",
    timezone: "Asia/Jakarta",
    templateKey,
    status: "published",
    rsvpDeadline: null,
    theme: null,
    entitlements: { limits: { "invitation.watermark": false } },
    sessions: [
      {
        id: "demo-akad",
        kind: "akad",
        name: "Akad Nikah",
        startsAt: "2027-08-14T01:00:00Z",
        endsAt: "2027-08-14T03:00:00Z",
        venueName: "Pendopo Taman Kemang",
        venueAddress: "Jl. Kemang Raya No. 18, Jakarta Selatan",
        mapsUrl: "https://maps.google.com/?q=Kemang+Jakarta+Selatan",
      },
      {
        id: "demo-resepsi",
        kind: "resepsi",
        name: "Resepsi Siang",
        startsAt: "2027-08-14T04:00:00Z",
        endsAt: "2027-08-14T07:00:00Z",
        venueName: "Pendopo Taman Kemang",
        venueAddress: "Jl. Kemang Raya No. 18, Jakarta Selatan",
        mapsUrl: "https://maps.google.com/?q=Kemang+Jakarta+Selatan",
      },
    ],
    messages: [
      {
        id: "demo-msg-1",
        displayName: "Bima & Alya",
        message: "Selamat berbahagia Nadia dan Raka! Semoga rumah tangganya selalu hangat.",
        createdAt: "2026-12-20T09:00:00Z",
      },
      {
        id: "demo-msg-2",
        displayName: "Tante Ratna",
        message: "Barakallahu lakuma. Insyaallah keluarga dari Bandung hadir tepat waktu.",
        createdAt: "2026-12-21T03:30:00Z",
      },
    ],
    rsvpStats: { attendingGuests: 64, attendingPax: 118, declinedGuests: 6 },
    sections: [
      {
        id: "hero",
        type: "hero",
        visible: true,
        data: {
          headline: "Nadia & Raka",
          subheadline: "Sabtu, 14 Agustus 2027 · Jakarta Selatan",
          coverImageUrl: "/images/landing/studio-padang.webp",
        },
      },
      {
        id: "couple",
        type: "couple",
        visible: true,
        data: {
          partnerAFullName: "Nadia Larasati",
          partnerAParents: "Putri pertama Bpk. Hendra Kusuma & Ibu Dewi Lestari",
          partnerAPhotoUrl: "",
          partnerBFullName: "Raka Pratama",
          partnerBParents: "Putra kedua Bpk. Arif Budiman & Ibu Sri Wahyuni",
          partnerBPhotoUrl: "",
          quote:
            "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan pasangan hidup untukmu agar kamu merasa tenteram di sampingnya.",
        },
      },
      {
        id: "story",
        type: "story",
        visible: true,
        data: {
          title: "Cerita Singkat",
          body: "Berawal dari satu proyek pameran di Bandung lima tahun lalu, obrolan kopi sore perlahan berubah jadi rencana hidup bersama. Kini kami mengundang keluarga dan sahabat untuk ikut merayakan awal baru ini.",
        },
      },
      {
        id: "schedule",
        type: "schedule",
        visible: true,
        data: {
          title: "Rangkaian Acara",
          intro: "Kehadiran dan doa restu merupakan hadiah terbaik bagi kami.",
        },
      },
      {
        id: "gallery",
        type: "gallery",
        visible: true,
        data: {
          title: "Galeri",
          imageUrls: ["/images/landing/studio-padang.webp", "/images/landing/undangan-buket.webp"],
        },
      },
      {
        id: "envelope",
        type: "envelope",
        visible: true,
        data: {
          title: "Tanda Kasih",
          note: "Contoh tampilan amplop digital. Data rekening di bawah hanya ilustrasi demo.",
          bankAccounts: [
            {
              bankName: "Bank Contoh",
              accountNumber: "1234567890",
              accountHolder: "Nadia Larasati",
            },
          ],
          qrisImageUrl: "",
        },
      },
      {
        id: "music",
        type: "music",
        visible: false,
        data: {
          trackKey: "none",
          customAudioUrl: "",
          customAudioTitle: "",
          audioRightsConfirmed: false,
        },
      },
      { id: "messages", type: "messages", visible: true, data: { title: "Ucapan & Doa" } },
    ],
  };
}

async function DemoInvitationBody({
  templateKey,
  searchParams,
}: {
  templateKey: TemplateKey;
  searchParams: Promise<{ cover?: string }>;
}) {
  const query = await searchParams;
  const previewCover = query.cover !== "0";

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-nav px-4 py-2.5 text-nav-text">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/#undangan"
            className="text-xs font-semibold text-lime underline-offset-4 hover:underline"
          >
            ← Kembali
          </Link>
          <span className="hidden h-4 w-px bg-nav-text/20 sm:inline-block" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-1">
            {INVITATION_TEMPLATE_LIST.map((tpl) => (
              <Link
                key={tpl.key}
                href={`/contoh/${tpl.key}${previewCover ? "" : "?cover=0"}`}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  tpl.key === templateKey
                    ? "bg-lime text-foreground"
                    : "text-nav-text/80 hover:bg-plum-surface hover:text-white"
                }`}
              >
                {tpl.name}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/contoh/${templateKey}${previewCover ? "?cover=0" : ""}`}
            className="rounded-full border border-nav-text/25 px-3 py-1 text-[11px] font-medium text-white hover:bg-plum-surface"
          >
            {previewCover ? "Langsung ke isi" : "Lihat sampul"}
          </Link>
          <Link
            href="/daftar?lanjut=%2Fapp%2Fbaru"
            className="rounded-full bg-lime px-3.5 py-1 text-[11px] font-semibold text-foreground hover:opacity-90"
          >
            Pakai template ini
          </Link>
        </div>
      </div>

      <InvitationView
        isPreview
        previewCover={previewCover}
        guestName="Bapak & Ibu Santoso"
        invitation={buildDemoInvitation(templateKey)}
      />
    </div>
  );
}

export default async function TemplateDemoPage({
  params,
  searchParams,
}: {
  params: Promise<{ template: string }>;
  searchParams: Promise<{ cover?: string }>;
}) {
  const { template } = await params;
  if (!(TEMPLATE_KEYS as readonly string[]).includes(template)) notFound();
  const templateKey = template as TemplateKey;

  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DemoInvitationBody templateKey={templateKey} searchParams={searchParams} />
    </Suspense>
  );
}
