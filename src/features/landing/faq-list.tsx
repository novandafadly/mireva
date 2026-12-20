import { brand } from "@/config/brand";
import { getTranslations } from "next-intl/server";

type FaqItem = { q: string; a: string };

/** Daftar FAQ memakai elemen semantik `<details>` agar aksesibel lewat keyboard tanpa JS klien. */
export async function FaqList() {
  const t = await getTranslations("home.faq");
  const rawItems = t.raw("items") as FaqItem[];
  const interpolate = (text: string) => text.replaceAll("{brand}", brand.name);

  return (
    <section
      aria-labelledby="faq-judul"
      className="border-t py-20 md:py-24"
      style={{
        borderColor: "var(--lp-line-soft)",
        backgroundColor: "var(--lp-surface-raised)",
      }}
    >
      <div className="mx-auto max-w-4xl px-5 md:px-10">
        <h2
          id="faq-judul"
          className="lp-display text-[2rem] leading-[1.12] font-normal md:text-[2.5rem]"
          style={{ color: "var(--lp-ink)" }}
        >
          {t("title")}
        </h2>
        <div className="mt-8 border-y" style={{ borderColor: "var(--lp-line)" }}>
          {rawItems.map((item, index) => (
            <details
              key={item.q}
              open={index === 0}
              className="lp-faq-item py-5"
              style={index > 0 ? { borderTop: "1px solid var(--lp-line)" } : undefined}
            >
              <summary
                className="flex min-h-8 items-center justify-between gap-4 text-[0.9375rem] font-medium"
                style={{ color: "var(--lp-ink)" }}
              >
                <span>{interpolate(item.q)}</span>
                <span
                  aria-hidden="true"
                  className="lp-faq-plus shrink-0 font-mono text-xl leading-none"
                  style={{ color: "var(--lp-ink-muted)" }}
                >
                  +
                </span>
              </summary>
              <p
                className="mt-3 max-w-2xl text-sm leading-relaxed text-pretty"
                style={{ color: "var(--lp-ink-2)" }}
              >
                {interpolate(item.a)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
