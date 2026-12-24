"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RefreshStatusButton() {
  const router = useRouter();
  const [pending, startRefresh] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => startRefresh(() => router.refresh())}
    >
      {pending ? "Memeriksa…" : "Cek status"}
    </Button>
  );
}
