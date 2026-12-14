/**
 * Kompatibilitas browser dalam aplikasi (webview Instagram/WhatsApp/Line, Safari lama).
 * Fungsi menerima dependensi agar bisa diuji tanpa DOM.
 */

type ClipboardLike = { writeText: (value: string) => Promise<void> };

/** Salin lewat elemen sementara dan `execCommand`, untuk webview tanpa `navigator.clipboard`. */
export function legacyCopy(value: string): boolean {
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = value;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, value.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
}

export async function copyText(
  value: string,
  deps: { clipboard?: ClipboardLike; legacyCopy?: (value: string) => boolean } = {
    clipboard: typeof navigator === "undefined" ? undefined : navigator.clipboard,
    legacyCopy,
  },
): Promise<boolean> {
  if (deps.clipboard) {
    try {
      await deps.clipboard.writeText(value);
      return true;
    } catch {
      // jatuh ke cara lama
    }
  }
  return deps.legacyCopy ? deps.legacyCopy(value) : false;
}

type AudioContextCtor = new () => AudioContext;

export function resolveAudioContext(win: {
  AudioContext?: unknown;
  webkitAudioContext?: unknown;
}): AudioContextCtor | null {
  return ((win.AudioContext ?? win.webkitAudioContext) as AudioContextCtor | undefined) ?? null;
}

/** `<dialog>.showModal` belum ada di webview lama; tanpanya dialog dibuka lewat atribut `open`. */
export function openModalSafely(dialog: {
  showModal?: () => void;
  setAttribute: (name: string, value: string) => void;
}): void {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

export function closeModalSafely(dialog: {
  close?: () => void;
  removeAttribute: (name: string) => void;
}): void {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}
