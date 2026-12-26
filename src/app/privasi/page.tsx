import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { privacyContact } from "@/config/privacy-contact";
import { EditorialPageShell } from "@/features/landing/editorial-shell";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.privacy");
  return { title: t("title") };
}

async function ContactBody() {
  // Kontak dibaca saat jalan dari env container, bukan saat build.
  await connection();
  const t = await getTranslations("legal.privacy");
  const contact = privacyContact();
  if (!contact.email) return <>{t("contact.unset")}</>;
  return (
    <>
      {contact.name
        ? t("contact.set", { name: contact.name, email: contact.email })
        : t("contact.setNoName", { email: contact.email })}
    </>
  );
}

export default async function PrivacyPage() {
  const t = await getTranslations("legal.privacy");
  const sections = [
    {
      title: t("sections.controller.title"),
      body: t("sections.controller.body", { brand: brand.name }),
    },
    { title: t("sections.collected.title"), body: t("sections.collected.body") },
    { title: t("sections.ai.title"), body: t("sections.ai.body") },
    { title: t("sections.subprocessors.title"), body: t("sections.subprocessors.body") },
    { title: t("sections.retention.title"), body: t("sections.retention.body") },
    { title: t("sections.rights.title"), body: t("sections.rights.body", { brand: brand.name }) },
  ];

  return (
    <EditorialPageShell>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-5 py-14 md:px-8 md:py-20">
        <header className="flex flex-col gap-3">
          <div className="font-mono text-xs" style={{ color: "var(--lp-ink-muted)" }}>
            {t("updated")}
          </div>
          <h1
            className="lp-display text-[2.25rem] leading-[1.08] font-normal text-balance md:text-[3rem]"
            style={{ color: "var(--lp-ink)" }}
          >
            {t("title")}
          </h1>
          <p className="text-[0.9375rem] leading-relaxed" style={{ color: "var(--lp-ink-2)" }}>
            {t("lead", { brand: brand.name })}
          </p>
        </header>

        <div className="lp-panel rounded-3xl px-6 py-2 md:px-9">
          {[...sections, { title: t("contact.title"), body: null }].map((section, index) => (
            <section
              key={section.title}
              className="flex flex-col gap-2.5 py-7"
              style={index > 0 ? { borderTop: "1px solid var(--lp-line-soft)" } : undefined}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums"
                  style={{
                    backgroundColor: "var(--lp-lime)",
                    color: "var(--lp-lime-ink)",
                  }}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="text-lg font-medium" style={{ color: "var(--lp-ink)" }}>
                  {section.title.replace(/^\d+\.\s*/, "")}
                </h2>
              </div>
              <p
                className="pl-10 text-sm leading-relaxed text-pretty md:text-[0.9375rem]"
                style={{ color: "var(--lp-ink-2)" }}
              >
                {section.body ?? (
                  <Suspense fallback={null}>
                    <ContactBody />
                  </Suspense>
                )}
              </p>
            </section>
          ))}
        </div>
      </main>
    </EditorialPageShell>
  );
}
