import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicRegistryClient } from "@/features/registry/public-client";
import { getPublicRegistryBySlug } from "@/features/registry/queries";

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

  const inviteToken = typeof query.to === "string" && query.to.length >= 22 ? query.to : undefined;

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">
            Wishlist Kado
          </p>
          <h1 className="font-heading text-3xl font-extrabold">{data.weddingName}</h1>
        </div>
        <Link
          href={
            inviteToken
              ? `/u/${data.slug}?to=${encodeURIComponent(inviteToken)}`
              : `/u/${data.slug}`
          }
          className="text-sm font-semibold text-brand-text underline"
        >
          Kembali ke Undangan
        </Link>
      </header>

      <PublicRegistryClient slug={data.slug} inviteToken={inviteToken} initialItems={data.items} />
    </main>
  );
}

export default function PublicRegistryPage({ params, searchParams }: PageProps<"/u/[slug]/kado">) {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-background" />}>
      <PublicRegistryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
