"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CloudCheck,
  Gift,
  Layers,
  Lock,
  MailCheck,
  Maximize2,
  PencilLine,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { buttonVariants } from "@/components/ui/button";
import {
  getInvitationTemplate,
  INVITATION_TEMPLATE_LIST,
  isPremiumTemplate,
  type TemplateKey,
} from "@/invitation/templates";
import { can } from "@/lib/entitlements";
import { InvitationEditorForm, InvitationThemeForm, MessageModerationRow } from "./owner-forms";
import type { OwnerInvitationData } from "./queries";
import type { InvitationSection } from "./schema";

type StudioTab = "cover" | "inner" | "rsvp" | "kado";

function monogramOf(a: string, b: string): string {
  const first = (a.trim()[0] ?? "N").toUpperCase();
  const second = (b.trim()[0] ?? "R").toUpperCase();
  return `${first}${second}`;
}

export function StudioWorkspace({
  data,
  canEdit,
}: {
  data: OwnerInvitationData;
  canEdit: boolean;
}) {
  const t = useTranslations("invitation");
  const [tab, setTab] = useState<StudioTab>("cover");
  const [templateKey, setTemplateKey] = useState<TemplateKey>(data.templateKey);
  const [sections, setSections] = useState<InvitationSection[]>(data.sections);
  const editorRef = useRef<HTMLDivElement | null>(null);

  const premiumAllowed = can(data.entitlements, "invitation.premium_templates");
  const activeTemplate = getInvitationTemplate(templateKey);
  const hero = sections.find((s) => s.type === "hero");
  const couple = sections.find((s) => s.type === "couple");
  const schedule = sections.find((s) => s.type === "schedule");
  const envelope = sections.find((s) => s.type === "envelope");
  const base = `/app/w/${data.weddingId}`;

  const coverSrc =
    hero?.data.coverImageUrl && hero.data.coverImageUrl.trim().length > 0
      ? hero.data.coverImageUrl
      : "/images/landing/studio-padang.webp";
  const isCustomRemote = coverSrc.startsWith("http");

  const partnerA = couple?.data.partnerAFullName?.trim() || data.partnerAName || "Pasangan A";
  const partnerB = couple?.data.partnerBFullName?.trim() || data.partnerBName || "Pasangan B";
  const dateLabel = data.dateStart
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${data.dateStart}T00:00:00Z`))
    : "Tanggal belum diatur";

  const isDarkTemplate = templateKey === "sinema-hangat" || templateKey === "adat-anggun";

  const tabs: { key: StudioTab; label: string; icon: typeof BookOpen }[] = [
    { key: "cover", label: "Sampul", icon: BookOpen },
    { key: "inner", label: "Isi", icon: Layers },
    { key: "rsvp", label: "RSVP", icon: MailCheck },
    { key: "kado", label: "Kado", icon: Gift },
  ];

  function scrollToEditor() {
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Bar atas Studio */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-[2.6rem]">
            Studio Undangan
          </h1>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CloudCheck aria-hidden="true" className="size-4 text-ok" strokeWidth={1.7} />
            {data.exists && data.status === "published" ? "Terbit" : "Draf tersimpan"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.exists && data.status === "published" ? (
            <a
              href={`/u/${data.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              /u/{data.slug}
            </a>
          ) : null}
          <Link href={`${base}/undangan/kirim`} className={buttonVariants({ variant: "default" })}>
            {t("sendLink")}
            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.6} />
          </Link>
        </div>
      </header>

      {/* Subbar kontrol tampilan */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Tampilan pratinjau undangan"
          className="flex flex-wrap items-center gap-1.5"
        >
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "bg-lime font-semibold text-foreground"
                    : "text-foreground/80 hover:bg-muted"
                }`}
              >
                <Icon aria-hidden="true" className="size-4" strokeWidth={1.6} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={scrollToEditor}
            className={buttonVariants({ variant: "outline", size: "default" })}
          >
            <PencilLine aria-hidden="true" className="size-4" strokeWidth={1.6} />
            Edit teks
          </button>
          <Link
            href={`${base}/undangan/pratinjau?template=${templateKey}${tab === "cover" ? "&cover=1" : ""}`}
            aria-label="Buka pratinjau penuh"
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <Maximize2 aria-hidden="true" className="size-4" strokeWidth={1.6} />
          </Link>
        </div>
      </div>

      {/* Grid utama Studio: Kanvas pratinjau + Inspektor Nuansa/Warna/Kado */}
      <section className="grid items-start gap-6 lg:grid-cols-[1.55fr_0.85fr]">
        {/* Kanvas pratinjau */}
        <div
          className="relative min-h-[26rem] overflow-hidden rounded-3xl border border-border shadow-card md:min-h-[30rem]"
          style={{
            backgroundColor: activeTemplate.pageBg,
            color: activeTemplate.textPrimary,
          }}
        >
          {tab === "cover" ? (
            <>
              <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                {isCustomRemote ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL unggahan pengguna dari bucket publik/signed
                  <img src={coverSrc} alt="" className="size-full object-cover object-center" />
                ) : (
                  <Image
                    src={coverSrc}
                    alt=""
                    fill
                    unoptimized
                    sizes="(max-width: 1024px) 100vw, 760px"
                    className="object-cover object-[66%_25%]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-nav/82 via-nav/48 to-transparent" />
              </div>

              <div className="pointer-events-none absolute inset-3 rounded-2xl border border-white/35" />
              <BotanicalFlourish className="absolute -bottom-6 -left-6 h-40 w-52 text-white/60" />

              <div className="relative flex min-h-[26rem] flex-col justify-between p-8 text-white md:min-h-[30rem] md:p-11">
                <div className="max-w-xs">
                  <span className="font-heading text-4xl italic opacity-95">
                    {monogramOf(partnerA, partnerB)}
                  </span>
                  <p className="mt-2 font-mono text-[11px] tracking-[0.22em] text-white/85 uppercase">
                    Pernikahan
                  </p>
                  <p className="mt-2 font-heading text-5xl leading-[0.98] italic md:text-6xl">
                    {data.partnerAName}
                    <br />
                    &amp; {data.partnerBName}
                  </p>
                  <div className="mt-5 h-px w-28 bg-white/50" aria-hidden="true" />
                  <p className="mt-4 text-sm font-medium text-white/95">{dateLabel}</p>
                  <button
                    type="button"
                    onClick={() => setTab("inner")}
                    className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-background px-5 text-sm font-semibold text-foreground shadow-card transition-opacity hover:opacity-90"
                  >
                    <MailCheck aria-hidden="true" className="size-4" strokeWidth={1.6} />
                    Buka undangan
                  </button>
                </div>
                <p className="font-mono text-[11px] text-white/80">
                  Template aktif: {activeTemplate.name}
                </p>
              </div>
            </>
          ) : (
            <div className="flex min-h-[26rem] flex-col justify-between gap-6 p-7 md:min-h-[30rem] md:p-10">
              <div
                className="flex items-center justify-between gap-3 border-b pb-4"
                style={{ borderColor: activeTemplate.border }}
              >
                <span
                  className="font-mono text-xs uppercase"
                  style={{ color: activeTemplate.textMuted }}
                >
                  {tab === "inner"
                    ? "Pratinjau Isi Undangan"
                    : tab === "rsvp"
                      ? "Pratinjau Formulir RSVP"
                      : "Pratinjau Wishlist & Amplop"}
                </span>
                <span
                  className="rounded-full px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: activeTemplate.accentSoft,
                    color: activeTemplate.textPrimary,
                  }}
                >
                  {activeTemplate.name}
                </span>
              </div>

              {tab === "inner" ? (
                <div className="grid gap-5 md:grid-cols-2">
                  <div
                    className="rounded-2xl border p-5"
                    style={{
                      backgroundColor: activeTemplate.cardBg,
                      borderColor: activeTemplate.border,
                    }}
                  >
                    <p
                      className="font-mono text-[11px] uppercase"
                      style={{ color: activeTemplate.textMuted }}
                    >
                      Mempelai
                    </p>
                    <p className="mt-2 font-heading text-3xl leading-tight">
                      {partnerA} &amp; {partnerB}
                    </p>
                    {couple?.data.quote ? (
                      <p
                        className="mt-3 text-sm italic"
                        style={{ color: activeTemplate.textMuted }}
                      >
                        {couple.data.quote}
                      </p>
                    ) : null}
                  </div>
                  <div
                    className="rounded-2xl border p-5"
                    style={{
                      backgroundColor: activeTemplate.cardBg,
                      borderColor: activeTemplate.border,
                    }}
                  >
                    <p
                      className="font-mono text-[11px] uppercase"
                      style={{ color: activeTemplate.textMuted }}
                    >
                      {schedule?.data.title || "Rangkaian Acara"}
                    </p>
                    <p className="mt-2 text-sm font-semibold">{dateLabel}</p>
                    {data.sessions.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-2 text-sm">
                        {data.sessions.slice(0, 3).map((s) => (
                          <li key={s.id}>
                            <strong>{s.name}</strong>
                            {s.venueName ? ` — ${s.venueName}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs" style={{ color: activeTemplate.textMuted }}>
                        Tambahkan sesi acara di menu Agenda untuk menampilkannya di sini.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}

              {tab === "rsvp" ? (
                <div
                  className="mx-auto w-full max-w-md rounded-2xl border p-6"
                  style={{
                    backgroundColor: activeTemplate.cardBg,
                    borderColor: activeTemplate.border,
                  }}
                >
                  <p className="font-heading text-2xl">Konfirmasi Kehadiran</p>
                  <p className="mt-1 text-xs" style={{ color: activeTemplate.textMuted }}>
                    Tamu membuka tautan personal WhatsApp untuk memilih hadir atau berhalangan, lalu
                    menerima kode QR check-in.
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <span
                      className="flex h-10 items-center justify-center rounded-full text-xs font-semibold"
                      style={{
                        backgroundColor: activeTemplate.accent,
                        color: isDarkTemplate ? activeTemplate.pageBg : "#FFFFFF",
                      }}
                    >
                      Insyaallah hadir
                    </span>
                    <span
                      className="flex h-10 items-center justify-center rounded-full border text-xs font-medium"
                      style={{ borderColor: activeTemplate.border }}
                    >
                      Berhalangan
                    </span>
                  </div>
                </div>
              ) : null}

              {tab === "kado" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div
                    className="rounded-2xl border p-5"
                    style={{
                      backgroundColor: activeTemplate.cardBg,
                      borderColor: activeTemplate.border,
                    }}
                  >
                    <p className="font-heading text-2xl">Amplop Digital</p>
                    <p className="mt-1 text-xs" style={{ color: activeTemplate.textMuted }}>
                      {envelope?.data.note ||
                        "Hanya ditampilkan sebagai informasi rekening langsung milik pasangan."}
                    </p>
                    <p className="mt-3 font-mono text-xs">
                      {envelope?.data.bankAccounts.filter((b) => b.bankName.trim()).length ?? 0}{" "}
                      rekening terdaftar
                    </p>
                  </div>
                  <div
                    className="flex flex-col justify-between rounded-2xl border p-5"
                    style={{
                      backgroundColor: activeTemplate.cardBg,
                      borderColor: activeTemplate.border,
                    }}
                  >
                    <div>
                      <p className="font-heading text-2xl">Wishlist Kado</p>
                      <p className="mt-1 text-xs" style={{ color: activeTemplate.textMuted }}>
                        Kelola daftar kado fisik agar tamu dapat menandai pilihan tanpa dobel.
                      </p>
                    </div>
                    <Link
                      href={`${base}/kado`}
                      className="mt-4 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4"
                      style={{ color: activeTemplate.textPrimary }}
                    >
                      Buka Wishlist Kado
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </Link>
                  </div>
                </div>
              ) : null}

              <div
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{ color: activeTemplate.textMuted }}
              >
                <span>Selaras tema {activeTemplate.name}</span>
                <Link
                  href={`${base}/undangan/pratinjau?template=${templateKey}`}
                  className="font-semibold underline underline-offset-4"
                  style={{ color: activeTemplate.textPrimary }}
                >
                  Coba pratinjau utuh
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Inspektor kanan: Nuansa, Warna, Kado */}
        <aside className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-5 shadow-card">
          <div>
            <h2 className="font-heading text-3xl leading-none font-normal">Nuansa</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {INVITATION_TEMPLATE_LIST.map((tpl) => {
                const selected = templateKey === tpl.key;
                const locked = isPremiumTemplate(tpl.key) && !premiumAllowed;
                return (
                  <div key={tpl.key} className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={!canEdit || locked}
                      aria-pressed={selected}
                      onClick={() => setTemplateKey(tpl.key)}
                      className={`relative flex h-20 flex-col items-center justify-center rounded-2xl border p-2 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-65 ${
                        selected
                          ? "border-foreground ring-2 ring-lime"
                          : "border-border hover:border-input"
                      }`}
                      style={{ backgroundColor: tpl.pageBg, color: tpl.textPrimary }}
                    >
                      {selected ? (
                        <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-lime text-foreground">
                          <Check aria-hidden="true" className="size-3" strokeWidth={2.5} />
                        </span>
                      ) : locked ? (
                        <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-nav text-nav-text">
                          <Lock aria-hidden="true" className="size-3" strokeWidth={2} />
                        </span>
                      ) : null}
                      <span className="font-heading text-2xl italic">
                        {monogramOf(data.partnerAName, data.partnerBName)}
                      </span>
                    </button>
                    <span className="text-center text-xs font-medium text-foreground">
                      {tpl.name}
                    </span>
                    {locked ? (
                      <Link
                        href={`${base}/pengaturan/paket`}
                        className="text-center text-[11px] font-semibold text-brand-text underline"
                      >
                        Buka paket
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-2xl leading-none font-normal">Warna</h2>
              <button
                type="button"
                onClick={scrollToEditor}
                className="text-xs font-semibold text-brand-text underline"
              >
                Atur tema
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              {INVITATION_TEMPLATE_LIST.slice(0, 4).map((tpl) => {
                const selected = templateKey === tpl.key;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    aria-label={`Pilih palet ${tpl.name}`}
                    disabled={!canEdit || (isPremiumTemplate(tpl.key) && !premiumAllowed)}
                    onClick={() => setTemplateKey(tpl.key)}
                    className={`size-9 rounded-full border transition-transform outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${
                      selected
                        ? "scale-105 border-foreground ring-2 ring-lime ring-offset-2"
                        : "border-border"
                    }`}
                    style={{ backgroundColor: tpl.accent }}
                  />
                );
              })}
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-heading text-2xl leading-none font-normal">
                <Gift aria-hidden="true" className="size-4 text-brand-text" strokeWidth={1.6} />
                Kado
              </h2>
              <Link
                href={`${base}/kado`}
                aria-label="Buka Wishlist Kado"
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <Link
              href={`${base}/kado`}
              className="relative mt-3 flex flex-col justify-between overflow-hidden rounded-2xl bg-nav p-4 text-nav-text outline-none hover:bg-plum-surface focus-visible:ring-2 focus-visible:ring-lime"
            >
              <BotanicalFlourish className="absolute -right-6 -bottom-4 h-28 w-36 text-nav-label/60" />
              <p className="relative font-heading text-2xl leading-tight italic text-white">
                Kado
                <br />
                untuk kami
              </p>
              <span className="relative mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-semibold text-foreground">
                Lihat pilihan
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </span>
            </Link>
          </div>
        </aside>
      </section>

      {/* Panel Editor Lengkap */}
      <div ref={editorRef} id="editor-lengkap" className="flex scroll-mt-24 flex-col gap-6 pt-2">
        <InvitationEditorForm
          data={data}
          canEdit={canEdit}
          controlledTemplateKey={templateKey}
          onTemplateKeyChange={setTemplateKey}
          onSectionsChange={setSections}
        />
        {data.exists ? <InvitationThemeForm data={data} canEdit={canEdit} /> : null}
      </div>

      <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-2xl leading-none font-normal">{t("moderation.title")}</h2>
        {data.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("moderation.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.messages.map((message) => (
              <MessageModerationRow
                key={message.id}
                weddingId={data.weddingId}
                message={message}
                canEdit={canEdit}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
