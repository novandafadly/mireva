"use client";

import { useState } from "react";
import { copyText } from "./compat";
import "./shared.css";

export function CopyAddressButton({
  venueName,
  venueAddress,
  label,
  copiedLabel,
  failedLabel,
  className,
}: {
  venueName: string;
  venueAddress: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
  className?: string;
}) {
  const [ok, setOk] = useState<boolean | null>(null);
  const fullText = [venueName, venueAddress].filter(Boolean).join(", ");
  if (!fullText) return null;

  return (
    <>
      <button
        type="button"
        className={className ?? "iv-btn"}
        onClick={() => void copyText(fullText).then(setOk)}
      >
        {label}
      </button>
      {ok !== null ? (
        <span role="status" className="iv-addr-status">
          {ok ? copiedLabel : failedLabel}
        </span>
      ) : null}
    </>
  );
}
