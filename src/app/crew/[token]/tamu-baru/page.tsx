import { Suspense } from "react";
import type { Metadata } from "next";
import { CrewPwaApp } from "@/features/crew/crew-app";

export const metadata: Metadata = {
  title: "Tamu Baru — Mode Crew",
  robots: { index: false, follow: false },
};

async function CrewWalkInContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CrewPwaApp token={token} mode="walk_in" />;
}

export default function CrewWalkInPage({ params }: PageProps<"/crew/[token]/tamu-baru">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CrewWalkInContent params={params} />
    </Suspense>
  );
}
