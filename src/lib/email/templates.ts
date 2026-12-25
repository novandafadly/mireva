import { brand } from "@/config/brand";
import { sanitizeEmailLabel } from "./sanitize";
import type { EmailMessage } from "./types";

export function memberInviteEmail(input: {
  to: string;
  inviterName: string;
  weddingName: string;
  link: string;
}): EmailMessage {
  const weddingName = sanitizeEmailLabel(input.weddingName);
  const inviterName = sanitizeEmailLabel(input.inviterName, 40);
  return {
    to: input.to,
    subject: `Undangan bergabung: ${weddingName}`,
    text: [
      `Halo,`,
      ``,
      `${inviterName} mengundang Anda untuk ikut mengelola persiapan pernikahan "${weddingName}" di ${brand.name}.`,
      ``,
      `Buka link ini untuk bergabung (berlaku 7 hari):`,
      input.link,
      ``,
      `Masuk atau daftar dengan alamat email ini. Jika Anda tidak mengenal pengirimnya, abaikan email ini.`,
    ].join("\n"),
  };
}
