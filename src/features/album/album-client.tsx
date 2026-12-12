"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { deletePhoto, moderatePhoto, type AlbumActionState, type AlbumError } from "./actions";
import type { AlbumPhoto } from "./queries";
import type { AlbumStatus } from "./schema";

function PhotoCard({
  weddingId,
  photo,
  editable,
}: {
  weddingId: string;
  photo: AlbumPhoto;
  editable: boolean;
}) {
  const t = useTranslations("album");
  const [error, setError] = useState<AlbumError | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<AlbumActionState>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl border p-3">
      {photo.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage
        <img
          src={photo.url}
          alt={t("photoBy", { name: photo.uploaderName || t("anonymous") })}
          className="aspect-square w-full rounded-lg border object-cover"
        />
      ) : (
        <div className="grid aspect-square w-full place-items-center rounded-lg border text-xs text-muted-foreground">
          {t("notUploaded")}
        </div>
      )}
      <p className="text-sm font-semibold">{photo.uploaderName || t("anonymous")}</p>
      <p className="text-xs text-muted-foreground">{t(`statuses.${photo.status}`)}</p>
      {editable ? (
        <div className="flex flex-wrap gap-2">
          {photo.status !== "approved" ? (
            <Button
              type="button"
              disabled={pending}
              onClick={() => run(() => moderatePhoto(weddingId, photo.id, "approved"))}
            >
              {t("approve")}
            </Button>
          ) : null}
          {photo.status !== "rejected" ? (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => run(() => moderatePhoto(weddingId, photo.id, "rejected"))}
            >
              {t("reject")}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t("confirmDelete"))) run(() => deletePhoto(weddingId, photo.id));
            }}
          >
            {t("delete")}
          </Button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-late">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </li>
  );
}

const FILTERS: (AlbumStatus | "all")[] = ["pending", "approved", "rejected", "all"];

export function AlbumModeration({
  weddingId,
  photos,
  editable,
}: {
  weddingId: string;
  photos: AlbumPhoto[];
  editable: boolean;
}) {
  const t = useTranslations("album");
  const [filter, setFilter] = useState<AlbumStatus | "all">("pending");
  const visible = photos.filter((photo) => filter === "all" || photo.status === filter);

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
        {FILTERS.map((value) => (
          <Button
            key={value}
            type="button"
            variant={filter === value ? "default" : "outline"}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === "all" ? t("all") : t(`statuses.${value}`)}
            {" ("}
            {value === "all" ? photos.length : photos.filter((p) => p.status === value).length}
            {")"}
          </Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {visible.map((photo) => (
            <PhotoCard key={photo.id} weddingId={weddingId} photo={photo} editable={editable} />
          ))}
        </ul>
      )}
    </div>
  );
}
