import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicAlbumUpload } from "@/features/album/public-upload";
import { getPublicAlbum } from "@/features/album/queries";
import { getTurnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Album Pernikahan",
  robots: { index: false, follow: false },
};

async function PublicAlbumContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const album = await getPublicAlbum(slug);
  if (!album) notFound();

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">
            Album Pernikahan
          </p>
          <h1 className="font-heading text-3xl font-extrabold">{album.displayName}</h1>
        </div>
        <Link href={`/u/${slug}`} className="text-sm font-semibold text-brand-text underline">
          Kembali ke Undangan
        </Link>
      </header>

      <PublicAlbumUpload slug={slug} turnstileSiteKey={getTurnstileSiteKey()} />

      {album.photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada foto yang ditampilkan.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {album.photos.map((photo) => (
            <li key={photo.url}>
              {/* eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage */}
              <img
                src={photo.url}
                alt={photo.uploaderName ? `Foto oleh ${photo.uploaderName}` : "Foto tamu"}
                loading="lazy"
                className="aspect-square w-full rounded-lg border object-cover"
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

export default function PublicAlbumPage({ params }: PageProps<"/u/[slug]/album">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <PublicAlbumContent params={params} />
    </Suspense>
  );
}
