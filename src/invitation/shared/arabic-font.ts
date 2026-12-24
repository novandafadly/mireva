import { Amiri } from "next/font/google";

/** Font Arab bersama tanpa preload paksa (0 KB unduhan jika kutipan tidak memuat aksara Arab). */
export const ivArabic = Amiri({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-iv-arabic",
  display: "swap",
  preload: false,
});
