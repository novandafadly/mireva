import { Cormorant_SC, Libre_Caslon_Text } from "next/font/google";

/**
 * Display: Cormorant SC memberi huruf kapital kecil bergaya cetak formal untuk nama dan judul.
 * Body: Libre Caslon Text, serif klasik yang tenang dan terbaca di layar kecil.
 */
export const kkDisplay = Cormorant_SC({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-kk-display",
  display: "swap",
});

export const kkBody = Libre_Caslon_Text({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-kk-body",
  display: "swap",
});
