"use client";

import { useId, useState } from "react";

export type GiftLabels = {
  show: string;
  hide: string;
  copy: string;
  copied: string;
  copyFailed: string;
  holder: string;
  qrisAlt: string;
};

export type GiftAccount = { bankName: string; accountNumber: string; accountHolder: string };

/**
 * Tanda kasih: rekening disembunyikan di balik tombol (tidak memaksa tamu melihatnya),
 * nomor bisa disalin dengan satu ketukan. Hanya menampilkan informasi (D-022).
 */
export function GiftToggle({
  accounts,
  qrisImageUrl,
  labels,
}: {
  accounts: GiftAccount[];
  qrisImageUrl: string;
  labels: GiftLabels;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ index: number; ok: boolean } | null>(null);
  const panelId = useId();

  async function copy(index: number, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus({ index, ok: true });
    } catch {
      setStatus({ index, ok: false });
    }
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <button
        type="button"
        className="bt-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? labels.hide : labels.show}
      </button>

      <div id={panelId} hidden={!open} className="w-full">
        {accounts.map((account, index) => (
          <div key={`${account.bankName}-${index}`} className="bt-account">
            <p className="bt-label bt-muted">{account.bankName}</p>
            <p className="bt-account-number mt-1">{account.accountNumber}</p>
            <p className="bt-muted mt-1 text-sm">
              {labels.holder} {account.accountHolder}
            </p>
            <button
              type="button"
              className="bt-btn mt-3 w-full"
              onClick={() => void copy(index, account.accountNumber)}
            >
              {labels.copy}
            </button>
            <p role="status" className="mt-2 min-h-5 text-center text-sm">
              {status?.index === index ? (status.ok ? labels.copied : labels.copyFailed) : ""}
            </p>
          </div>
        ))}
        {qrisImageUrl ? (
          <div className="mt-4 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrisImageUrl}
              alt={labels.qrisAlt}
              width={256}
              height={256}
              loading="lazy"
              className="h-auto max-h-64 w-auto rounded border border-(--bt-line) bg-white p-2"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
