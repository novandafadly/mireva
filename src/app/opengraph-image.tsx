import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

export const alt = `${brand.name} — Rencana pernikahan, nyambung sampai Hari H`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Gambar pratinjau tautan publik (Open Graph 1200x630) untuk beranda utama.
 * Selaras dengan palet Plum, Cream & Lime D-042; statis tanpa panggilan basis data.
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
        background: "#2e0b22",
        color: "#fcf8f2",
        padding: "72px 84px",
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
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
              borderRadius: 999,
              background: "#e4f56b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#2e0b22",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            M
          </div>
          <div style={{ fontSize: 32, fontWeight: 600, letterSpacing: -0.6 }}>{brand.name}</div>
        </div>

        <div
          style={{
            borderRadius: 999,
            background: "#e4f56b",
            color: "#2e0b22",
            padding: "10px 22px",
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          Rp0 untuk mulai
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 960 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: "serif",
            fontSize: 88,
            lineHeight: 1.02,
            letterSpacing: -1.8,
            color: "#fcf8f2",
          }}
        >
          <span>Rencana jelas,</span>
          <span style={{ color: "#e4f56b", fontStyle: "italic" }}>hati tenang.</span>
        </div>
        <div style={{ fontSize: 30, color: "#d9c5d1", lineHeight: 1.35 }}>
          Checklist, anggaran, vendor, RSVP, dan check-in Hari H dalam satu tempat.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "2px solid rgba(252, 248, 242, 0.16)",
          paddingTop: 28,
          fontSize: 22,
          color: "#d9c5d1",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: "#e4f56b",
            }}
          />
          <span>Tanpa menahan dana amplop tamu</span>
        </div>
        <div style={{ color: "#e4f56b", fontWeight: 600 }}>Dari lamaran sampai laporan akhir</div>
      </div>
    </div>,
    size,
  );
}
