import { Lora, Marcellus } from "next/font/google";

/**
 * Display: Marcellus berhuruf kapital lapang, tenang seperti prasasti dan cocok untuk nada
 * upacara adat. Body: Lora serif yang hangat dan terbaca di layar kecil.
 */
export const aaDisplay = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-aa-display",
  display: "swap",
  preload: false,
});

export const aaBody = Lora({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-aa-body",
  display: "swap",
  preload: false,
});
