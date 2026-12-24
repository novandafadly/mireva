"use client";

import { useState, useTransition } from "react";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  deletePhoto,
  moderatePhoto,
  moderatePhotosBatch,
  type AlbumActionState,
  type AlbumError,
} from "./actions";
import type { AlbumPhoto } from "./queries";
import type { AlbumStatus } from "./schema";

const photoStatusTone: Record<AlbumStatus, string> = {
  pending: "bg-soon-wash text-soon",
  approved: "bg-ok-wash text-ok",
  rejected: "bg-late-wash text-late",
};

function PhotoCard({
  weddingId,
  photo,
  editable,
  selectable,
  selected,
  onToggleSelect,
}: {
  weddingId: string;
  photo: AlbumPhoto;
  editable: boolean;
  selectable: boolean;
  selected: boolean;
  onToggleSelect: () => void;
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

  const uploader = photo.uploaderName || t("anonymous");

  return (
    <li
      className={`flex flex-col gap-2.5 rounded-3xl border bg-card p-3.5 shadow-card ${
        selected ? "border-brand ring-2 ring-brand/25" : "border-border"
      }`}
    >
      <div className="relative">
        {photo.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage
          <img
            src={photo.url}
            alt={t("photoBy", { name: uploader })}
            className="aspect-square w-full rounded-2xl border border-border object-cover"
          />
        ) : (
          <div className="grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-border bg-muted/40 text-xs text-muted-foreground">
            {t("notUploaded")}
          </div>
        )}
        {selectable ? (
          <label className="absolute top-2 left-2 flex size-7 cursor-pointer items-center justify-center rounded-full border border-border bg-card/95 shadow-sm">
            <input
              type="checkbox"
              checked={selected}
              onChange={onToggleSelect}
              aria-label={t("selectPhoto", { name: uploader })}
              className="size-4 accent-brand"
            />
          </label>
        ) : null}
      </div>
      <p className="text-sm font-semibold">{uploader}</p>
      <span
        className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${photoStatusTone[photo.status]}`}
      >
        {t(`statuses.${photo.status}`)}
      </span>
      <div className="flex flex-wrap gap-1.5 pt-1">
        {editable && photo.status === "pending" ? (
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() => run(() => moderatePhoto(weddingId, photo.id, "approved"))}
          >
            {t("approve")}
          </Button>
        ) : null}
        {editable && photo.status !== "rejected" ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => run(() => moderatePhoto(weddingId, photo.id, "rejected"))}
          >
            {t("reject")}
          </Button>
        ) : null}
        {photo.status === "approved" && photo.url ? (
          <a
            href={photo.url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Download className="mr-1 size-3.5" aria-hidden="true" />
            {t("download")}
          </a>
        ) : null}
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t("confirmDelete"))) run(() => deletePhoto(weddingId, photo.id));
            }}
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchError, setBatchError] = useState<AlbumError | null>(null);
  const [batchPending, startBatch] = useTransition();

  const visible = photos.filter((photo) => filter === "all" || photo.status === filter);
  const pendingIds = photos.filter((p) => p.status === "pending").map((p) => p.id);
  const validSelectedIds = selectedIds.filter((id) => pendingIds.includes(id));

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function runBatch(ids: string[], status: "approved" | "rejected") {
    if (ids.length === 0) return;
    setBatchError(null);
    startBatch(async () => {
      const result = await moderatePhotosBatch(weddingId, ids, status);
      if (result.error) setBatchError(result.error);
      else setSelectedIds([]);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
        {FILTERS.map((value) => (
          <Button
            key={value}
            type="button"
            variant={filter === value ? "default" : "outline"}
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              setSelectedIds([]);
              setBatchError(null);
            }}
          >
            {value === "all" ? t("all") : t(`statuses.${value}`)}
            {" ("}
            {value === "all" ? photos.length : photos.filter((p) => p.status === value).length}
            {")"}
          </Button>
        ))}
      </div>

      {editable && filter === "pending" && pendingIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/50 px-4 py-3 text-sm">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={batchPending}
            onClick={() =>
              setSelectedIds(validSelectedIds.length === pendingIds.length ? [] : pendingIds)
            }
          >
            {validSelectedIds.length === pendingIds.length
              ? t("clearSelection")
              : t("selectAllPending", { count: pendingIds.length })}
          </Button>
          {validSelectedIds.length > 0 ? (
            <>
              <Button
                type="button"
                size="sm"
                disabled={batchPending}
                onClick={() => runBatch(validSelectedIds, "approved")}
              >
                {t("approveSelected", { count: validSelectedIds.length })}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={batchPending}
                onClick={() => {
                  if (
                    window.confirm(t("confirmRejectSelected", { count: validSelectedIds.length }))
                  ) {
                    runBatch(validSelectedIds, "rejected");
                  }
                }}
              >
                {t("rejectSelected", { count: validSelectedIds.length })}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={batchPending}
              onClick={() => {
                if (window.confirm(t("confirmApproveAll", { count: pendingIds.length }))) {
                  runBatch(pendingIds, "approved");
                }
              }}
            >
              {t("approveAllPending", { count: pendingIds.length })}
            </Button>
          )}
          {batchError ? (
            <span role="alert" className="text-xs font-semibold text-late">
              {t(`errors.${batchError}`)}
            </span>
          ) : null}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {visible.map((photo) => (
            <PhotoCard
              key={photo.id}
              weddingId={weddingId}
              photo={photo}
              editable={editable}
              selectable={editable && filter === "pending" && photo.status === "pending"}
              selected={validSelectedIds.includes(photo.id)}
              onToggleSelect={() => toggleOne(photo.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
