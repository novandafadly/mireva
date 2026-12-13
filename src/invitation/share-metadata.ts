import type { Metadata } from "next";
import { formatLongDate } from "./shared/prepare";

export type ShareMetadataInput = {
  slug: string;
  displayName: string;
  partnerAName: string;
  partnerBName: string;
  dateStart: string | null;
  timezone: string;
};

/**
 * Metadata pratinjau tautan (WhatsApp, Telegram, dsb.) untuk undangan publik. Tanpa nama tamu,
 * token, atau lokasi: pratinjau dibaca oleh siapa pun yang menerima tautan. Tetap noindex.
 */
export function buildShareMetadata(
  invitation: ShareMetadataInput,
  baseUrl: string | null,
  siteName: string,
): Metadata {
  const title = `Undangan Pernikahan ${invitation.displayName}`;
  const date = formatLongDate(invitation.dateStart, invitation.timezone);
  const description = date
    ? `${invitation.displayName} mengundang Anda pada ${date}.`
    : `${invitation.displayName} mengundang Anda ke hari pernikahan mereka.`;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName,
      title,
      description,
      ...(baseUrl
        ? { url: `${baseUrl.replace(/\/+$/, "")}/u/${encodeURIComponent(invitation.slug)}` }
        : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
