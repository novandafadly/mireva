import { Suspense } from "react";
import type { Metadata } from "next";
import { CrewPwaApp } from "@/features/crew/crew-app";

export const metadata: Metadata = {
  title: "Mode Crew",
  robots: { index: false, follow: false },
};

async function CrewRouteContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CrewPwaApp token={token} mode="home" />;
}

export default function CrewHomePage({ params }: PageProps<"/crew/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CrewRouteContent params={params} />
    </Suspense>
  );
}
