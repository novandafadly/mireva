"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { loadAssistantPanel, type AssistantPanelData } from "./actions";
import { AssistantChat } from "./assistant-client";

/** Panel geser asisten yang tersedia di semua halaman wedding kecuali halaman asisten itu sendiri. */
export function AssistantPanel({ weddingId }: { weddingId: string }) {
  const t = useTranslations("assistant");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<AssistantPanelData | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      setData(await loadAssistantPanel(weddingId));
    } catch {
      setData({ state: "error" });
    }
  }, [weddingId]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname.endsWith("/asisten")) return null;

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) void load();
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="assistant-panel"
        className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex h-12 items-center gap-2 rounded-full bg-nav px-5 text-sm font-semibold text-nav-text shadow-lg outline-none transition-colors hover:bg-plum-surface focus-visible:ring-3 focus-visible:ring-ring/50 md:bottom-6"
      >
        <Sparkles aria-hidden="true" className="size-4 text-lime" strokeWidth={1.75} />
        {t("panelOpen")}
      </button>
      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-nav/40 backdrop-blur-[1px]"
          />
          <aside
            id="assistant-panel"
            aria-label={t("title")}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col gap-4 overflow-y-auto border-l border-border bg-background p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line-2 pb-3">
              <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
                {t("title")}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("panelClose")}
                className="flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {data === null ? (
              <p className="text-sm text-muted-foreground">{t("panelLoading")}</p>
            ) : data.state === "ready" ? (
              <AssistantChat
                weddingId={weddingId}
                thread={data.thread}
                canApply={data.canApply}
                onChanged={() => void load()}
              />
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted-foreground">
                  {data.state === "noAccess"
                    ? t("noAccess")
                    : data.state === "notIncluded"
                      ? t("notIncluded")
                      : t("errors.generic")}
                </p>
                {data.state === "notIncluded" ? (
                  <Link
                    href={`/app/w/${weddingId}/pengaturan/paket`}
                    onClick={() => setOpen(false)}
                    className={buttonVariants({ variant: "default", size: "sm" })}
                  >
                    Lihat Paket &amp; Kuota
                  </Link>
                ) : null}
              </div>
            )}
          </aside>
        </>
      ) : null}
    </>
  );
}
