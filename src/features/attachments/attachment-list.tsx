"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  confirmUpload,
  deleteAttachment,
  prepareUpload,
  type AttachmentActionState,
  type AttachmentError,
} from "./actions";
import {
  ACCEPT_ATTRIBUTE,
  ATTACHMENT_BUCKET,
  MAX_ATTACHMENT_BYTES,
  mimeTypeFor,
  type Attachment,
  type AttachmentEntityType,
} from "./schema";

type UploadError = AttachmentError | "tooLarge" | "type" | "empty" | "upload";

export function AttachmentList({
  weddingId,
  entityType,
  entityId,
  entityTitle,
  attachments,
  canEdit,
}: {
  weddingId: string;
  entityType: AttachmentEntityType;
  entityId: string;
  entityTitle: string;
  attachments: Attachment[];
  canEdit: boolean;
}) {
  const t = useTranslations("attachments");
  if (attachments.length === 0 && !canEdit) return null;

  return (
    <div className="flex flex-col gap-2">
      {attachments.length > 0 ? (
        <ul aria-label={t("listLabel", { title: entityTitle })} className="flex flex-col gap-1">
          {attachments.map((attachment) => (
            <AttachmentRow
              key={attachment.id}
              weddingId={weddingId}
              entityType={entityType}
              attachment={attachment}
              canEdit={canEdit}
            />
          ))}
        </ul>
      ) : null}
      {canEdit ? (
        <UploadField weddingId={weddingId} entityType={entityType} entityId={entityId} />
      ) : null}
    </div>
  );
}

function AttachmentRow({
  weddingId,
  entityType,
  attachment,
  canEdit,
}: {
  weddingId: string;
  entityType: AttachmentEntityType;
  attachment: Attachment;
  canEdit: boolean;
}) {
  const t = useTranslations("attachments");
  const format = useFormatter();
  const [state, deleteAction, deleting] = useActionState<AttachmentActionState>(
    deleteAttachment.bind(null, weddingId, attachment.id, entityType),
    {},
  );
  const inKilobytes = attachment.sizeBytes < 1024 * 1024;
  const size = format.number(
    inKilobytes
      ? Math.max(1, Math.round(attachment.sizeBytes / 1024))
      : attachment.sizeBytes / (1024 * 1024),
    { style: "unit", unit: inKilobytes ? "kilobyte" : "megabyte", maximumFractionDigits: 1 },
  );

  return (
    <li className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        {/* Bukan <Link>: tujuannya route unduhan, tidak boleh di-prefetch. */}
        <a
          href={`/app/w/${weddingId}/lampiran/${attachment.id}`}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm underline underline-offset-4"
        >
          <span className="truncate">{attachment.fileName}</span>
          <span className="shrink-0 text-muted-foreground">{size}</span>
        </a>
        {canEdit ? (
          <form
            action={deleteAction}
            onSubmit={(event) => {
              if (!window.confirm(t("deleteConfirm", { name: attachment.fileName }))) {
                event.preventDefault();
              }
            }}
          >
            <Button
              type="submit"
              variant="ghost"
              disabled={deleting}
              aria-label={t("deleteLabel", { name: attachment.fileName })}
            >
              {t("delete")}
            </Button>
          </form>
        ) : null}
      </div>
      {state.error ? (
        <p
          role="alert"
          className="rounded-2xl bg-late-wash px-3.5 py-2 text-sm font-semibold text-late"
        >
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
    </li>
  );
}

function UploadField({
  weddingId,
  entityType,
  entityId,
}: {
  weddingId: string;
  entityType: AttachmentEntityType;
  entityId: string;
}) {
  const t = useTranslations("attachments");
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<UploadError | null>(null);
  const [uploading, startUpload] = useTransition();

  async function upload(file: File): Promise<UploadError | null> {
    if (file.size === 0) return "empty";
    if (file.size > MAX_ATTACHMENT_BYTES) return "tooLarge";
    const mimeType = mimeTypeFor(file.name, file.type);
    if (!mimeType) return "type";

    try {
      const prepared = await prepareUpload(weddingId, entityType, entityId, {
        fileName: file.name,
        mimeType,
        size: file.size,
      });
      if ("error" in prepared) return prepared.error;

      // Storage membaca tipe dari objek File, jadi tipe tebakan harus dipasang di sini.
      const body = new File([file], file.name, { type: mimeType });
      const { error: uploadError } = await createClient()
        .storage.from(ATTACHMENT_BUCKET)
        .uploadToSignedUrl(prepared.path, prepared.token, body);
      if (uploadError) return "upload";

      const confirmed = await confirmUpload(
        weddingId,
        entityType,
        entityId,
        prepared.path,
        file.name,
      );
      return confirmed.error ?? null;
    } catch {
      return "upload";
    }
  }

  const id = `attachment-${entityType}-${entityId}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {t("add")}
      </label>
      <input
        ref={input}
        id={id}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        disabled={uploading}
        aria-describedby={`${id}-hint`}
        className="min-h-11 text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-input file:bg-card file:px-4 file:text-sm file:font-medium hover:file:bg-muted"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setError(null);
          startUpload(async () => {
            const result = await upload(file);
            setError(result);
            // Supaya file yang sama bisa dipilih lagi setelah gagal.
            if (input.current) input.current.value = "";
          });
        }}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground" aria-live="polite">
        {uploading ? t("uploading") : t("hint")}
      </p>
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-late-wash px-3.5 py-2 text-sm font-semibold text-late"
        >
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </div>
  );
}
