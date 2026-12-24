"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";

export function AlbumShareCard({ weddingId, fullUrl }: { weddingId: string; fullUrl: string }) {
  const t = useTranslations("album");
  const [copied, setCopied] = useState(false);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard ditolak.
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-muted-foreground">{t("shareLink")}</p>
        <code className="break-all rounded-2xl bg-muted px-3.5 py-2 font-mono text-xs text-foreground">
          {fullUrl}
        </code>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void copyUrl()}>
          {copied ? (
            <Check className="mr-1.5 size-3.5" aria-hidden="true" />
          ) : (
            <Copy className="mr-1.5 size-3.5" aria-hidden="true" />
          )}
          {copied ? t("copiedLink") : t("copyLink")}
        </Button>
        <a
          href={`/app/w/${weddingId}/album/cetak-qr`}
          download
          className={buttonVariants({ variant: "default", size: "sm" })}
        >
          <Printer className="mr-1.5 size-3.5" aria-hidden="true" />
          {t("printQr")}
        </a>
        <a
          href={fullUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ExternalLink className="mr-1.5 size-3.5" aria-hidden="true" />
          {t("openGallery")}
        </a>
      </div>
    </section>
  );
}
