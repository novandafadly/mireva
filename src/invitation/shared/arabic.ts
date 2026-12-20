const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

/** Menandai teks yang mengandung aksara Arab agar otomatis memakai `dir="rtl"` & font Arab. */
export function hasArabicScript(text: string): boolean {
  return ARABIC_SCRIPT_RE.test(text);
}

export type QuoteLine = {
  text: string;
  isArabic: boolean;
};

/** Memecah kutipan per baris tanpa membuang pasangan ayat Arab dan terjemahan Latin. */
export function splitQuoteLines(raw: string): QuoteLine[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((text) => ({ text, isArabic: hasArabicScript(text) }));
}
