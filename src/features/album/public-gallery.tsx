"use client";

import { LightboxGroup, LightboxTrigger } from "@/invitation/shared/lightbox";

export function PublicAlbumGallery({
  photos,
}: {
  photos: { url: string; uploaderName: string }[];
}) {
  if (photos.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
        Belum ada foto yang ditampilkan.
      </p>
    );
  }

  const images = photos.map((photo, index) => ({
    url: photo.url,
    alt: photo.uploaderName ? `Foto oleh ${photo.uploaderName}` : `Foto tamu ${index + 1}`,
  }));

  return (
    <LightboxGroup
      images={images}
      labels={{
        close: "Tutup foto",
        prev: "Foto sebelumnya",
        next: "Foto berikutnya",
      }}
    >
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {photos.map((photo, index) => {
          const alt = images[index]!.alt;
          return (
            <li key={`${photo.url}-${index}`} className="flex flex-col gap-1.5">
              <LightboxTrigger index={index} label={`Perbesar ${alt}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage */}
                <img
                  src={photo.url}
                  alt={alt}
                  loading="lazy"
                  className="aspect-square w-full rounded-2xl border border-border object-cover"
                />
              </LightboxTrigger>
              {photo.uploaderName ? (
                <p className="truncate px-1 text-xs text-muted-foreground">{photo.uploaderName}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </LightboxGroup>
  );
}
