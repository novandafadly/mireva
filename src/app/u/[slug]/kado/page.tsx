import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { buttonVariants } from "@/components/ui/button";
import { getPublicGuestByToken } from "@/features/invitation/queries";
import { PublicRegistryClient } from "@/features/registry/public-client";
import { getPublicRegistryBySlug } from "@/features/registry/queries";
import { guestPageThemeVars } from "@/invitation/templates/theme";

export const metadata: Metadata = {
  title: "Wishlist Kado",
  robots: { index: false, follow: false },
};

async function PublicRegistryContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const data = await getPublicRegistryBySlug(slug);
  if (!data) notFound();

  const guestTheme = guestPageThemeVars(data.templateKey, data.theme);
  const inviteToken = typeof query.to === "string" && query.to.length >= 22 ? query.to : undefined;
  const guest = inviteToken ? await getPublicGuestByToken(data.weddingId, inviteToken, null) : null;

  return (
    <div style={guestTheme.vars} className="min-h-dvh bg-background text-foreground">
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <header className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-card md:p-8">
          <BotanicalFlourish className="absolute -right-8 -bottom-6 h-40 w-56 text-brand-text/20" />
          <div className="relative">
            <p className="text-xs font-semibold text-brand-text">Wishlist Kado</p>
            <h1
              className={`mt-1 ${guestTheme.template.fontClass} text-4xl leading-tight font-normal tracking-[-0.02em] md:text-5xl`}
            >
              {data.weddingName}
            </h1>
          </div>
          <Link
            href={
              inviteToken
                ? `/u/${data.slug}?to=${encodeURIComponent(inviteToken)}`
                : `/u/${data.slug}`
            }
            className={`relative ${buttonVariants({ variant: "outline", size: "sm" })}`}
          >
            ← Kembali ke Undangan
          </Link>
        </header>

        <PublicRegistryClient
          slug={data.slug}
          inviteToken={inviteToken}
          prefillName={guest?.name}
          giftInfo={data.giftInfo}
          initialItems={data.items}
        />
      </main>
    </div>
  );
}

export default function PublicRegistryPage({ params, searchParams }: PageProps<"/u/[slug]/kado">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <PublicRegistryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
