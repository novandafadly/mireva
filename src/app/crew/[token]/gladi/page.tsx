import { Suspense } from "react";
import type { Metadata } from "next";
import { CrewPwaApp } from "@/features/crew/crew-app";

export const metadata: Metadata = {
  title: "Mode Gladi — Mode Crew",
  robots: { index: false, follow: false },
};

async function CrewGladiContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CrewPwaApp token={token} mode="gladi" />;
}

export default function CrewGladiPage({ params }: PageProps<"/crew/[token]/gladi">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CrewGladiContent params={params} />
    </Suspense>
  );
}
