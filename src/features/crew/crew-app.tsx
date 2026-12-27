"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import { BookOpen, Camera, Check, CloudOff, LogOut, QrCode, RefreshCw, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brand } from "@/config/brand";
import {
  adoptQueuesForWedding,
  clearCrewSession,
  loadCachedGuests,
  loadCrewQueueState,
  loadCrewSession,
  loadSessionChoice,
  saveCrewSession,
  saveSessionChoice,
  updateCachedGuests,
  updateCrewQueue,
} from "./idb";
import {
  applySyncResults,
  classifyScan,
  defaultPaxFor,
  dismissRejected,
  enqueueOp,
  filterLocalGuests,
  flushOfflineQueue,
  isInvitedToSession,
  markGuestCheckedIn,
  mergeDeltaGuests,
  pickInitialSessionId,
  rejectInvalidOps,
  sessionProgress,
  type CheckinSyncItemResult,
  type CrewCachedGuest,
  type CrewSessionInfo,
  type QueuedCheckinOp,
  type VoidedCheckinRef,
  type RejectedCheckin,
} from "./sync";
import { warmCrewPages } from "@/lib/sw-cache-rules";
import { CAMERA_CONSTRAINTS, cameraNeedsRestart, centerCropRect } from "./camera";
import {
  disambiguation,
  fetchWithTimeout,
  loginErrorKey,
  syncStatus,
  type SyncAttempt,
  feedbackProfile,
  type FeedbackKind,
} from "./ui-state";

export type CrewViewMode = "home" | "scan" | "search" | "walk_in" | "gladi";

type LastScanSummary = {
  name: string;
  category: "vip" | "family" | "regular";
  paxActual: number;
  paxQuota: number;
  notes: string;
  overQuota: boolean;
  notInvited: boolean;
};

function playFeedback(kind: FeedbackKind) {
  try {
    const profile = feedbackProfile(kind);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(profile.vibrate);
    }
    if (typeof window !== "undefined" && typeof window.AudioContext === "function") {
      const ctx = new window.AudioContext();
      let at = ctx.currentTime;
      for (const tone of profile.tones) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = tone.hz;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + tone.seconds);
        at += tone.seconds + 0.06;
      }
      window.setTimeout(
        () => {
          void ctx.close().catch(() => undefined);
        },
        Math.ceil((at - ctx.currentTime) * 1000) + 150,
      );
    }
  } catch {
    // Abaikan jika browser memblokir audio/getaran.
  }
}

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
  const [sessionRevoked, setSessionRevoked] = useState(false);
  const [guests, setGuests] = useState<CrewCachedGuest[]>([]);
  const [queue, setQueue] = useState<QueuedCheckinOp[]>([]);
  const [rejected, setRejected] = useState<RejectedCheckin[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [syncing, setSyncing] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<SyncAttempt>("none");
  const [online, setOnline] = useState(true);
  const [banner, setBanner] = useState<{ kind: "info" | "warn" | "error"; text: string } | null>(
    null,
  );
  const [lastScanCard, setLastScanCard] = useState<LastScanSummary | null>(null);

  // Login form state
  const [pin, setPin] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Scan / Search / Walk-in form state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchPaxRaw, setSearchPaxRaw] = useState("");
  const [manualQr, setManualQr] = useState("");
  const [paxActual, setPaxActual] = useState(1);
  // Selama belum diubah kru, jumlah hadir mengikuti RSVP atau kuota tamu yang dipindai.
  const [paxEdited, setPaxEdited] = useState(false);
  const [withEnvelope, setWithEnvelope] = useState(false);
  const [envelopeLabel, setEnvelopeLabel] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  // Naik setiap kali kamera perlu dimulai ulang (mis. HP dibuka dari kunci layar).
  const [cameraEpoch, setCameraEpoch] = useState(0);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [continuousScan, setContinuousScan] = useState(true);

  // Gladi (100% local, zero server calls)
  const [gladiGuests, setGladiGuests] = useState<CrewCachedGuest[]>(GLADI_MOCK_GUESTS);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number } | null>(null);
  // Sinkronisasi memakai ref agar tidak bergantung pada nilai render yang basi.
  const syncingRef = useRef(false);
  // Kamera membaca handler terbaru lewat ref supaya aliran video tidak dibuka ulang tiap state berubah.
  const handleQrRef = useRef<(code: string) => void>(() => undefined);

  useEffect(() => {
    if (mode === "gladi") return;
    let active = true;
    void Promise.all([
      loadCrewSession(token),
      loadCachedGuests(token),
      loadCrewQueueState(token),
    ]).then(([savedSession, savedGuests, savedQueue]) => {
      if (!active) return;
      setSession(savedSession);
      setGuests(savedGuests);
      setQueue(savedQueue.items);
      setRejected(savedQueue.rejected);
      if (savedSession) {
        setSelectedSessionId(pickInitialSessionId(savedSession.sessions, loadSessionChoice(token)));
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, [token, mode]);

  const syncWithServer = useCallback(
    async (activeSession: CrewSessionInfo) => {
      if (mode === "gladi" || syncingRef.current || sessionRevoked) return;
      syncingRef.current = true;
      setSyncing(true);
      let attemptFailed = false;
      try {
        // 1. Flush antrean check-in offline. Antrean dibaca ulang dari penyimpanan (bukan dari
        // render) dan hanya op yang dikonfirmasi server yang dihapus, sehingga check-in yang
        // masuk selama request berjalan tidak ikut hilang.
        const cleaned = await updateCrewQueue(token, (state) =>
          rejectInvalidOps(state, new Date().toISOString()),
        );
        setQueue(cleaned.items);
        setRejected(cleaned.rejected);

        if (cleaned.items.length > 0) {
          let unauthorized = false;
          const flushed = await flushOfflineQueue(cleaned.items, async (batch) => {
            const res = await fetchWithTimeout("/api/crew/checkins", {
              method: "POST",
              headers: {
                "content-type": "application/json",
                authorization: `Bearer ${activeSession.sessionToken}`,
              },
              body: JSON.stringify({ items: batch }),
            });
            if (res.status === 401) {
              unauthorized = true;
              throw new Error("unauthorized");
            }
            if (!res.ok) throw new Error("sync_failed");
            const json = (await res.json()) as { results: CheckinSyncItemResult[] };
            return json.results;
          });
          if (flushed.error !== undefined) attemptFailed = true;
          if (flushed.results.length > 0) {
            const next = await updateCrewQueue(token, (state) =>
              applySyncResults(state, flushed.results, new Date().toISOString()),
            );
            setQueue(next.items);
            setRejected(next.rejected);
          }
          if (unauthorized) {
            setSessionRevoked(true);
            setBanner({ kind: "error", text: t("sessionRevokedBanner") });
            return;
          }

          const rejectedCount = flushed.results.filter((r) => r.status === "rejected").length;
          const dup = flushed.results.find((r) => r.status === "duplicate");
          if (rejectedCount > 0) {
            setBanner({ kind: "error", text: t("rejectedNotice", { count: rejectedCount }) });
          } else if (dup?.existingCheckin) {
            setBanner({
              kind: "warn",
              text: t("duplicateAlert", {
                device: dup.existingCheckin.deviceName,
                pax: dup.existingCheckin.paxActual,
              }),
            });
          }
        }

        // 2. Pull delta tamu, check-in aktif, & check-in void dari perangkat lain / owner
        const sinceQuery = activeSession.lastSyncAt
          ? `?since=${encodeURIComponent(activeSession.lastSyncAt)}`
          : "";
        const guestsRes = await fetchWithTimeout(`/api/crew/guests${sinceQuery}`, {
          headers: { authorization: `Bearer ${activeSession.sessionToken}` },
        });
        if (guestsRes.status === 401) {
          setSessionRevoked(true);
          setBanner({ kind: "error", text: t("sessionRevokedBanner") });
          return;
        }
        if (!guestsRes.ok) attemptFailed = true;
        if (guestsRes.ok) {
          const delta = (await guestsRes.json()) as {
            serverTime: string;
            sessions: { id: string; name: string; kind: string }[];
            guests: CrewCachedGuest[];
            activeCheckins: { guestId: string; eventSessionId: string }[];
            voidedCheckins?: VoidedCheckinRef[];
            rsvps?: { guestId: string; eventSessionId: string; pax: number }[];
            weddingId?: string;
          };
          // Gabung ke cache TERBARU (bukan salinan sebelum request) agar tanda check-in lokal
          // yang dibuat selama sinkronisasi tidak tertimpa.
          const merged = await updateCachedGuests(token, (current) =>
            mergeDeltaGuests(
              current,
              delta.guests,
              delta.activeCheckins,
              delta.voidedCheckins ?? [],
              delta.rsvps ?? [],
            ),
          );
          setGuests(merged);
          const deltaWeddingId = delta.weddingId;
          if (deltaWeddingId) {
            const adopted = await adoptQueuesForWedding(token, deltaWeddingId).catch(() => null);
            if (adopted) {
              setQueue(adopted.items);
              setRejected(adopted.rejected);
            }
          }

          const updatedSession: CrewSessionInfo = {
            ...activeSession,
            sessions: delta.sessions.length > 0 ? delta.sessions : activeSession.sessions,
            lastSyncAt: delta.serverTime,
            ...(delta.weddingId ? { weddingId: delta.weddingId } : {}),
          };
          setSession(updatedSession);
          await saveCrewSession(updatedSession);
        }
      } catch {
        // Tetap aman saat offline: antrean tersimpan di IndexedDB. Lencana status memberi tahu kru.
        attemptFailed = true;
      } finally {
        syncingRef.current = false;
        setSyncing(false);
        setLastAttempt(attemptFailed ? "failed" : "ok");
      }
    },
    [mode, sessionRevoked, t, token],
  );

  // Status jaringan untuk lencana sinkron.
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Panaskan cache halaman crew selagi masih ada sinyal, supaya mode ini terbuka di lokasi tanpa
  // sinyal. Hanya mode crew yang boleh disimpan; antrean check-in ada di IndexedDB, bukan di sini.
  useEffect(() => {
    if (mode === "gladi" || typeof caches === "undefined" || !navigator.onLine) return;
    void warmCrewPages(token, caches, (url) => fetch(url, { credentials: "same-origin" })).catch(
      () => undefined,
    );
  }, [mode, token]);

  // Delta sync periodik setiap 10 detik + saat online kembali.
  useEffect(() => {
    if (mode === "gladi" || !session || sessionRevoked) return;
    const run = () => {
      if (navigator.onLine) {
        void syncWithServer(session);
      }
    };
    const timer = window.setInterval(run, 10_000);
    window.addEventListener("online", run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", run);
    };
  }, [mode, session, sessionRevoked, syncWithServer]);

  async function enqueueCheckin(
    op: QueuedCheckinOp,
    guestForWarning?: CrewCachedGuest,
  ): Promise<boolean> {
    const notInvited =
      guestForWarning != null && !isInvitedToSession(guestForWarning, op.eventSessionId);
    if (notInvited && guestForWarning) {
      const ok = window.confirm(t("notInvitedConfirm", { name: guestForWarning.name }));
      if (!ok) return false;
    }

    const overQuota = guestForWarning != null && op.paxActual > guestForWarning.paxQuota;
    if (overQuota && guestForWarning) {
      const ok = window.confirm(
        t("overQuotaConfirm", { actual: op.paxActual, quota: guestForWarning.paxQuota }),
      );
      if (!ok) return false;
    }

    // Catat op di antrean LEBIH DULU. Tamu baru ditandai hadir setelah antrean tersimpan, jadi
    // layar tidak pernah menyatakan "tersimpan" untuk check-in yang gagal ditulis.
    try {
      const state = await updateCrewQueue(token, (current) => enqueueOp(current, op));
      setQueue(state.items);
      setRejected(state.rejected);
    } catch {
      setBanner({ kind: "error", text: t("saveFailed") });
      return false;
    }

    const guestId = op.guestId;
    if (guestId) {
      const updatedGuests = await updateCachedGuests(token, (current) =>
        markGuestCheckedIn(current, guestId, op.eventSessionId),
      ).catch(() => null);
      if (updatedGuests) setGuests(updatedGuests);
    }
    playFeedback("success");
    setLastScanCard({
      name: guestForWarning?.name ?? op.walkInName ?? t("lastScan.unknownGuest"),
      category: guestForWarning?.category ?? "regular",
      paxActual: op.paxActual,
      paxQuota: guestForWarning?.paxQuota ?? op.paxActual,
      notes: guestForWarning?.notes ?? "",
      overQuota,
      notInvited,
    });
    setBanner({ kind: "info", text: t("queuedNotice") });
    // Nilai dari tamu sebelumnya tidak boleh terbawa ke pemindaian berikutnya.
    setPaxActual(1);
    setPaxEdited(false);
    setSearchPaxRaw("");
    setWithEnvelope(false);
    setEnvelopeLabel("");

    if (session && !sessionRevoked && navigator.onLine) {
      void syncWithServer(session);
    }
    return true;
  }

  async function clearRejected(clientOpId?: string) {
    const next = await updateCrewQueue(token, (state) => dismissRejected(state, clientOpId));
    setRejected(next.rejected);
  }

  function rejectedLabel(op: QueuedCheckinOp): string {
    if (op.walkInName) return op.walkInName;
    const guest = op.guestId ? guests.find((g) => g.id === op.guestId) : undefined;
    if (guest) return guest.name;
    return t("rejected.qrLabel", { suffix: (op.qrToken ?? "").slice(-4) });
  }

  function rejectedReason(reason: string): string {
    switch (reason) {
      case "guest_not_found":
        return t("rejected.reason.guest_not_found");
      case "invalid_qr":
        return t("rejected.reason.invalid_qr");
      case "invalid_session":
        return t("rejected.reason.invalid_session");
      case "invalid_op":
        return t("rejected.reason.invalid_op");
      default:
        return t("rejected.reason.other");
    }
  }

  async function handleSwitchDevice() {
    const keepQueue = queue.length > 0;
    const message = keepQueue
      ? t("switchDeviceQueueConfirm", { count: queue.length })
      : t("switchDeviceConfirm");
    if (!window.confirm(message)) return;
    await clearCrewSession(token, { keepQueue });
    setSession(null);
    setGuests([]);
    setSessionRevoked(false);
    setBanner(null);
    setLastScanCard(null);
    setCameraActive(false);
    if (!keepQueue) {
      setQueue([]);
      setRejected([]);
    }
  }

  // Camera QR scan loop via jsQR
  function handleQrDetected(rawCode: string) {
    if (!selectedSessionId) {
      setBanner({ kind: "warn", text: t("chooseSessionFirst") });
      return;
    }
    const code = rawCode.trim();
    const scan = classifyScan(code, guests);
    if (scan.kind === "invalid") {
      playFeedback("failure");
      setBanner({ kind: "error", text: t("scan.unknownCode") });
      return;
    }
    const found = scan.kind === "known" ? scan.guest : undefined;
    if (found && found.checkedInSessionIds.includes(selectedSessionId)) {
      playFeedback("already");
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
        paxActual: paxEdited ? paxActual : defaultPaxFor(found, selectedSessionId),
        checkedInAt: new Date().toISOString(),
        ...(withEnvelope
          ? { giftKind: "envelope_cash" as const, giftLabel: envelopeLabel.trim() }
          : {}),
      },
      found,
    );
  }

  useEffect(() => {
    handleQrRef.current = handleQrDetected;
  });

  useEffect(() => {
    if (mode !== "scan" || !cameraActive) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
        cameraStreamRef.current = stream;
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
            const crop = centerCropRect(video.videoWidth, video.videoHeight);
            canvas.width = crop.size;
            canvas.height = crop.size;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(
                video,
                crop.sx,
                crop.sy,
                crop.size,
                crop.size,
                0,
                0,
                crop.size,
                crop.size,
              );
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data) {
                const now = Date.now();
                const prev = lastScannedRef.current;
                const isCooldown =
                  prev != null && prev.code === decoded.data && now - prev.at < 2000;
                if (!isCooldown) {
                  lastScannedRef.current = { code: decoded.data, at: now };
                  if (!continuousScan) {
                    setCameraActive(false);
                    handleQrRef.current(decoded.data);
                    return;
                  }
                  handleQrRef.current(decoded.data);
                }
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
      cameraStreamRef.current = null;
    };
  }, [mode, cameraActive, cameraEpoch, continuousScan, t]);

  // Setelah HP dikunci lalu dibuka lagi, peramban menghentikan kamera. Mulai ulang otomatis
  // supaya kru tidak perlu mematikan dan menyalakan pemindai.
  useEffect(() => {
    if (mode !== "scan" || !cameraActive) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (cameraNeedsRestart(cameraStreamRef.current?.getTracks())) {
        setCameraEpoch((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [mode, cameraActive]);

  async function handlePinLogin(event: React.FormEvent) {
    event.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await fetchWithTimeout("/api/crew/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, pin: pin.trim(), deviceName: deviceName.trim() }),
      });
      // Jawaban yang bukan JSON (galat server, proxy) bukan alasan menyebut PIN salah.
      const json = (await res.json().catch(() => ({ error: "server_error" }))) as {
        ok?: boolean;
        sessionToken?: string;
        deviceId?: string;
        weddingName?: string;
        weddingId?: string;
        sessions?: { id: string; name: string; kind: string }[];
        error?: string;
      };
      if (!res.ok || !json.ok || !json.sessionToken || !json.deviceId) {
        setAuthError(res.status >= 500 ? "server_error" : (json.error ?? "server_error"));
        return;
      }
      const nextSession: CrewSessionInfo = {
        tokenKey: token,
        sessionToken: json.sessionToken,
        deviceId: json.deviceId,
        deviceName: deviceName.trim(),
        weddingName: json.weddingName ?? "",
        ...(json.weddingId ? { weddingId: json.weddingId } : {}),
        sessions: json.sessions ?? [],
        lastSyncAt: null,
      };
      setSession(nextSession);
      await saveCrewSession(nextSession);
      setSelectedSessionId(pickInitialSessionId(nextSession.sessions, loadSessionChoice(token)));
      if (json.weddingId) {
        // Bawa antrean dari tautan lama wedding yang sama agar check-in tertunda tidak tertinggal.
        const adopted = await adoptQueuesForWedding(token, json.weddingId).catch(() => null);
        if (adopted) {
          setQueue(adopted.items);
          setRejected(adopted.rejected);
        }
      }
      void syncWithServer(nextSession);
    } catch {
      setAuthError("network_error");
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
      <div className="min-h-dvh bg-nav text-nav-text">
        <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
          <header className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-white">
              <BrandMark size={24} />
              <span className="font-heading text-2xl leading-none">{brand.name}</span>
            </span>
            <Link
              href={`/crew/${token}`}
              className="rounded-full border border-nav-label/40 px-3.5 py-1.5 text-xs font-semibold text-nav-text hover:bg-plum-surface"
            >
              {t("nav.home")}
            </Link>
          </header>

          <div className="rounded-2xl border border-lime/60 bg-plum-surface p-4 text-sm font-semibold text-lime">
            {t("gladi.banner")}
          </div>

          <h1 className="font-heading text-3xl leading-tight font-normal text-white">
            {t("gladi.title")}
          </h1>

          <ul className="flex flex-col gap-3">
            {gladiGuests.map((g) => {
              const done = g.checkedInSessionIds.includes("gladi-session");
              return (
                <li
                  key={g.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
                    done
                      ? "bg-ok-wash text-foreground"
                      : "border border-nav-label/25 bg-plum-surface text-nav-text"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{g.name}</p>
                    <p className={`text-xs ${done ? "text-foreground/80" : "text-nav-label"}`}>
                      Kuota {g.paxQuota} pax · {g.notes}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant={done ? "outline" : "lime"}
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
      </div>
    );
  }

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-nav p-8 text-center text-sm text-nav-label">
        <p>{t("loading")}</p>
      </main>
    );
  }

  // --- Belum login perangkat: form PIN + nama perangkat ---
  if (!session) {
    return (
      <div className="min-h-dvh bg-nav text-nav-text">
        <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-10">
          <header className="flex flex-col items-center gap-3 text-center">
            <span className="flex items-center gap-2 text-white">
              <BrandMark size={28} />
              <span className="font-heading text-3xl leading-none">{brand.name}</span>
            </span>
            <h1 className="font-heading text-3xl leading-tight font-normal text-white">
              {t("login.title")}
            </h1>
            <p className="text-sm text-nav-label">{t("login.lead")}</p>
          </header>
          <form
            onSubmit={handlePinLogin}
            className="flex flex-col gap-4 rounded-3xl border border-nav-label/25 bg-plum-surface p-6"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="crew-device-name" className="text-nav-text">
                {t("login.deviceName")}
              </Label>
              <Input
                id="crew-device-name"
                required
                maxLength={80}
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder={t("login.devicePlaceholder")}
                className="bg-card text-foreground"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="crew-pin" className="text-nav-text">
                {t("login.pin")}
              </Label>
              <Input
                id="crew-pin"
                required
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="123456"
                className="bg-card text-foreground"
              />
            </div>
            {authError ? (
              <p
                role="alert"
                className="rounded-xl bg-late-wash px-3 py-2 text-sm font-semibold text-late"
              >
                {t(`errors.${loginErrorKey(authError)}` as "errors.invalidPin")}
              </p>
            ) : null}
            <Button type="submit" variant="lime" size="lg" disabled={loggingIn} className="w-full">
              {loggingIn ? t("login.submitting") : t("login.submit")}
            </Button>
            <div className="flex items-center justify-between gap-3 text-xs">
              <Link
                href={`/crew/${token}/gladi`}
                className="font-medium text-lime underline underline-offset-4"
              >
                {t("nav.gladi")}
              </Link>
              <Link
                href={`/crew/${token}/panduan`}
                className="font-medium text-nav-label underline underline-offset-4 hover:text-white"
              >
                {t("guideLink")}
              </Link>
            </div>
          </form>
        </main>
      </div>
    );
  }

  const base = `/crew/${token}`;
  const crewSyncStatus = syncStatus({ online, pending: queue.length, lastAttempt });
  const progress = sessionProgress(guests, selectedSessionId);
  const checkedInCount = progress.checkedIn;
  const arrivalPct = progress.percent;
  const parsedSearchPax = Number.parseInt(searchPaxRaw, 10);
  const searchPaxOverride =
    Number.isFinite(parsedSearchPax) && parsedSearchPax >= 1 ? Math.min(50, parsedSearchPax) : null;

  return (
    <div className="min-h-dvh bg-nav text-nav-text">
      <div className="mx-auto flex max-w-md flex-col gap-5 px-4 pt-5 pb-10">
        {/* Header kru */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-white">
            <BrandMark size={24} />
            <span className="font-heading text-2xl leading-none">{brand.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 rounded-full border bg-plum-surface px-3 py-1 text-xs font-semibold ${
                crewSyncStatus.kind === "synced"
                  ? "border-lime/40 text-lime"
                  : "border-soon-wash/40 text-soon-wash"
              }`}
            >
              <CloudOff aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
              {crewSyncStatus.kind === "synced"
                ? t("syncStatus.synced")
                : t(`syncStatus.${crewSyncStatus.kind}`, { count: crewSyncStatus.pending })}
            </span>
            <button
              type="button"
              aria-label={syncing ? t("syncing") : t("syncNow")}
              disabled={syncing || sessionRevoked}
              onClick={() => void syncWithServer(session)}
              className="flex size-9 items-center justify-center rounded-full border border-nav-label/30 text-nav-text hover:bg-plum-surface disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-4 ${syncing ? "animate-spin" : ""}`}
                strokeWidth={1.8}
              />
            </button>
          </div>
        </header>

        {rejected.length > 0 ? (
          <section
            aria-label={t("rejected.title", { count: rejected.length })}
            className="flex flex-col gap-2 rounded-2xl bg-late-wash p-4 text-late"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">
                  {t("rejected.title", { count: rejected.length })}
                </h2>
                <p className="text-xs">{t("rejected.hint")}</p>
              </div>
              <button
                type="button"
                onClick={() => void clearRejected()}
                className="min-h-11 shrink-0 rounded-full px-3 text-xs font-semibold underline underline-offset-4"
              >
                {t("rejected.dismissAll")}
              </button>
            </div>
            <ul className="flex flex-col gap-1.5">
              {rejected.map((item) => (
                <li
                  key={item.op.clientOpId}
                  className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-xs text-foreground"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{rejectedLabel(item.op)}</span>
                    <span className="block text-muted-foreground">
                      {rejectedReason(item.reason)}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={t("rejected.dismissOne")}
                    onClick={() => void clearRejected(item.op.clientOpId)}
                    className="min-h-11 shrink-0 rounded-full px-3 font-semibold underline underline-offset-4"
                  >
                    {t("rejected.dismiss")}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Sesi aktif + progres hadir */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold text-white">{session.weddingName}</h1>
            <span className="text-xs text-nav-label">{session.deviceName}</span>
          </div>

          {session.sessions.length > 0 ? (
            <div className="flex items-center gap-2">
              <Label htmlFor="crew-active-session" className="sr-only">
                {t("activeSession")}
              </Label>
              <select
                id="crew-active-session"
                value={selectedSessionId}
                onChange={(e) => {
                  setSelectedSessionId(e.target.value);
                  saveSessionChoice(token, e.target.value);
                }}
                className="h-10 flex-1 rounded-full border border-nav-label/30 bg-plum-surface px-4 text-sm font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                {selectedSessionId === "" ? (
                  <option value="" disabled className="bg-nav text-white">
                    {t("chooseSession")}
                  </option>
                ) : null}
                {session.sessions.map((s) => (
                  <option key={s.id} value={s.id} className="bg-nav text-white">
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <p className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-5xl leading-none font-bold tracking-[-0.03em] text-white">
              {checkedInCount}
            </span>
            <span className="text-base text-nav-label">
              / {progress.total} {t("progressLabel")}
            </span>
          </p>
          <div className="h-3 overflow-hidden rounded-full bg-plum-surface">
            <div
              className="h-full rounded-full bg-lime transition-[width] duration-300"
              style={{ width: `${arrivalPct}%` }}
            />
          </div>
        </section>

        {/* Saat memindai, hasil melayang di bawah supaya tinggi kamera tidak bergeser. */}
        <div
          className={
            mode === "scan"
              ? "pointer-events-none fixed inset-x-3 bottom-3 z-30 flex flex-col gap-2 [&>*]:pointer-events-auto"
              : "contents"
          }
        >
          {/* Banner status / check-in berhasil (mint kontras tinggi) */}
          {banner ? (
            <div
              role="status"
              className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 text-sm font-semibold ${
                banner.kind === "error"
                  ? "bg-late-wash text-late"
                  : banner.kind === "warn"
                    ? "bg-soon-wash text-soon"
                    : "bg-ok-wash text-foreground"
              }`}
            >
              {banner.kind === "info" ? (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ok text-white">
                  <Check aria-hidden="true" className="size-5" strokeWidth={2.5} />
                </span>
              ) : null}
              <p className="min-w-0 flex-1">{banner.text}</p>
              {sessionRevoked ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleSwitchDevice()}
                >
                  {t("switchDevice")}
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Kartu konfirmasi tamu terakhir yang check-in */}
          {lastScanCard && (!banner || banner.kind === "info") ? (
            <div className="flex flex-col gap-2 rounded-3xl border border-lime/40 bg-ok-wash p-4 text-foreground">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-ok uppercase">
                  {t("lastScan.heading")}
                </span>
                {lastScanCard.category === "vip" ? (
                  <span className="rounded-full bg-nav px-2.5 py-0.5 text-[11px] font-bold text-lime">
                    VIP
                  </span>
                ) : null}
              </div>
              <p className="font-heading text-2xl leading-tight font-normal">{lastScanCard.name}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-foreground/80">
                <span className="tabular-nums">
                  {t("lastScan.paxSummary", {
                    actual: lastScanCard.paxActual,
                    quota: lastScanCard.paxQuota,
                  })}
                </span>
                {lastScanCard.notes ? <span>· {lastScanCard.notes}</span> : null}
              </div>
              {lastScanCard.overQuota || lastScanCard.notInvited ? (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {lastScanCard.overQuota ? (
                    <span className="rounded-full bg-soon-wash px-2.5 py-0.5 text-[11px] font-semibold text-soon">
                      {t("lastScan.overQuota")}
                    </span>
                  ) : null}
                  {lastScanCard.notInvited ? (
                    <span className="rounded-full bg-late-wash px-2.5 py-0.5 text-[11px] font-semibold text-late">
                      {t("notInvitedSession")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {mode === "home" ? (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-nav-label/25 bg-plum-surface p-4">
                <p className="text-xs text-nav-label">{t("cachedGuests")}</p>
                <p className="mt-1 text-3xl font-bold text-white tabular-nums">{guests.length}</p>
              </div>
              <div className="rounded-2xl border border-nav-label/25 bg-plum-surface p-4">
                <p className="text-xs text-nav-label">{t("checkedInSession")}</p>
                <p className="mt-1 text-3xl font-bold text-lime tabular-nums">{checkedInCount}</p>
              </div>
            </div>
            <Link
              href={`${base}/scan`}
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-lime px-6 text-base font-bold text-foreground hover:opacity-95"
            >
              <QrCode aria-hidden="true" className="size-5" strokeWidth={2} />
              {t("nav.scan")}
            </Link>
            <Link
              href={`${base}/cari`}
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full border border-nav-label/45 px-6 text-base font-semibold text-white hover:bg-plum-surface"
            >
              <Search aria-hidden="true" className="size-5" strokeWidth={1.8} />
              {t("nav.search")}
            </Link>
          </section>
        ) : null}

        {mode === "scan" ? (
          <section className="flex flex-col gap-4">
            {/* Bingkai QR viewfinder gelap dengan sudut lime */}
            <div className="relative overflow-hidden rounded-3xl border border-nav-label/25 bg-plum-surface">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-4 left-4 z-10 size-9 rounded-tl-xl border-t-4 border-l-4 border-lime"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-4 right-4 z-10 size-9 rounded-tr-xl border-t-4 border-r-4 border-lime"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-4 left-4 z-10 size-9 rounded-bl-xl border-b-4 border-l-4 border-lime"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-4 bottom-4 z-10 size-9 rounded-br-xl border-r-4 border-b-4 border-lime"
              />
              {cameraActive ? (
                <div>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="aspect-square w-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 p-8 text-center">
                  <QrCode aria-hidden="true" className="size-16 text-nav-label" strokeWidth={1.2} />
                  <p className="text-sm text-nav-label">{t("scan.title")}</p>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="lime"
              size="lg"
              className="min-h-14 w-full text-base font-bold"
              onClick={() => setCameraActive((v) => !v)}
            >
              <Camera aria-hidden="true" className="size-5" strokeWidth={2} />
              {cameraActive ? t("scan.stopCamera") : t("scan.startCamera")}
            </Button>

            <label className="flex items-center gap-2 rounded-2xl border border-nav-label/25 bg-plum-surface px-4 py-3 text-xs font-medium text-nav-text">
              <input
                type="checkbox"
                checked={continuousScan}
                onChange={(e) => setContinuousScan(e.target.checked)}
              />
              <span>{t("scan.continuousLabel")}</span>
            </label>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-nav-label/25 bg-plum-surface p-4">
              <div className="flex flex-col gap-1">
                <Label htmlFor="scan-pax" className="text-xs text-nav-label">
                  {t("paxActual")}
                </Label>
                <Input
                  id="scan-pax"
                  type="number"
                  min={1}
                  max={50}
                  value={paxActual}
                  onChange={(e) => {
                    setPaxEdited(true);
                    setPaxActual(Math.max(1, Number(e.target.value) || 1));
                  }}
                  className="bg-card text-foreground"
                />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-xs text-nav-text">
                <input
                  type="checkbox"
                  checked={withEnvelope}
                  onChange={(e) => setWithEnvelope(e.target.checked)}
                />
                <span>{t("envelopeReceived")}</span>
              </label>
              {withEnvelope ? (
                <Input
                  value={envelopeLabel}
                  onChange={(e) => setEnvelopeLabel(e.target.value)}
                  placeholder={t("envelopeLabelPlaceholder")}
                  aria-label={t("envelopeLabelPlaceholder")}
                  className="col-span-2 bg-card text-foreground"
                />
              ) : null}
            </div>

            <form
              className="flex gap-2"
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
                className="bg-card text-foreground"
              />
              <Button
                type="submit"
                variant="outline"
                className="border-nav-label/40 bg-plum-surface text-white hover:bg-plum-surface/80"
              >
                {t("scan.manualSubmit")}
              </Button>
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
              className="h-12 rounded-full bg-card px-5 text-foreground"
            />
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-nav-label/25 bg-plum-surface p-3.5">
              <div className="flex flex-col gap-1">
                <Label htmlFor="search-pax-override" className="text-xs text-nav-label">
                  {t("paxActual")}
                </Label>
                <Input
                  id="search-pax-override"
                  type="number"
                  min={1}
                  max={50}
                  value={searchPaxRaw}
                  onChange={(e) => setSearchPaxRaw(e.target.value)}
                  placeholder={t("paxOverridePlaceholder")}
                  className="bg-card text-foreground"
                />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-xs text-nav-text">
                <input
                  type="checkbox"
                  checked={withEnvelope}
                  onChange={(e) => setWithEnvelope(e.target.checked)}
                />
                <span>{t("envelopeReceived")}</span>
              </label>
              {withEnvelope ? (
                <Input
                  value={envelopeLabel}
                  onChange={(e) => setEnvelopeLabel(e.target.value)}
                  placeholder={t("envelopeLabelPlaceholder")}
                  aria-label={t("envelopeLabelPlaceholder")}
                  className="col-span-2 bg-card text-foreground"
                />
              ) : null}
            </div>
            <ul className="flex flex-col gap-2.5">
              {filteredGuests.map((guest) => {
                const checked = guest.checkedInSessionIds.includes(selectedSessionId);
                const invited = isInvitedToSession(guest, selectedSessionId);
                return (
                  <li
                    key={guest.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl p-4 ${
                      checked
                        ? "bg-ok-wash text-foreground"
                        : "border border-nav-label/25 bg-plum-surface text-nav-text"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold">{guest.name}</span>
                        {guest.category === "vip" ? (
                          <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold text-foreground">
                            VIP
                          </span>
                        ) : null}
                        {!invited && !checked ? (
                          <span className="rounded-full bg-soon-wash px-2 py-0.5 text-[11px] font-semibold text-soon">
                            {t("notInvitedSession")}
                          </span>
                        ) : null}
                      </div>
                      {disambiguation(guest, guests) ? (
                        <p
                          className={`text-xs font-semibold ${checked ? "text-foreground" : "text-lime"}`}
                        >
                          {disambiguation(guest, guests)}
                        </p>
                      ) : null}
                      <p className={`text-xs ${checked ? "text-foreground/80" : "text-nav-label"}`}>
                        Kuota {guest.paxQuota} pax{guest.notes ? ` · ${guest.notes}` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={checked ? "outline" : "lime"}
                      disabled={checked || !selectedSessionId}
                      onClick={() => {
                        const resolvedPax =
                          searchPaxOverride ?? defaultPaxFor(guest, selectedSessionId);
                        void enqueueCheckin(
                          {
                            clientOpId: newOpId(),
                            eventSessionId: selectedSessionId,
                            method: "manual",
                            guestId: guest.id,
                            paxActual: resolvedPax,
                            checkedInAt: new Date().toISOString(),
                            ...(withEnvelope
                              ? {
                                  giftKind: "envelope_cash" as const,
                                  giftLabel: envelopeLabel.trim(),
                                }
                              : {}),
                          },
                          guest,
                        );
                      }}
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
            className="flex flex-col gap-4 rounded-3xl border border-nav-label/25 bg-plum-surface p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!walkInName.trim()) return;
              if (!selectedSessionId) {
                setBanner({ kind: "warn", text: t("chooseSessionFirst") });
                return;
              }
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
              }).then((ok) => {
                if (ok) setWalkInName("");
              });
            }}
          >
            <h2 className="font-heading text-2xl font-normal text-white">{t("walkIn.title")}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="walkin-name" className="text-nav-text">
                {t("walkIn.name")}
              </Label>
              <Input
                id="walkin-name"
                required
                maxLength={120}
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="bg-card text-foreground"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="walkin-pax" className="text-nav-text">
                {t("paxActual")}
              </Label>
              <Input
                id="walkin-pax"
                type="number"
                min={1}
                max={50}
                value={paxActual}
                onChange={(e) => setPaxActual(Math.max(1, Number(e.target.value) || 1))}
                className="bg-card text-foreground"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-nav-text">
              <input
                type="checkbox"
                checked={withEnvelope}
                onChange={(e) => setWithEnvelope(e.target.checked)}
              />
              <span>{t("envelopeReceived")}</span>
            </label>
            {withEnvelope ? (
              <Input
                value={envelopeLabel}
                onChange={(e) => setEnvelopeLabel(e.target.value)}
                placeholder={t("envelopeLabelPlaceholder")}
                aria-label={t("envelopeLabelPlaceholder")}
                className="bg-card text-foreground"
              />
            ) : null}
            <Button type="submit" variant="lime" size="lg" className="min-h-13 w-full font-bold">
              {t("walkIn.submit")}
            </Button>
          </form>
        ) : null}

        {/* Navigasi kru */}
        <nav
          aria-label="Menu mode kru"
          className="grid grid-cols-5 gap-1 rounded-full border border-nav-label/25 bg-plum-surface p-1 text-center text-xs font-semibold"
        >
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
              className={`rounded-full py-2.5 transition-colors ${
                mode === key ? "bg-lime text-foreground" : "text-nav-text hover:bg-nav/60"
              }`}
            >
              {t(`nav.${key}`)}
            </Link>
          ))}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-nav-label">
          <Link
            href={`${base}/panduan`}
            className="inline-flex items-center gap-1.5 hover:text-white"
          >
            <BookOpen aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
            {t("guideLink")}
          </Link>
          <button
            type="button"
            onClick={() => void handleSwitchDevice()}
            className="inline-flex items-center gap-1.5 hover:text-white"
          >
            <LogOut aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
            {t("switchDevice")}
          </button>
        </div>
      </div>
    </div>
  );
}
