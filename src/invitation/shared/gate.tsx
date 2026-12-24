"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { MusicTrackKey } from "@/features/invitation/schema";
import { InvitationMusicToggle, type MusicController } from "../music-player";

type GateState = {
  opened: boolean;
  startOpen: boolean;
  hasMusic: boolean;
  open: (withMusic: boolean) => void;
};

const GateContext = createContext<GateState | null>(null);

function useGate(): GateState {
  const value = useContext(GateContext);
  if (!value) throw new Error("Komponen gate harus berada di dalam <InvitationGate>.");
  return value;
}

/**
 * Gerbang pembuka undangan, dipakai semua template. Template menyusun tampilan cover
 * sendiri (server component) dan hanya memakai tiga bagian ini:
 *
 *   <InvitationGate ...>
 *     <GateCover className="..." ariaLabel="...">
 *       ...tampilan cover... <GateOpenButton withMusic className="...">Buka Undangan</GateOpenButton>
 *     </GateCover>
 *     <GateContent>...isi undangan...</GateContent>
 *   </InvitationGate>
 *
 * Musik hanya dimulai dari tombol `GateOpenButton withMusic` (tindakan eksplisit tamu, D-014),
 * tidak pernah otomatis saat halaman dimuat. Tombol musik tetap ada untuk mematikannya.
 */
export function InvitationGate({
  trackKey,
  musicAudioUrl,
  accent,
  startOpen,
  storageKey,
  musicPlayLabel,
  musicMuteLabel,
  className,
  children,
}: {
  trackKey: MusicTrackKey;
  musicAudioUrl?: string;
  accent: string;
  /** Pratinjau pemilik membuka langsung tanpa cover. */
  startOpen: boolean;
  /** Kunci sessionStorage opsional agar kembali dari /kado atau /album tidak mengulang cover. */
  storageKey?: string;
  musicPlayLabel: string;
  musicMuteLabel: string;
  className?: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(startOpen);
  const [musicSignal, setMusicSignal] = useState(0);
  const controllerRef = useRef<MusicController | null>(null);
  const hasMusic = trackKey !== "none" && (trackKey !== "custom" || Boolean(musicAudioUrl));

  useEffect(() => {
    if (startOpen || !storageKey) return;
    try {
      if (window.sessionStorage.getItem(storageKey) === "1") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- pemulihan tab klien pasca hidrasi agar SSR tetap terkunci
        setOpened(true);
      }
    } catch {
      // Abaikan jika sessionStorage diblokir.
    }
  }, [startOpen, storageKey]);

  function open(withMusic: boolean) {
    if (withMusic && hasMusic) {
      // Panggil sinkron dalam handler klik agar iOS Safari / WebView WA mengizinkan pemutaran audio.
      if (controllerRef.current) {
        controllerRef.current.play();
      } else {
        setMusicSignal((value) => value + 1);
      }
    }
    setOpened(true);
    if (storageKey) {
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Abaikan jika sessionStorage diblokir.
      }
    }
    window.scrollTo({ top: 0 });
  }

  return (
    <GateContext.Provider value={{ opened, startOpen, hasMusic, open }}>
      <div className={className} data-opened={opened ? "true" : "false"}>
        <noscript>
          <style>{"[data-gate-cover]{display:none!important}"}</style>
        </noscript>
        {children}
        {hasMusic ? (
          <InvitationMusicToggle
            trackKey={trackKey}
            audioUrl={musicAudioUrl}
            accent={accent}
            playLabel={musicPlayLabel}
            muteLabel={musicMuteLabel}
            startSignal={musicSignal}
            controllerRef={controllerRef}
          />
        ) : null}
      </div>
    </GateContext.Provider>
  );
}

/** Lapisan cover layar penuh. Tidak dirender sama sekali pada pratinjau (startOpen). */
export function GateCover({
  className,
  ariaLabel,
  children,
}: {
  className?: string;
  ariaLabel: string;
  children: ReactNode;
}) {
  const { opened, startOpen } = useGate();

  useEffect(() => {
    if (opened) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [opened]);

  if (startOpen) return null;

  return (
    <div
      className={className}
      data-gate-cover=""
      data-open={opened ? "true" : "false"}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      inert={opened}
    >
      {children}
    </div>
  );
}

/** Tombol pembuka cover. `withMusic` memulai musik (bila template punya), jika tidak membuka senyap. */
export function GateOpenButton({
  withMusic,
  className,
  children,
  autoFocus = false,
}: {
  withMusic: boolean;
  className?: string;
  children: ReactNode;
  autoFocus?: boolean;
}) {
  const { open } = useGate();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <button ref={ref} type="button" className={className} onClick={() => open(withMusic)}>
      {children}
    </button>
  );
}

const subscribeNever = () => () => {};

/** Isi undangan: tidak bisa difokuskan atau diklik sampai cover dibuka. */
export function GateContent({ className, children }: { className?: string; children: ReactNode }) {
  const { opened } = useGate();
  // Tanpa JS cover tidak bisa dibuka; kunci `inert` hanya dipasang setelah hidrasi.
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const ref = useRef<HTMLDivElement>(null);
  const wasOpened = useRef(opened);
  useEffect(() => {
    if (opened && !wasOpened.current) {
      wasOpened.current = true;
      ref.current?.focus({ preventScroll: true });
    }
  }, [opened]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      inert={hydrated && !opened}
      className={className ?? "outline-none"}
    >
      {children}
    </div>
  );
}
