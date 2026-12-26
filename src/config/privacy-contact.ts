/**
 * Kontak pengelola data untuk halaman /privasi. Nilainya milik pemilik layanan dan
 * diisi lewat env container saat jalan (`PRIVACY_CONTACT_NAME`, `PRIVACY_CONTACT_EMAIL`),
 * bukan ditulis di repo. Bila email kosong, halaman memakai kalimat netral.
 */
export type PrivacyContact = { name: string | null; email: string | null };

type Env = Record<string, string | undefined>;

export function privacyContact(env: Env = process.env): PrivacyContact {
  const name = env["PRIVACY_CONTACT_NAME"]?.trim() || null;
  const raw = env["PRIVACY_CONTACT_EMAIL"]?.trim() || "";
  const email = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(raw) ? raw : null;
  return { name, email };
}
