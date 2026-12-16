"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  loadCachedGuests,
  loadCheckinQueue,
  loadCrewSession,
  saveCachedGuests,
  saveCheckinQueue,
  saveCrewSession,
} from "./idb";
import {
  filterLocalGuests,
  flushOfflineQueue,
  mergeDeltaGuests,
  type CheckinSyncItemResult,
  type CrewCachedGuest,
  type CrewSessionInfo,
  type QueuedCheckinOp,
} from "./sync";

export type CrewViewMode = "home" | "scan" | "search" | "walk_in" | "gladi";

const GLADI_MOCK_GUESTS: CrewCachedGuest[] = [
  {
    id: "gladi-1",
    name: "Budi Pratama (Latihan)",
    nameNormalized: "budi pratama (latihan)",
    category: "vip",
    side: "groom",
    paxQuota: 2,
    notes: "Meja VIP 1 — contoh catatan latihan",
    qrToken: "GLADI-QR-BUDI-001",
    sessionIds: ["gladi-session"],
    checkedInSessionIds: [],
  },
  {
    id: "gladi-2",
    name: "Siti Rahma (Latihan)",
    nameNormalized: "siti rahma (latihan)",
    category: "family",
    side: "bride",
    paxQuota: 4,
    notes: "Keluarga inti",
    qrToken: "GLADI-QR-SITI-002",
    sessionIds: ["gladi-session"],
    checkedInSessionIds: [],
  },
];

function newOpId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "00000000-0000-4000-8000-000000000001";
}

export function CrewPwaApp({ token, mode }: { token: string; mode: CrewViewMode }) {
  const t = useTranslations("crew");
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<CrewSessionInfo | null>(null);
  const [guests, setGuests] = useState<CrewCachedGuest[]>([]);
  const [queue, setQueue] = useState<QueuedCheckinOp[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<{ kind: "info" | "warn" | "error"; text: string } | null>(
    null,
  );

  // Login form state
  const [pin, setPin] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Scan / Search / Walk-in form state
  const [searchQuery, setSearchQuery] = useState("");
  const [manualQr, setManualQr] = useState("");
  const [paxActual, setPaxActual] = useState(1);
  const [withEnvelope, setWithEnvelope] = useState(false);
  const [envelopeLabel, setEnvelopeLabel] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [cameraActive, setCameraActive] = useState(false);

  // Gladi (100% local, zero server calls)
  const [gladiGuests, setGladiGuests] = useState<CrewCachedGuest[]>(GLADI_MOCK_GUESTS);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === "gladi") return;
    let active = true;
    void Promise.all([
      loadCrewSession(token),
      loadCachedGuests(token),
      loadCheckinQueue(token),
    ]).then(([savedSession, savedGuests, savedQueue]) => {
      if (!active) return;
      setSession(savedSession);
      setGuests(savedGuests);
      setQueue(savedQueue);
      if (savedSession?.sessions[0]) {
        setSelectedSessionId(savedSession.sessions[0].id);
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [token, mode]);

  const syncWithServer = useCallback(
    async (
      activeSession: CrewSessionInfo,
      currentQueue: QueuedCheckinOp[],
      currentGuests: CrewCachedGuest[],
    ) => {
      if (mode === "gladi" || syncing) return;
      setSyncing(true);
      try {
        // 1. Flush antrean check-in offline
        let nextQueue = currentQueue;
        if (currentQueue.length > 0) {
          const flushed = await flushOfflineQueue(currentQueue, async (batch) => {
            const res = await fetch("/api/crew/checkins", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${activeSession.sessionToken}`,
              },
              body: JSON.stringify({ items: batch }),
            });
            if (!res.ok) throw new Error("sync_failed");
            const json = (await res.json()) as { results: CheckinSyncItemResult[] };
            return json.results;
          });
          nextQueue = flushed.remaining;
          setQueue(nextQueue);
          await saveCheckinQueue(token, nextQueue);

          const dup = flushed.results.find((r) => r.status === "duplicate");
          if (dup?.existingCheckin) {
            setBanner({
              kind: "warn",
              text: t("duplicateAlert", {
                device: dup.existingCheckin.deviceName,
                pax: dup.existingCheckin.paxActual,
              }),
            });
          }
        }

        // 2. Pull delta tamu & check-in dari perangkat lain
        const sinceQuery = activeSession.lastSyncAt
          ? `?since=${encodeURIComponent(activeSession.lastSyncAt)}`
          : "";
        const guestsRes = await fetch(`/api/crew/guests${sinceQuery}`, {
          headers: { authorization: `Bearer ${activeSession.sessionToken}` },
        });
        if (guestsRes.ok) {
          const delta = (await guestsRes.json()) as {
            serverTime: string;
            sessions: { id: string; name: string; kind: string }[];
            guests: CrewCachedGuest[];
            activeCheckins: { guestId: string; eventSessionId: string }[];
          };
          const merged = mergeDeltaGuests(currentGuests, delta.guests, delta.activeCheckins);
          setGuests(merged);
          await saveCachedGuests(token, merged);

          const updatedSession: CrewSessionInfo = {
            ...activeSession,
            sessions: delta.sessions.length > 0 ? delta.sessions : activeSession.sessions,
            lastSyncAt: delta.serverTime,
          };
          setSession(updatedSession);
          await saveCrewSession(updatedSession);
        }
      } catch {
        // Tetap aman saat offline — antrean tersimpan di IndexedDB.
      } finally {
        setSyncing(false);
      }
    },
    [mode, syncing, t, token],
  );

  // Delta sync periodik setiap 10 detik + saat online kembali.
  useEffect(() => {
    if (mode === "gladi" || !session) return;
    const run = () => {
      if (navigator.onLine) {
        void syncWithServer(session, queue, guests);
      }
    };
    const timer = window.setInterval(run, 10_000);
    window.addEventListener("online", run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", run);
    };
  }, [mode, session, queue, guests, syncWithServer]);

  async function enqueueCheckin(op: QueuedCheckinOp, guestForWarning?: CrewCachedGuest) {
    if (guestForWarning && op.paxActual > guestForWarning.paxQuota) {
      const ok = window.confirm(
        t("overQuotaConfirm", { actual: op.paxActual, quota: guestForWarning.paxQuota }),
      );
      if (!ok) return;
    }

    // Tandai lokal secara optimistik
    if (op.guestId) {
      const updatedGuests = guests.map((g) =>
        g.id === op.guestId && !g.checkedInSessionIds.includes(op.eventSessionId)
          ? { ...g, checkedInSessionIds: [...g.checkedInSessionIds, op.eventSessionId] }
          : g,
      );
      setGuests(updatedGuests);
      await saveCachedGuests(token, updatedGuests);
    }

    const nextQueue = [...queue, op];
    setQueue(nextQueue);
    await saveCheckinQueue(token, nextQueue);
    setBanner({ kind: "info", text: t("queuedNotice") });

    if (session && navigator.onLine) {
      void syncWithServer(session, nextQueue, guests);
    }
  }

  // Camera QR scan loop via jsQR
  const handleQrDetected = useCallback(
    (code: string) => {
      if (!selectedSessionId) return;
      const found = guests.find((g) => g.qrToken === code);
      if (found && found.checkedInSessionIds.includes(selectedSessionId)) {
        setBanner({ kind: "warn", text: t("alreadyCheckedInLocal", { name: found.name }) });
        return;
      }
      void enqueueCheckin(
        {
          clientOpId: newOpId(),
          eventSessionId: selectedSessionId,
          method: "qr",
          guestId: found?.id,
          qrToken: code,
          paxActual,
          checkedInAt: new Date().toISOString(),
          ...(withEnvelope
            ? { giftKind: "envelope_cash" as const, giftLabel: envelopeLabel.trim() }
            : {}),
        },
        found,
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [guests, selectedSessionId, paxActual, withEnvelope, envelopeLabel, queue, session],
  );

  useEffect(() => {
    if (mode !== "scan" || !cameraActive) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const tick = () => {
          if (cancelled) return;
          const canvas = canvasRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data) {
                setCameraActive(false);
                handleQrDetected(decoded.data);
                return;
              }
            }
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      } catch {
        setCameraActive(false);
        setBanner({ kind: "error", text: t("cameraDenied") });
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [mode, cameraActive, handleQrDetected, t]);

  async function handlePinLogin(event: React.FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/crew/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, pin: pin.trim(), deviceName: deviceName.trim() }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        sessionToken?: string;
        deviceId?: string;
        weddingName?: string;
        sessions?: { id: string; name: string; kind: string }[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.sessionToken || !json.deviceId) {
        setAuthError(json.error ?? "invalid_pin");
        return;
      }
      const nextSession: CrewSessionInfo = {
        tokenKey: token,
        sessionToken: json.sessionToken,
        deviceId: json.deviceId,
        deviceName: deviceName.trim(),
        weddingName: json.weddingName ?? "",
        sessions: json.sessions ?? [],
        lastSyncAt: null,
      };
      setSession(nextSession);
      await saveCrewSession(nextSession);
      if (nextSession.sessions[0]) setSelectedSessionId(nextSession.sessions[0].id);
      void syncWithServer(nextSession, [], []);
    } catch {
      setAuthError("server_error");
    } finally {
      setLoggingIn(false);
    }
  }

  const filteredGuests = useMemo(
    () => filterLocalGuests(guests, searchQuery),
    [guests, searchQuery],
  );

  // --- Mode Gladi (100% lokal, tanpa panggilan server!) ---
  if (mode === "gladi") {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-6">
        <div className="rounded-xl border border-primary bg-primary/10 p-4 text-sm font-semibold text-brand-text">
          {t("gladi.banner")}
        </div>
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-extrabold">{t("gladi.title")}</h1>
          <Link href={`/crew/${token}`} className="text-sm font-medium text-brand-text underline">
            {t("nav.home")}
          </Link>
        </div>
        <ul className="flex flex-col gap-3">
          {gladiGuests.map((g) => {
            const done = g.checkedInSessionIds.includes("gladi-session");
            return (
              <li
                key={g.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card p-4"
              >
                <div>
                  <p className="font-semibold">{g.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Kuota {g.paxQuota} pax · {g.notes}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={done ? "outline" : "default"}
                  onClick={() => {
                    setGladiGuests((prev) =>
                      prev.map((item) =>
                        item.id === g.id
                          ? { ...item, checkedInSessionIds: done ? [] : ["gladi-session"] }
                          : item,
                      ),
                    );
                  }}
                >
                  {done ? t("gladi.resetGuest") : t("gladi.simulateCheckin")}
                </Button>
              </li>
            );
          })}
        </ul>
      </main>
    );
  }

  if (!ready) {
    return (
      <main className="p-8 text-center text-sm text-muted-foreground">
        <p>{t("loading")}</p>
      </main>
    );
  }

  // --- Belum login perangkat: form PIN + nama perangkat ---
  if (!session) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
        <header className="flex flex-col gap-1 text-center">
          <h1 className="font-heading text-2xl font-extrabold">{t("login.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("login.lead")}</p>
        </header>
        <form
          onSubmit={handlePinLogin}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-6"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="crew-device-name">{t("login.deviceName")}</Label>
            <Input
              id="crew-device-name"
              required
              maxLength={80}
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder={t("login.devicePlaceholder")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="crew-pin">{t("login.pin")}</Label>
            <Input
              id="crew-pin"
              required
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="123456"
            />
          </div>
          {authError ? (
            <p role="alert" className="text-sm font-semibold text-soon">
              {t(
                (authError === "locked"
                  ? "errors.locked"
                  : authError === "expired"
                    ? "errors.expired"
                    : authError === "revoked"
                      ? "errors.revoked"
                      : authError === "rate_limited"
                        ? "errors.rateLimited"
                        : "errors.invalidPin") as "errors.invalidPin",
              )}
            </p>
          ) : null}
          <Button type="submit" disabled={loggingIn}>
            {loggingIn ? t("login.submitting") : t("login.submit")}
          </Button>
          <Link
            href={`/crew/${token}/gladi`}
            className="text-center text-xs text-muted-foreground underline"
          >
            {t("nav.gladi")}
          </Link>
        </form>
      </main>
    );
  }

  const base = `/crew/${token}`;
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card p-4">
        <div>
          <p className="text-xs text-muted-foreground">{session.deviceName}</p>
          <h1 className="font-heading text-xl font-extrabold">{session.weddingName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-line bg-background px-2.5 py-1 text-xs">
            {t("queueCount", { count: queue.length })}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={syncing}
            onClick={() => void syncWithServer(session, queue, guests)}
          >
            {syncing ? t("syncing") : t("syncNow")}
          </Button>
        </div>
      </header>

      {session.sessions.length > 0 ? (
        <div className="flex items-center gap-2">
          <Label htmlFor="crew-active-session" className="shrink-0 text-xs">
            {t("activeSession")}
          </Label>
          <select
            id="crew-active-session"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="h-10 flex-1 rounded-lg border border-input bg-card px-3 text-sm"
          >
            {session.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <nav className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-card p-1 text-center text-xs font-medium">
        {(
          [
            ["home", base],
            ["scan", `${base}/scan`],
            ["search", `${base}/cari`],
            ["walk_in", `${base}/tamu-baru`],
            ["gladi", `${base}/gladi`],
          ] as const
        ).map(([key, href]) => (
          <Link
            key={key}
            href={href}
            className={`rounded-lg py-2 ${
              mode === key ? "bg-primary text-white" : "text-muted-foreground hover:bg-background"
            }`}
          >
            {t(`nav.${key}`)}
          </Link>
        ))}
      </nav>

      {banner ? (
        <p
          role="status"
          className={`rounded-xl border p-3 text-sm font-medium ${
            banner.kind === "error"
              ? "border-late bg-late/10 text-late"
              : banner.kind === "warn"
                ? "border-soon bg-soon/10 text-soon"
                : "border-primary/40 bg-primary/10 text-brand-text"
          }`}
        >
          {banner.text}
        </p>
      ) : null}

      {mode === "home" ? (
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-card p-5">
            <p className="text-xs text-muted-foreground">{t("cachedGuests")}</p>
            <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">
              {guests.length}
            </p>
          </div>
          <div className="rounded-xl border border-line bg-card p-5">
            <p className="text-xs text-muted-foreground">{t("checkedInSession")}</p>
            <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">
              {guests.filter((g) => g.checkedInSessionIds.includes(selectedSessionId)).length}
            </p>
          </div>
        </section>
      ) : null}

      {mode === "scan" ? (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-extrabold">{t("scan.title")}</h2>
            <Button
              type="button"
              variant={cameraActive ? "outline" : "default"}
              onClick={() => setCameraActive((v) => !v)}
            >
              {cameraActive ? t("scan.stopCamera") : t("scan.startCamera")}
            </Button>
          </div>
          {cameraActive ? (
            <div className="overflow-hidden rounded-xl border border-line bg-black">
              <video ref={videoRef} playsInline muted className="w-full" />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="scan-pax">{t("paxActual")}</Label>
              <Input
                id="scan-pax"
                type="number"
                min={1}
                max={50}
                value={paxActual}
                onChange={(e) => setPaxActual(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={withEnvelope}
                onChange={(e) => setWithEnvelope(e.target.checked)}
              />
              <span>{t("envelopeReceived")}</span>
            </label>
          </div>
          {withEnvelope ? (
            <Input
              value={envelopeLabel}
              onChange={(e) => setEnvelopeLabel(e.target.value)}
              placeholder={t("envelopeLabelPlaceholder")}
              aria-label={t("envelopeLabelPlaceholder")}
            />
          ) : null}
          <form
            className="flex gap-2 border-t border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = manualQr.trim();
              if (!trimmed) return;
              handleQrDetected(trimmed);
              setManualQr("");
            }}
          >
            <Input
              value={manualQr}
              onChange={(e) => setManualQr(e.target.value)}
              placeholder={t("scan.manualQrPlaceholder")}
              aria-label={t("scan.manualQrPlaceholder")}
            />
            <Button type="submit">{t("scan.manualSubmit")}</Button>
          </form>
        </section>
      ) : null}

      {mode === "search" ? (
        <section className="flex flex-col gap-4">
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("search.placeholder")}
            aria-label={t("search.placeholder")}
          />
          <ul className="flex flex-col gap-2">
            {filteredGuests.map((guest) => {
              const checked = guest.checkedInSessionIds.includes(selectedSessionId);
              return (
                <li
                  key={guest.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{guest.name}</span>
                      {guest.category === "vip" ? (
                        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-brand-text">
                          VIP
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Kuota {guest.paxQuota} pax{guest.notes ? ` · ${guest.notes}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    disabled={checked || !selectedSessionId}
                    onClick={() =>
                      void enqueueCheckin(
                        {
                          clientOpId: newOpId(),
                          eventSessionId: selectedSessionId,
                          method: "manual",
                          guestId: guest.id,
                          paxActual: guest.paxQuota,
                          checkedInAt: new Date().toISOString(),
                        },
                        guest,
                      )
                    }
                  >
                    {checked ? t("search.alreadyCheckedIn") : t("search.checkInNow")}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {mode === "walk_in" ? (
        <form
          className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!walkInName.trim() || !selectedSessionId) return;
            void enqueueCheckin({
              clientOpId: newOpId(),
              eventSessionId: selectedSessionId,
              method: "walk_in",
              walkInName: walkInName.trim(),
              paxActual,
              checkedInAt: new Date().toISOString(),
              ...(withEnvelope
                ? { giftKind: "envelope_cash" as const, giftLabel: envelopeLabel.trim() }
                : {}),
            });
            setWalkInName("");
            setEnvelopeLabel("");
          }}
        >
          <h2 className="font-heading text-lg font-extrabold">{t("walkIn.title")}</h2>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="walkin-name">{t("walkIn.name")}</Label>
            <Input
              id="walkin-name"
              required
              maxLength={120}
              value={walkInName}
              onChange={(e) => setWalkInName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="walkin-pax">{t("paxActual")}</Label>
            <Input
              id="walkin-pax"
              type="number"
              min={1}
              max={50}
              value={paxActual}
              onChange={(e) => setPaxActual(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={withEnvelope}
              onChange={(e) => setWithEnvelope(e.target.checked)}
            />
            <span>{t("envelopeReceived")}</span>
          </label>
          <Button type="submit">{t("walkIn.submit")}</Button>
        </form>
      ) : null}
    </div>
  );
}
