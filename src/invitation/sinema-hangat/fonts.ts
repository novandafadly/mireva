import { Amiri, DM_Mono, Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";

/**
 * Display: Instrument Serif menghadirkan karakter editorial sinematik modern.
 * Body: Plus Jakarta Sans bersih dan nyaman dibaca pada layar ponsel 390px.
 * Mono: DM Mono untuk penanda tanggal, jam, dan angka tabular hitung mundur.
 * Arab: Amiri tanpa preload paksa (0 KB unduhan untuk undangan tanpa aksara Arab).
 */
export const sinemaDisplay = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-sh-display",
  display: "swap",
  preload: false,
});

export const sinemaBody = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sh-body",
  display: "swap",
  preload: false,
});

export const sinemaMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-sh-mono",
  display: "swap",
  preload: false,
});

export const sinemaArabic = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-sh-arabic",
  display: "swap",
  preload: false,
});
