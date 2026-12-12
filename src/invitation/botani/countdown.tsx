"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
}

/** Detik epoch, stabil dalam satu detik supaya useSyncExternalStore tidak berputar. */
function getSnapshot() {
  return Math.floor(Date.now() / 1000);
}

function getServerSnapshot() {
  return null;
}

export type CountdownLabels = {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  done: string;
};

/** Hitung mundur ke sesi acara pertama. Sebelum hidrasi menampilkan strip, bukan angka palsu. */
export function Countdown({ targetIso, labels }: { targetIso: string; labels: CountdownLabels }) {
  const nowSec = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const target = Math.floor(new Date(targetIso).getTime() / 1000);
  if (Number.isNaN(target)) return null;

  if (nowSec !== null && nowSec >= target) {
    return <p className="bt-display text-center text-3xl italic">{labels.done}</p>;
  }

  const remaining = nowSec === null ? null : Math.max(0, target - nowSec);
  const cells: { key: string; label: string; value: number | null }[] = [
    {
      key: "d",
      label: labels.days,
      value: remaining === null ? null : Math.floor(remaining / 86400),
    },
    {
      key: "h",
      label: labels.hours,
      value: remaining === null ? null : Math.floor((remaining % 86400) / 3600),
    },
    {
      key: "m",
      label: labels.minutes,
      value: remaining === null ? null : Math.floor((remaining % 3600) / 60),
    },
    { key: "s", label: labels.seconds, value: remaining === null ? null : remaining % 60 },
  ];

  return (
    <div
      className="bt-count"
      role="group"
      aria-label={`${labels.days}, ${labels.hours}, ${labels.minutes}, ${labels.seconds}`}
    >
      {cells.map((cell) => (
        <div key={cell.key}>
          <span className="bt-count-num">
            {cell.value === null ? " " : String(cell.value).padStart(2, "0")}
          </span>
          <span className="bt-label bt-muted mt-2 block text-[0.65rem]">{cell.label}</span>
        </div>
      ))}
    </div>
  );
}
