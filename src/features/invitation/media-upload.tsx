"use client";

import { withNetworkFallback } from "@/lib/upload-guard";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { prepareInvitationImageUpload } from "./actions";
import {
  INVITATION_IMAGE_EXTENSIONS,
  INVITATION_IMAGE_MIME_TYPES,
  INVITATION_MAX_IMAGE_BYTES,
  INVITATION_MEDIA_BUCKET,
  isHeicFile,
  pickImageCompressionProfile,
  type InvitationImageMime,
  type InvitationImageSlot,
} from "./media";

type UploadErrorCode =
  "invalidInput" | "forbidden" | "generic" | "type" | "heic" | "tooLarge" | "upload";

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: InvitationImageMime,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

async function compressInvitationImage(
  file: File,
  slot: InvitationImageSlot,
): Promise<{ blob: Blob; mimeType: InvitationImageMime } | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;

  try {
    const profile = pickImageCompressionProfile(slot);
    const scale = Math.min(1, profile.maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    if (slot === "qris") {
      // Latar putih agar kode QR transparan tetap terbaca di tema gelap maupun terang.
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    let blob = await canvasToBlob(canvas, profile.preferredMime, profile.quality);
    let mimeType: InvitationImageMime = profile.preferredMime;

    if (!blob || blob.type !== profile.preferredMime || blob.size > INVITATION_MAX_IMAGE_BYTES) {
      blob = await canvasToBlob(canvas, profile.fallbackMime, profile.quality);
      mimeType = profile.fallbackMime;
    }

    if (!blob || !INVITATION_IMAGE_MIME_TYPES.includes(mimeType)) return null;
    return { blob, mimeType };
  } finally {
    bitmap.close?.();
  }
}

function uploadInvitationImage(
  weddingId: string,
  slot: InvitationImageSlot,
  file: File,
): Promise<{ publicUrl: string } | { error: UploadErrorCode }> {
  return withNetworkFallback(() => uploadInvitationImageUnguarded(weddingId, slot, file), {
    error: "upload" as const,
  });
}

async function uploadInvitationImageUnguarded(
  weddingId: string,
  slot: InvitationImageSlot,
  file: File,
): Promise<{ publicUrl: string } | { error: UploadErrorCode }> {
  const heic = isHeicFile(file);
  if (
    !heic &&
    !INVITATION_IMAGE_MIME_TYPES.includes(file.type as InvitationImageMime) &&
    !file.type.startsWith("image/")
  ) {
    return { error: "type" };
  }
  if (file.type === "image/svg+xml") {
    return { error: "type" };
  }

  const prepared = await compressInvitationImage(file, slot);
  if (!prepared) return { error: heic ? "heic" : "type" };
  if (prepared.blob.size > INVITATION_MAX_IMAGE_BYTES) return { error: "tooLarge" };

  const ticket = await prepareInvitationImageUpload(weddingId, {
    slot,
    mimeType: prepared.mimeType,
    size: prepared.blob.size,
  });
  if ("error" in ticket) return { error: ticket.error };

  const body = new File(
    [prepared.blob],
    `${slot}.${INVITATION_IMAGE_EXTENSIONS[prepared.mimeType]}`,
    { type: prepared.mimeType },
  );
  const { error: uploadError } = await createClient()
    .storage.from(INVITATION_MEDIA_BUCKET)
    .uploadToSignedUrl(ticket.path, ticket.token, body);
  if (uploadError) return { error: "upload" };

  return { publicUrl: ticket.publicUrl };
}

const HEIC_GUIDANCE =
  "Format foto HEIC/iPhone belum dapat dibaca browser ini. Ubah ke JPG/PNG dulu (Pengaturan iPhone → Kamera → Format → Paling Kompatibel) atau kirim lewat WhatsApp lalu unggah ulang.";

function errorMessageKey(error: Exclude<UploadErrorCode, "heic">) {
  switch (error) {
    case "type":
      return "editor.uploadErrorType" as const;
    case "tooLarge":
      return "editor.uploadErrorTooLarge" as const;
    case "forbidden":
      return "errors.forbidden" as const;
    case "upload":
      return "editor.uploadErrorFailed" as const;
    case "invalidInput":
      return "errors.invalidInput" as const;
    default:
      return "errors.generic" as const;
  }
}

export function InvitationImageUploadField({
  weddingId,
  slot,
  label,
  urlValue,
  urlPlaceholder,
  canEdit,
  onChange,
  contain = false,
}: {
  weddingId: string;
  slot: Exclude<InvitationImageSlot, "gallery">;
  label: string;
  urlValue: string;
  urlPlaceholder: string;
  canEdit: boolean;
  onChange: (nextUrl: string) => void;
  contain?: boolean;
}) {
  const t = useTranslations("invitation");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<UploadErrorCode | null>(null);

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadInvitationImage(weddingId, slot, file);
      if ("error" in result) {
        setError(result.error);
      } else {
        onChange(result.publicUrl);
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        {canEdit ? (
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              disabled={uploading}
              aria-label={t("editor.uploadImageFor", { label })}
              className="sr-only"
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              className="min-h-9"
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? t("editor.uploadingImage") : t("editor.uploadImage")}
            </Button>
            {urlValue ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={uploading}
                className="min-h-9"
                onClick={() => onChange("")}
              >
                {t("editor.removeImage")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {urlValue ? (
        <div className="overflow-hidden rounded-lg border border-border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL foto undangan dinamis dari storage atau tautan manual */}
          <img
            src={urlValue}
            alt={label}
            loading="lazy"
            className={`w-full ${
              contain ? "max-h-48 object-contain bg-card p-2" : "aspect-[16/10] object-cover"
            }`}
          />
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-semibold text-soon">
          {error === "heic" ? HEIC_GUIDANCE : t(errorMessageKey(error))}
        </p>
      ) : null}

      <p className="text-[11px] text-muted-foreground">
        {contain ? t("editor.uploadQrisHint") : t("editor.uploadHint")}
      </p>

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 font-medium">{t("editor.manualUrlToggle")}</summary>
        <div className="pt-2">
          <Input
            type="url"
            value={urlValue}
            disabled={!canEdit || uploading}
            placeholder={urlPlaceholder}
            aria-label={urlPlaceholder}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      </details>
    </div>
  );
}

const MAX_GALLERY_ITEMS = 12;

export function InvitationGalleryUploadField({
  weddingId,
  urls,
  canEdit,
  onChange,
}: {
  weddingId: string;
  urls: string[];
  canEdit: boolean;
  onChange: (nextUrls: string[]) => void;
}) {
  const t = useTranslations("invitation");
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<UploadErrorCode | null>(null);
  const remaining = Math.max(0, MAX_GALLERY_ITEMS - urls.length);

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const files = Array.from(fileList).slice(0, remaining);
      const uploaded: string[] = [];
      let lastError: UploadErrorCode | null = null;
      for (const file of files) {
        const result = await uploadInvitationImage(weddingId, "gallery", file);
        if ("error" in result) {
          lastError = result.error;
        } else {
          uploaded.push(result.publicUrl);
        }
      }
      if (uploaded.length > 0) {
        onChange([...urls, ...uploaded].slice(0, MAX_GALLERY_ITEMS));
      }
      if (lastError) setError(lastError);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {t("editor.galleryCount", { count: urls.length, max: MAX_GALLERY_ITEMS })}
        </span>
        {canEdit ? (
          <div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
              disabled={uploading || remaining === 0}
              aria-label={t("editor.uploadGalleryImages")}
              className="sr-only"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading || remaining === 0}
              className="min-h-9"
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? t("editor.uploadingImage") : t("editor.uploadGalleryImages")}
            </Button>
          </div>
        ) : null}
      </div>

      {urls.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {urls.map((url, idx) => (
            <li
              key={`${url}-${idx}`}
              className="flex flex-col gap-1.5 overflow-hidden rounded-lg border border-border bg-card p-1.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- URL foto galeri dinamis dari storage atau tautan manual */}
              <img
                src={url}
                alt={t("editor.galleryItemAlt", { n: idx + 1 })}
                loading="lazy"
                className="aspect-square w-full rounded-md object-cover"
              />
              {canEdit ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={uploading}
                  className="min-h-8 text-xs"
                  onClick={() => onChange(urls.filter((_, i) => i !== idx))}
                >
                  {t("editor.removeImage")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-semibold text-soon">
          {error === "heic" ? HEIC_GUIDANCE : t(errorMessageKey(error))}
        </p>
      ) : null}

      <p className="text-[11px] text-muted-foreground">{t("editor.uploadHint")}</p>

      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 font-medium">{t("editor.manualUrlToggle")}</summary>
        <div className="pt-2">
          <textarea
            value={urls.join("\n")}
            disabled={!canEdit || uploading}
            placeholder={t("editor.galleryUrlsHint")}
            aria-label={t("editor.galleryUrlsHint")}
            className="min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            onChange={(e) => {
              const nextUrls = e.target.value
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
                .slice(0, MAX_GALLERY_ITEMS);
              onChange(nextUrls);
            }}
          />
        </div>
      </details>
    </div>
  );
}
