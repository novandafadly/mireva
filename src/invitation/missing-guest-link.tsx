import { useTranslations } from "next-intl";
import type { InvitationTemplate } from "./templates";

/**
 * Pengganti kartu RSVP bagi tamu yang membuka undangan tanpa tautan personal yang sah.
 * RSVP dan QR hanya lewat `?to=<invite_token>`; tamu diarahkan meminta tautan itu ke pengundang.
 */
export function MissingGuestLinkNotice({
  invalid,
  template,
}: {
  invalid: boolean;
  template: InvitationTemplate;
}) {
  const t = useTranslations("publicInvitation");
  return (
    <section
      aria-label={t("missingLinkTitle")}
      style={{ backgroundColor: template.cardBg, borderColor: template.border }}
      className="flex flex-col gap-1 rounded-2xl border p-6 text-center shadow-xs"
    >
      <h2 className={`${template.fontClass} text-lg font-semibold`}>{t("missingLinkTitle")}</h2>
      <p style={{ color: template.textMuted }} className="text-sm">
        {invalid ? t("invalidLinkBody") : t("missingLinkBody")}
      </p>
    </section>
  );
}
