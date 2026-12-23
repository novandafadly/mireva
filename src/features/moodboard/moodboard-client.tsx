"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import {
  applyPalette,
  confirmImage,
  createMoodboard,
  deleteImage,
  deleteMoodboard,
  prepareImageUpload,
  type MoodboardActionState,
  type MoodboardError,
} from "./actions";
import { extractPalette } from "./palette";
import type { MoodboardData } from "./queries";
import { MOODBOARD_BUCKET, MOODBOARD_MIME_TYPES, type MoodboardMime } from "./schema";

const MAX_SIDE = 1600;

/** Memperkecil gambar di klien (hemat kuota) dan mengekstrak palet dari versi mini. */
async function prepareImage(
  file: File,
): Promise<{ blob: Blob; mime: MoodboardMime; palette: string[] } | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const tiny = document.createElement("canvas");
  tiny.width = 48;
  tiny.height = Math.max(1, Math.round((48 * canvas.height) / canvas.width));
  const tinyCtx = tiny.getContext("2d");
  if (!tinyCtx) return null;
  tinyCtx.drawImage(canvas, 0, 0, tiny.width, tiny.height);
  const palette = extractPalette(tinyCtx.getImageData(0, 0, tiny.width, tiny.height).data, 5);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  return blob ? { blob, mime: "image/jpeg", palette } : null;
}

function Swatch({
  color,
  selected,
  onClick,
}: {
  color: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={color}
      aria-pressed={selected}
      style={{ backgroundColor: color }}
      className={`size-11 rounded-lg border ${selected ? "ring-3 ring-ring" : ""}`}
    />
  );
}

function BoardView({
  weddingId,
  board,
  editable,
  canApply,
}: {
  weddingId: string;
  board: MoodboardData;
  editable: boolean;
  canApply: boolean;
}) {
  const t = useTranslations("moodboard");
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<MoodboardError | "upload" | "type" | "tooLarge" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const boardPalette = [...new Set(board.images.flatMap((image) => image.palette))].slice(0, 12);

  async function upload(file: File) {
    if (
      !MOODBOARD_MIME_TYPES.includes(file.type as MoodboardMime) &&
      !file.type.startsWith("image/")
    ) {
      return "type" as const;
    }
    const prepared = await prepareImage(file);
    if (!prepared) return "type" as const;
    const slot = await prepareImageUpload(weddingId, board.id, {
      mimeType: prepared.mime,
      size: prepared.blob.size,
    });
    if ("error" in slot) return slot.error;
    const body = new File([prepared.blob], "image.jpg", { type: prepared.mime });
    const { error: uploadError } = await createClient()
      .storage.from(MOODBOARD_BUCKET)
      .uploadToSignedUrl(slot.path, slot.token, body);
    if (uploadError) return "upload" as const;
    const confirmed = await confirmImage(weddingId, board.id, slot.path, prepared.palette);
    return confirmed.error ?? null;
  }

  function run(task: () => Promise<MoodboardActionState>, okMessage?: string) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
      else if (okMessage) setMessage(okMessage);
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {board.title}
        </h2>
        {editable ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t("confirmDeleteBoard")))
                run(() => deleteMoodboard(weddingId, board.id));
            }}
          >
            {t("deleteBoard")}
          </Button>
        ) : null}
      </header>

      {board.images.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noImages")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {board.images.map((image) => (
            <li key={image.id} className="flex flex-col gap-1.5">
              {image.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan sementara
                <img
                  src={image.url}
                  alt={image.caption}
                  className="aspect-square w-full rounded-2xl object-cover"
                />
              ) : (
                <div className="aspect-square w-full rounded-2xl bg-muted" />
              )}
              <div className="flex gap-1">
                {image.palette.map((color) => (
                  <span
                    key={color}
                    style={{ backgroundColor: color }}
                    className="size-4 rounded-full border border-border"
                  />
                ))}
              </div>
              {editable ? (
                <button
                  type="button"
                  className="min-h-9 text-left text-xs font-semibold text-late transition-opacity hover:opacity-80"
                  disabled={pending}
                  onClick={() => run(() => deleteImage(weddingId, image.id))}
                >
                  {t("delete")}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {editable ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`img-${board.id}`} className="text-sm font-medium">
            {t("addImage")}
          </label>
          <input
            ref={input}
            id={`img-${board.id}`}
            type="file"
            accept="image/*"
            disabled={pending}
            className="text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-muted file:px-4 file:text-xs file:font-semibold hover:file:bg-btn-soft"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              run(async () => {
                const result = await upload(file);
                if (input.current) input.current.value = "";
                return result ? { error: result as MoodboardError } : { ok: true };
              });
            }}
          />
          <p className="text-xs text-muted-foreground">{pending ? t("uploading") : t("hint")}</p>
        </div>
      ) : null}

      {boardPalette.length > 0 && canApply ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">{t("palette")}</h3>
          <p className="text-xs text-muted-foreground">{t("pickHint")}</p>
          <div className="flex flex-wrap gap-2">
            {boardPalette.map((color) => (
              <Swatch
                key={color}
                color={color}
                selected={selected.includes(color)}
                onClick={() =>
                  setSelected((current) =>
                    current.includes(color)
                      ? current.filter((c) => c !== color)
                      : [...current, color].slice(-6),
                  )
                }
              />
            ))}
          </div>
          <Button
            type="button"
            disabled={pending}
            className="sm:self-start"
            onClick={() =>
              run(
                () =>
                  applyPalette(weddingId, selected.length ? selected : boardPalette.slice(0, 6)),
                t("applied"),
              )
            }
          >
            {t("apply")}
          </Button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm font-semibold text-late">
          {t(`errors.${error}`)}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-sm font-semibold text-brand-text">
          {message}
        </p>
      ) : null}
    </section>
  );
}

export function MoodboardWorkspace({
  weddingId,
  boards,
  editable,
  canApply,
}: {
  weddingId: string;
  boards: MoodboardData[];
  editable: boolean;
  canApply: boolean;
}) {
  const t = useTranslations("moodboard");
  const [state, action, pending] = useActionState<MoodboardActionState, FormData>(
    createMoodboard.bind(null, weddingId),
    {},
  );

  return (
    <div className="flex flex-col gap-6">
      {editable ? (
        <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="moodboard-title" className="text-sm font-medium">
              {t("newTitle")}
            </label>
            <Input id="moodboard-title" name="title" required maxLength={80} disabled={pending} />
          </div>
          <Button type="submit" disabled={pending}>
            {t("create")}
          </Button>
          {state.error ? (
            <p role="alert" className="text-sm font-semibold text-late">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">{t("viewOnly")}</p>
      )}

      {boards.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        boards.map((board) => (
          <BoardView
            key={board.id}
            weddingId={weddingId}
            board={board}
            editable={editable}
            canApply={canApply}
          />
        ))
      )}
    </div>
  );
}
