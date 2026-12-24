"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Radio, RefreshCw, ShieldCheck, AlertTriangle } from "lucide-react";

type ProbeState = "checking" | "ok" | "degraded";

type StatusSnapshot = {
  app: ProbeState;
  ready: ProbeState;
  checkedAt: string | null;
};

const LABEL: Record<ProbeState, string> = {
  checking: "Memeriksa…",
  ok: "Berjalan normal",
  degraded: "Perlu perhatian",
};

function badgeColors(state: ProbeState) {
  if (state === "ok") {
    return { backgroundColor: "var(--lp-lime)", color: "var(--lp-lime-ink)" };
  }
  if (state === "degraded") {
    return { backgroundColor: "#fde2e6", color: "#9b142c" };
  }
  return { backgroundColor: "var(--lp-bg-alt)", color: "var(--lp-ink-2)" };
}

export function LiveStatusCards() {
  const [snapshot, setSnapshot] = useState<StatusSnapshot>({
    app: "checking",
    ready: "checking",
    checkedAt: null,
  });
  const [refreshing, setRefreshing] = useState(false);

  const runProbe = useCallback(async () => {
    setRefreshing(true);
    let app: ProbeState = "degraded";
    let ready: ProbeState = "degraded";

    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      app = res.ok ? "ok" : "degraded";
    } catch {
      app = "degraded";
    }

    try {
      const res = await fetch("/api/health/ready", { cache: "no-store" });
      ready = res.ok ? "ok" : "degraded";
    } catch {
      ready = "degraded";
    }

    const now = new Date();
    const formatted = new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(now);

    setSnapshot({ app, ready, checkedAt: `${formatted} WIB` });
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void runProbe();
    }, 0);
    return () => window.clearTimeout(id);
  }, [runProbe]);

  const cards = [
    {
      icon: snapshot.app === "degraded" ? AlertTriangle : CheckCircle2,
      title: "Aplikasi Web",
      state: snapshot.app,
      body: "Server aplikasi web merespons lewat /api/health.",
    },
    {
      icon: snapshot.ready === "degraded" ? AlertTriangle : ShieldCheck,
      title: "Basis Data & Auth",
      state: snapshot.ready,
      body: "Koneksi Supabase Auth dan database diperiksa lewat /api/health/ready.",
    },
    {
      icon: Radio,
      title: "Mode Crew Offline",
      state: "ok" as ProbeState,
      body: "Check-in tetap berjalan lokal di perangkat walau jaringan venue terputus.",
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span style={{ color: "var(--lp-ink-muted)" }}>
          {snapshot.checkedAt
            ? `Pemeriksaan terakhir: ${snapshot.checkedAt}`
            : "Memeriksa layanan…"}
        </span>
        <button
          type="button"
          disabled={refreshing}
          onClick={() => void runProbe()}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 font-medium transition-opacity hover:opacity-80 disabled:opacity-50"
          style={{
            borderColor: "var(--lp-line)",
            backgroundColor: "var(--lp-surface-raised)",
            color: "var(--lp-ink)",
          }}
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          Cek ulang
        </button>
      </div>
      <section className="grid gap-4 sm:grid-cols-3">
        {cards.map(({ icon: Icon, title, state, body }) => (
          <div key={title} className="lp-card flex flex-col gap-3 rounded-3xl p-6">
            <div className="flex items-center justify-between gap-2">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full"
                style={badgeColors(state)}
                aria-hidden="true"
              >
                <Icon className="size-5" strokeWidth={1.8} />
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={badgeColors(state)}
              >
                {LABEL[state]}
              </span>
            </div>
            <h2 className="text-base font-medium" style={{ color: "var(--lp-ink)" }}>
              {title}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: "var(--lp-ink-2)" }}>
              {body}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
