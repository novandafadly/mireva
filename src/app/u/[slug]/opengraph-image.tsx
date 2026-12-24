import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";
import { getCachedPublicInvitation } from "@/features/invitation/queries";
import { fetchSafeOgCoverDataUrl } from "@/invitation/og-cover";
import { formatLongDate } from "@/invitation/shared/prepare";
import { getInvitationTemplate } from "@/invitation/templates";
import { applyThemeOverride } from "@/invitation/templates/theme";

export const alt = "Undangan pernikahan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Gambar pratinjau tautan WhatsApp/sosmed: mengikuti palet template & override tema pasangan,
 * serta memuat foto sampul (JPEG/PNG HTTPS publik) bila tersedia. Tidak memuat data tamu/lokasi.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const invitation = await getCachedPublicInvitation(slug);
  const template = invitation
    ? applyThemeOverride(getInvitationTemplate(invitation.templateKey), invitation.theme)
    : getInvitationTemplate("kertas-klasik");
  const names = invitation ? `${invitation.partnerAName} & ${invitation.partnerBName}` : "Undangan";
  const date = invitation ? formatLongDate(invitation.dateStart, invitation.timezone) : null;
  const heroSection = invitation?.sections.find((s) => s.type === "hero");
  const rawCoverUrl =
    heroSection && heroSection.type === "hero" ? heroSection.data.coverImageUrl : "";
  const coverDataUrl = rawCoverUrl ? await fetchSafeOgCoverDataUrl(rawCoverUrl) : null;

  if (coverDataUrl) {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: template.pageBg,
          color: template.textPrimary,
          fontFamily: "serif",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "72px 64px",
            borderRight: `2px solid ${template.border}`,
          }}
        >
          <div
            style={{
              fontSize: 22,
              letterSpacing: 5,
              textTransform: "uppercase",
              color: template.accent,
              fontFamily: "sans-serif",
            }}
          >
            Undangan Pernikahan
          </div>
          <div style={{ fontSize: 72, marginTop: 28, lineHeight: 1.08 }}>{names}</div>
          {date ? (
            <div style={{ fontSize: 30, marginTop: 28, color: template.textMuted }}>{date}</div>
          ) : null}
          <div
            style={{
              fontSize: 18,
              marginTop: 48,
              color: template.textMuted,
              fontFamily: "sans-serif",
            }}
          >
            {brand.name}
          </div>
        </div>
        <div style={{ width: 470, height: "100%", display: "flex", overflow: "hidden" }}>
          <img
            src={coverDataUrl}
            alt=""
            width={470}
            height={630}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      </div>,
      size,
    );
  }

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: template.pageBg,
        color: template.textPrimary,
        fontFamily: "serif",
        textAlign: "center",
        padding: 72,
        border: `16px solid ${template.cardBg}`,
        outline: `2px solid ${template.border}`,
      }}
    >
      <div
        style={{
          fontSize: 24,
          letterSpacing: 6,
          textTransform: "uppercase",
          color: template.accent,
          fontFamily: "sans-serif",
        }}
      >
        Undangan Pernikahan
      </div>
      <div style={{ fontSize: 92, marginTop: 32, lineHeight: 1.08 }}>{names}</div>
      {date ? (
        <div style={{ fontSize: 38, marginTop: 36, color: template.textMuted }}>{date}</div>
      ) : null}
      <div
        style={{
          fontSize: 18,
          marginTop: 44,
          color: template.textMuted,
          fontFamily: "sans-serif",
        }}
      >
        {brand.name}
      </div>
    </div>,
    size,
  );
}
