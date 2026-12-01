import { Suspense } from "react";
import type { Metadata } from "next";
import { CrewPwaApp } from "@/features/crew/crew-app";

export const metadata: Metadata = {
  title: "Scan QR — Mode Crew",
  robots: { index: false, follow: false },
};

async function CrewScanContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CrewPwaApp token={token} mode="scan" />;
}

export default function CrewScanPage({ params }: PageProps<"/crew/[token]/scan">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CrewScanContent params={params} />
    </Suspense>
  );
}
