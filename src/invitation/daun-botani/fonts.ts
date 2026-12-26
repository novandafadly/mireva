import { Cormorant_Garamond, Jost } from "next/font/google";

/**
 * Display: Cormorant Garamond memberi kontras tebal-tipis ala cetakan undangan,
 * dan italiknya cocok untuk nama mempelai. Body: Jost bersih dan terbaca di layar kecil.
 */
export const botaniDisplay = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-bt-display",
  display: "swap",
  preload: false,
});

export const botaniBody = Jost({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-bt-body",
  display: "swap",
  preload: false,
});
