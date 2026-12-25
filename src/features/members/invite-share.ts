/** Tautan WhatsApp dengan pesan undangan dan link bergabung di dalamnya. */
export function inviteShareUrl(link: string, message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`;
}
