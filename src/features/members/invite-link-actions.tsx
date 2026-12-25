"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { copyText } from "@/invitation/shared/compat";
import { inviteShareUrl } from "./invite-share";

/** Tombol Salin dan WhatsApp untuk tautan undangan anggota yang baru dibuat. */
export function InviteLinkActions({ link, weddingName }: { link: string; weddingName: string }) {
  const t = useTranslations("members");
  const [copied, setCopied] = useState<boolean | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => void copyText(link).then(setCopied)}
      >
        {copied ? (
          <Check className="mr-1.5 size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="mr-1.5 size-3.5" aria-hidden="true" />
        )}
        {t("invite.copy")}
      </Button>
      <a
        href={inviteShareUrl(link, t("invite.shareMessage", { wedding: weddingName }))}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "default", size: "sm" })}
      >
        <Share2 className="mr-1.5 size-3.5" aria-hidden="true" />
        {t("invite.shareWhatsapp")}
      </a>
      {copied !== null ? (
        <span role="status" className="text-sm">
          {copied ? t("invite.copied") : t("invite.copyFailed")}
        </span>
      ) : null}
    </div>
  );
}
