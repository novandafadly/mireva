import type { InvitationTemplate } from "../templates";
import "./shared.css";

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Warna teks (hitam atau putih) dengan kontras tertinggi di atas latar heksadesimal `#RRGGBB`. */
export function readableTextOn(hex: string): "#FFFFFF" | "#111111" {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return "#FFFFFF";
  const n = Number.parseInt(match[1]!, 16);
  const luminance =
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255);
  const onWhite = 1.05 / (luminance + 0.05);
  const onDark = (luminance + 0.05) / (0.0056 + 0.05);
  return onWhite >= onDark ? "#FFFFFF" : "#111111";
}

/**
 * Tombol di hero yang menggulir tamu ke formulir RSVP. Hanya dipasang saat formulir ada di
 * halaman (tautan tamu personal), jadi tidak pernah menjadi tautan mati.
 */
export function RsvpJump({ label, template }: { label: string; template: InvitationTemplate }) {
  return (
    <a
      href="#rsvp"
      className="iv-rsvp-jump"
      style={{ backgroundColor: template.accent, color: readableTextOn(template.accent) }}
    >
      {label}
    </a>
  );
}
