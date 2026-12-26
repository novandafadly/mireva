import { Bricolage_Grotesque, Inter_Tight } from "next/font/google";

/**
 * Display: Bricolage Grotesque, grotesk dengan bobot padat yang tetap tajam pada
 * ukuran raksasa dan tracking rapat. Body: Inter Tight, rapat dan netral untuk teks kecil
 * di layar 390px tanpa bersaing dengan judul.
 */
export const mmDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-mm-display",
  display: "swap",
  preload: false,
});

export const mmBody = Inter_Tight({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mm-body",
  display: "swap",
  preload: false,
});
