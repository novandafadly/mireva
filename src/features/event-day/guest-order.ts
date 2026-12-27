/** Sapaan dan gelar di depan nama yang tidak ikut menentukan urutan abjad. */
const LEADING_TITLES = new Set([
  "bapak",
  "bpk",
  "pak",
  "ibu",
  "bu",
  "mas",
  "mbak",
  "mba",
  "kak",
  "kakak",
  "bang",
  "abang",
  "adik",
  "dik",
  "om",
  "tante",
  "tan",
  "eyang",
  "mr",
  "mrs",
  "ms",
  "dr",
  "drs",
  "dra",
  "ir",
  "prof",
  "h",
  "hj",
  "haji",
  "hajjah",
  "ustadz",
  "ustadzah",
  "kh",
  "ky",
  "sdr",
  "sdri",
  "saudara",
  "saudari",
]);

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Kunci urut: nama tanpa sapaan dan gelar di depan ("Bapak Dr. Andi" menjadi "andi"). */
export function nameSortKey(name: string): string {
  const words = fold(name).replace(/[.,]/g, " ").split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length - 1 && LEADING_TITLES.has(words[start]!)) start += 1;
  return words.slice(start).join(" ");
}

/** Huruf pemisah bagian ("A" sampai "Z"), atau "#" bila nama tidak diawali huruf. */
export function nameInitial(name: string): string {
  const first = nameSortKey(name).charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

/** Urut abjad menurut nama tanpa sapaan; nama sama jatuh ke urutan nama utuh agar stabil. */
export function sortGuestsByName<T extends { name: string }>(guests: readonly T[]): T[] {
  return [...guests].sort(
    (a, b) =>
      nameSortKey(a.name).localeCompare(nameSortKey(b.name), "id", { sensitivity: "base" }) ||
      a.name.localeCompare(b.name, "id", { sensitivity: "base" }),
  );
}
