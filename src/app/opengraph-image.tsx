import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

export const alt = `${brand.name} — Rencana pernikahan, nyambung sampai Hari H`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Gambar pratinjau tautan publik (Open Graph 1200x630) untuk beranda utama.
 * Selaras dengan palet editorial D-040; statis tanpa panggilan basis data.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f4f1ea",
        color: "#2b1622",
        padding: "72px 84px",
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 12,
            background: "#2b1622",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#faf8f4",
            fontSize: 28,
            fontWeight: 700,
          }}
        >
          M
        </div>
        <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.6 }}>{brand.name}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 960 }}>
        <div
          style={{
            fontFamily: "serif",
            fontSize: 82,
            lineHeight: 1.05,
            letterSpacing: -1.5,
            color: "#2b1622",
          }}
        >
          Rencana pernikahan, nyambung sampai Hari H
        </div>
        <div style={{ fontSize: 30, color: "#5b4550", lineHeight: 1.35 }}>
          Checklist, anggaran, vendor, RSVP, dan check-in Hari H dalam satu tempat.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "2px solid rgba(43, 22, 34, 0.14)",
          paddingTop: 28,
          fontSize: 22,
          color: "#705a65",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: "#b8135b",
            }}
          />
          <span>Rp0 untuk mulai · Tanpa menahan dana kado</span>
        </div>
        <div style={{ color: "#9d0e4d", fontWeight: 600 }}>Dari lamaran sampai laporan akhir</div>
      </div>
    </div>,
    size,
  );
}
