import { splitQuoteLines } from "./arabic";
import "./shared.css";

/** Merender kutipan per baris; baris beraksara Arab otomatis memakai dir="rtl" dan font Amiri. */
export function QuoteLines({ text, className }: { text: string; className?: string }) {
  const lines = splitQuoteLines(text);
  if (lines.length === 0) return null;
  return (
    <blockquote className={className}>
      {lines.map((line, index) =>
        line.isArabic ? (
          <span key={index} className="iv-quote-ar" lang="ar" dir="rtl">
            {line.text}
          </span>
        ) : (
          <span key={index} className="iv-quote-latin">
            {line.text}
          </span>
        ),
      )}
    </blockquote>
  );
}
