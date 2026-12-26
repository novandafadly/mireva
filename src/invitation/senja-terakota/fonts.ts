import { Figtree, Fraunces } from "next/font/google";

/**
 * Display: Fraunces punya kurva lembut dan "wonky" hangat, pas untuk nama mempelai di
 * poster senja. Body: Figtree ramah dan jelas untuk jadwal dan alamat di layar kecil.
 */
export const senjaDisplay = Fraunces({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  variable: "--font-st-display",
  display: "swap",
  preload: false,
});

export const senjaBody = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-st-body",
  display: "swap",
  preload: false,
});
