import { ImageResponse } from "next/og";
import { getCachedPublicInvitation } from "@/features/invitation/queries";
import { formatLongDate } from "@/invitation/shared/prepare";

export const alt = "Undangan pernikahan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Gambar pratinjau tautan: nama mempelai dan tanggal di atas warna netral hangat.
 * Hanya data undangan publik; tidak ada nama tamu atau lokasi.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const invitation = await getCachedPublicInvitation(slug);
  const names = invitation ? `${invitation.partnerAName} & ${invitation.partnerBName}` : "Undangan";
  const date = invitation ? formatLongDate(invitation.dateStart, invitation.timezone) : null;
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#f6f0e6",
        color: "#3b2f27",
        fontFamily: "serif",
        textAlign: "center",
        padding: 80,
      }}
    >
      <div style={{ fontSize: 34, letterSpacing: 6, textTransform: "uppercase" }}>
        Undangan Pernikahan
      </div>
      <div style={{ fontSize: 96, marginTop: 36, lineHeight: 1.1 }}>{names}</div>
      {date ? <div style={{ fontSize: 44, marginTop: 40 }}>{date}</div> : null}
    </div>,
    size,
  );
}
