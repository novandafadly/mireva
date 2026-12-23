import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { buttonVariants } from "@/components/ui/button";
import { PublicAlbumUpload } from "@/features/album/public-upload";
import { getPublicAlbum } from "@/features/album/queries";
import { guestPageThemeVars } from "@/invitation/templates/theme";
import { getTurnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Album Pernikahan",
  robots: { index: false, follow: false },
};

async function PublicAlbumContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const album = await getPublicAlbum(slug);
  if (!album) notFound();

  const guestTheme = guestPageThemeVars(album.templateKey, album.theme);

  return (
    <div style={guestTheme.vars} className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <header className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-card md:p-8">
          <BotanicalFlourish className="absolute -right-8 -bottom-6 h-40 w-56 text-brand-text/20" />
          <div className="relative">
            <p className="text-xs font-semibold text-brand-text">Album Pernikahan</p>
            <h1
              className={`mt-1 ${guestTheme.template.fontClass} text-4xl leading-tight font-normal tracking-[-0.02em] md:text-5xl`}
            >
              {album.displayName}
            </h1>
          </div>
          <Link
            href={`/u/${slug}`}
            className={`relative ${buttonVariants({ variant: "outline", size: "sm" })}`}
          >
            ← Kembali ke Undangan
          </Link>
        </header>

        <PublicAlbumUpload slug={slug} turnstileSiteKey={getTurnstileSiteKey()} />

        {album.photos.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            Belum ada foto yang ditampilkan.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {album.photos.map((photo) => (
              <li key={photo.url}>
                {/* eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage */}
                <img
                  src={photo.url}
                  alt={photo.uploaderName ? `Foto oleh ${photo.uploaderName}` : "Foto tamu"}
                  loading="lazy"
                  className="aspect-square w-full rounded-2xl border border-border object-cover"
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function PublicAlbumPage({ params }: PageProps<"/u/[slug]/album">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <PublicAlbumContent params={params} />
    </Suspense>
  );
}
