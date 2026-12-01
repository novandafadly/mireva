import { Suspense } from "react";
import type { Metadata } from "next";
import { CrewPwaApp } from "@/features/crew/crew-app";

export const metadata: Metadata = {
  title: "Cari Tamu — Mode Crew",
  robots: { index: false, follow: false },
};

async function CrewSearchContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CrewPwaApp token={token} mode="search" />;
}

export default function CrewSearchPage({ params }: PageProps<"/crew/[token]/cari">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CrewSearchContent params={params} />
    </Suspense>
  );
}
