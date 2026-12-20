"use client";

import { useState } from "react";
import { copyText } from "../shared/compat";

export type SessionCardItem = {
  id: string;
  name: string;
  dateText: string | null;
  timeText: string | null;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
};

export type SessionTabsLabels = {
  openMaps: string;
  copyAddress: string;
  addressCopied: string;
  addressCopyFailed: string;
};

/**
 * Pemilih sesi acara interaktif (Akad / Resepsi) agar tamu langsung fokus pada
 * jadwal yang relevan tanpa menggulir daftar panjang, disertai tombol salin alamat.
 */
export function SinemaSessionTabs({
  sessions,
  labels,
}: {
  sessions: SessionCardItem[];
  labels: SessionTabsLabels;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [copyState, setCopyState] = useState<{ id: string; ok: boolean } | null>(null);

  if (sessions.length === 0) return null;
  const safeIndex = Math.min(activeIndex, sessions.length - 1);
  const active = sessions[safeIndex]!;

  async function handleCopyAddress(session: SessionCardItem) {
    const text = [session.venueName, session.venueAddress].filter(Boolean).join(", ");
    const ok = await copyText(text);
    setCopyState({ id: session.id, ok });
  }

  return (
    <div className="sh-session-wrap">
      {sessions.length > 1 ? (
        <div className="sh-tabbar" role="tablist" aria-label="Pilih sesi acara">
          {sessions.map((session, idx) => (
            <button
              key={session.id}
              type="button"
              role="tab"
              id={`sh-tab-${session.id}`}
              aria-selected={idx === safeIndex}
              aria-controls={`sh-panel-${session.id}`}
              className="sh-tab"
              onClick={() => {
                setActiveIndex(idx);
                setCopyState(null);
              }}
            >
              {session.name}
            </button>
          ))}
        </div>
      ) : null}

      <div
        role={sessions.length > 1 ? "tabpanel" : undefined}
        id={`sh-panel-${active.id}`}
        aria-labelledby={sessions.length > 1 ? `sh-tab-${active.id}` : undefined}
        className="sh-session-card"
      >
        {active.dateText || active.timeText ? (
          <p className="sh-mono sh-session-time">
            {[active.dateText, active.timeText].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <h3 className="sh-display sh-session-venue">{active.venueName || active.name}</h3>
        {active.venueAddress ? <p className="sh-session-addr">{active.venueAddress}</p> : null}

        <div className="sh-session-actions">
          {active.venueName || active.venueAddress ? (
            <button
              type="button"
              className="sh-btn-ghost"
              onClick={() => void handleCopyAddress(active)}
            >
              {labels.copyAddress}
            </button>
          ) : null}
          {active.mapsUrl ? (
            <a
              href={active.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sh-btn-ghost sh-btn-accent-outline"
            >
              {labels.openMaps}
            </a>
          ) : null}
        </div>
        {copyState?.id === active.id ? (
          <p role="status" className="sh-copy-status">
            {copyState.ok ? labels.addressCopied : labels.addressCopyFailed}
          </p>
        ) : null}
      </div>
    </div>
  );
}
