"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { shiftRundownTimes } from "./actions";

/** Tombol geser jadwal berantai ±15 menit untuk seluruh item berjam di satu sesi. */
export function RundownShiftControls({
  weddingId,
  sessionId,
}: {
  weddingId: string;
  sessionId: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function shift(minutes: number) {
    setError(null);
    startTransition(async () => {
      const res = await shiftRundownTimes(weddingId, sessionId, minutes);
      if (res.error) setError("Gagal menggeser jadwal. Coba lagi.");
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => shift(-15)}
      >
        −15 mnt
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => shift(15)}
      >
        +15 mnt
      </Button>
      {error ? (
        <span role="alert" className="text-xs font-semibold text-late">
          {error}
        </span>
      ) : null}
    </div>
  );
}
