"use client";
import "./shared.css";

import { useId, useState } from "react";
import { copyText } from "./compat";

export type GiftLabels = {
  show: string;
  hide: string;
  copy: string;
  copied: string;
  copyFailed: string;
  holder: string;
  qrisAlt: string;
  downloadQris?: string;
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
  defaultOpen = false,
}: {
  accounts: GiftAccount[];
  qrisImageUrl: string;
  labels: GiftLabels;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [status, setStatus] = useState<{ index: number; ok: boolean } | null>(null);
  const panelId = useId();

  async function copy(index: number, value: string) {
    setStatus({ index, ok: await copyText(value) });
  }

  return (
    <div className="iv-gift">
      <button
        type="button"
        className="iv-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? labels.hide : labels.show}
      </button>

      <div id={panelId} hidden={!open} className="iv-gift-panel">
        {accounts.map((account, index) => (
          <div key={`${account.bankName}-${index}`} className="iv-account">
            <p className="iv-account-bank">{account.bankName}</p>
            <p className="iv-account-number">{account.accountNumber}</p>
            <p className="iv-account-holder">
              {labels.holder} {account.accountHolder}
            </p>
            <button
              type="button"
              className="iv-btn iv-account-copy"
              onClick={() => void copy(index, account.accountNumber)}
            >
              {labels.copy}
            </button>
            <p role="status" className="iv-copy-status">
              {status?.index === index ? (status.ok ? labels.copied : labels.copyFailed) : ""}
            </p>
          </div>
        ))}
        {qrisImageUrl ? (
          <div className="iv-qris-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrisImageUrl}
              alt={labels.qrisAlt}
              width={256}
              height={256}
              loading="lazy"
              className="iv-qris"
            />
            {labels.downloadQris ? (
              <a
                href={qrisImageUrl}
                download="qris-tanda-kasih.png"
                target="_blank"
                rel="noopener noreferrer"
                className="iv-btn iv-qris-download"
              >
                {labels.downloadQris}
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
