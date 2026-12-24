import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { buttonVariants } from "@/components/ui/button";
import { PublicAlbumGallery } from "@/features/album/public-gallery";
import { PublicAlbumUpload } from "@/features/album/public-upload";
import { getPublicAlbum } from "@/features/album/queries";
import { guestPageThemeVars } from "@/invitation/templates/theme";
import { getTurnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Album Pernikahan",
  robots: { index: false, follow: false },
};

async function PublicAlbumContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const album = await getPublicAlbum(slug);
  if (!album) notFound();

  const guestTheme = guestPageThemeVars(album.templateKey, album.theme);
  const inviteToken = typeof query.to === "string" && query.to.length >= 22 ? query.to : undefined;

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
            href={inviteToken ? `/u/${slug}?to=${encodeURIComponent(inviteToken)}` : `/u/${slug}`}
            className={`relative ${buttonVariants({ variant: "outline", size: "sm" })}`}
          >
            ← Kembali ke Undangan
          </Link>
        </header>

        {album.uploadEnabled ? (
          <PublicAlbumUpload slug={slug} turnstileSiteKey={getTurnstileSiteKey()} />
        ) : (
          <p className="rounded-2xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
            Pengunggahan foto tamu sedang tidak diaktifkan untuk acara ini.
          </p>
        )}

        <PublicAlbumGallery photos={album.photos} />
      </main>
    </div>
  );
}

export default function PublicAlbumPage({ params, searchParams }: PageProps<"/u/[slug]/album">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <PublicAlbumContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
