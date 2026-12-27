"use client";

import { useRef, useState } from "react";
import Script from "next/script";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { withNetworkFallback } from "@/lib/upload-guard";
import { ALBUM_BUCKET, ALBUM_MIME_TYPES, type AlbumMime } from "./schema";

const MAX_SIDE = 1920;

const TEXT = {
  name: "Nama Anda (opsional)",
  file: "Pilih foto",
  consent:
    "Saya setuju foto ini, termasuk wajah orang di dalamnya, disimpan dan ditampilkan di album pernikahan ini setelah disetujui pengantin, sesuai UU Pelindungan Data Pribadi.",
  submit: "Unggah foto",
  working: "Mengunggah…",
  done: "Terima kasih! Foto Anda akan tampil setelah disetujui pengantin.",
  hint: "JPG, PNG, atau WebP. Foto diperkecil otomatis sebelum diunggah.",
  errors: {
    consent_required: "Centang persetujuan terlebih dahulu.",
    invalid_file: "File tidak didukung atau terlalu besar.",
    album_unavailable: "Album tidak ditemukan.",
    album_not_enabled: "Album belum diaktifkan oleh pengantin.",
    album_quota_exceeded: "Kuota album penuh.",
    rate_limited: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.",
    turnstile_failed: "Verifikasi gagal. Muat ulang halaman lalu coba lagi.",
    generic: "Unggahan gagal. Coba lagi.",
    network: "Koneksi terputus saat mengunggah. Periksa internet kamu, lalu coba lagi.",
  } as Record<string, string>,
};

/** Memperkecil gambar di klien dan selalu menghasilkan JPEG (membuang metadata lokasi/EXIF). */
async function compress(file: File): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  } finally {
    bitmap.close();
  }
}

function resetTurnstile() {
  if (typeof window === "undefined") return;
  const w = window as unknown as { turnstile?: { reset?: () => void } };
  w.turnstile?.reset?.();
}

export function PublicAlbumUpload({
  slug,
  turnstileSiteKey,
}: {
  slug: string;
  turnstileSiteKey?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0) return;
    if (!ALBUM_MIME_TYPES.includes(file.type as AlbumMime)) {
      setMessage({ kind: "error", text: TEXT.errors.invalid_file });
      return;
    }
    setBusy(true);
    setMessage(null);
    let attemptedApi = false;
    try {
      const blob = await compress(file);
      if (!blob) {
        setMessage({ kind: "error", text: TEXT.errors.invalid_file });
        return;
      }
      attemptedApi = true;
      const response = await fetch("/api/public/album", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug,
          uploaderName: String(data.get("name") ?? ""),
          mimeType: "image/jpeg",
          size: blob.size,
          consent,
          turnstileToken: String(data.get("cf-turnstile-response") ?? "") || undefined,
        }),
      }).catch(() => null);
      if (!response) {
        setMessage({ kind: "error", text: TEXT.errors.network });
        return;
      }
      const body = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        path?: string;
        token?: string;
      };
      if (!response.ok || !body.ok || !body.path || !body.token) {
        setMessage({
          kind: "error",
          text: TEXT.errors[body.error ?? "generic"] ?? TEXT.errors.generic,
        });
        return;
      }
      const signedPath = body.path;
      const signedToken = body.token;
      const uploadFailed = await withNetworkFallback(
        async () =>
          Boolean(
            (
              await createClient()
                .storage.from(ALBUM_BUCKET)
                .uploadToSignedUrl(
                  signedPath,
                  signedToken,
                  new File([blob], "photo.jpg", { type: "image/jpeg" }),
                )
            ).error,
          ),
        true,
      );
      if (uploadFailed) {
        setMessage({ kind: "error", text: TEXT.errors.network });
        return;
      }
      form.current?.reset();
      setConsent(false);
      setMessage({ kind: "ok", text: TEXT.done });
    } finally {
      if (attemptedApi && turnstileSiteKey) resetTurnstile();
      setBusy(false);
    }
  }

  return (
    <form
      ref={form}
      onSubmit={submit}
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card"
    >
      {turnstileSiteKey ? (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="album-name" className="text-sm font-medium">
          {TEXT.name}
        </label>
        <Input id="album-name" name="name" maxLength={60} disabled={busy} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="album-photo" className="text-sm font-medium">
          {TEXT.file}
        </label>
        <input
          id="album-photo"
          name="photo"
          type="file"
          accept={ALBUM_MIME_TYPES.join(",")}
          required
          disabled={busy}
          className="text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-muted file:px-4 file:text-xs file:font-semibold file:text-foreground"
        />
        <p className="text-xs text-muted-foreground">{TEXT.hint}</p>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          disabled={busy}
          className="mt-1 size-5 shrink-0 accent-primary"
        />
        <span>{TEXT.consent}</span>
      </label>
      {turnstileSiteKey ? <div className="cf-turnstile" data-sitekey={turnstileSiteKey} /> : null}
      <Button type="submit" disabled={busy || !consent} className="sm:self-start">
        {busy ? TEXT.working : TEXT.submit}
      </Button>
      {message ? (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
            message.kind === "error" ? "bg-late-wash text-late" : "bg-ok-wash text-ok"
          }`}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
