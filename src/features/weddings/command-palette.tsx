"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { ModuleKey } from "@/features/members/schema";
import { stepActiveIndex, type LiveSearchResult } from "./command-helpers";

export type CommandEntry = {
  href: string;
  label: string;
  group: string;
  keywords?: string;
  requiredModules?: readonly ModuleKey[];
};

type FlatOption = {
  id: string;
  href: string;
  label: string;
  subtitle?: string;
  group: string;
};

/**
 * Pencarian cepat ⌘K / Ctrl+K dengan navigasi keyboard penuh (ArrowUp/ArrowDown/Enter/Escape)
 * dan pencarian data langsung (tamu, vendor, checklist, anggaran) sesuai izin modul (D-042).
 */
export function CommandPalette({
  weddingId,
  entries,
}: {
  weddingId?: string;
  entries: CommandEntry[];
}) {
  const router = useRouter();
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchState, setSearchState] = useState<{
    settledQuery: string;
    results: LiveSearchResult[];
  }>({ settledQuery: "", results: [] });
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const trimmedQuery = query.trim();
  const canLiveSearch = open && Boolean(weddingId) && trimmedQuery.length >= 2;
  const searching = canLiveSearch && searchState.settledQuery !== trimmedQuery;
  const liveResults = useMemo(
    () => (canLiveSearch && searchState.settledQuery === trimmedQuery ? searchState.results : []),
    [canLiveSearch, searchState, trimmedQuery],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setSearchState({ settledQuery: "", results: [] });
            setActiveIndex(0);
          }
          return next;
        });
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  // Pencarian langsung data ruang kerja (debounce 250ms, minimal 2 karakter).
  useEffect(() => {
    if (!canLiveSearch || !weddingId) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/workspace/${encodeURIComponent(weddingId)}/search?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          setSearchState({ settledQuery: trimmedQuery, results: [] });
          return;
        }
        const data = (await res.json()) as { results?: LiveSearchResult[] };
        setSearchState({
          settledQuery: trimmedQuery,
          results: Array.isArray(data.results) ? data.results : [],
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSearchState({ settledQuery: trimmedQuery, results: [] });
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [canLiveSearch, weddingId, trimmedQuery]);

  const filteredEntries = useMemo<FlatOption[]>(() => {
    const q = trimmedQuery.toLowerCase();
    const list = !q
      ? entries
      : entries.filter((entry) =>
          `${entry.label} ${entry.group} ${entry.keywords ?? ""}`.toLowerCase().includes(q),
        );
    return list.map((entry) => ({
      id: `page:${entry.href}`,
      href: entry.href,
      label: entry.label,
      group: entry.group,
    }));
  }, [entries, trimmedQuery]);

  const groups = useMemo(() => {
    const map = new Map<string, { option: FlatOption; index: number }[]>();
    const allOptions: FlatOption[] = [
      ...liveResults.map((item) => ({
        id: item.id,
        href: item.href,
        label: item.label,
        subtitle: item.subtitle,
        group: `Data · ${item.group}`,
      })),
      ...filteredEntries,
    ];
    allOptions.forEach((option, index) => {
      const list = map.get(option.group) ?? [];
      list.push({ option, index });
      map.set(option.group, list);
    });
    return { entries: [...map.entries()], flat: allOptions };
  }, [liveResults, filteredEntries]);

  const safeActiveIndex =
    groups.flat.length === 0
      ? -1
      : activeIndex >= 0 && activeIndex < groups.flat.length
        ? activeIndex
        : 0;

  useEffect(() => {
    if (!open || safeActiveIndex < 0) return;
    optionRefs.current[safeActiveIndex]?.scrollIntoView({ block: "nearest" });
  }, [open, safeActiveIndex]);

  function navigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(stepActiveIndex(safeActiveIndex, 1, groups.flat.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(stepActiveIndex(safeActiveIndex, -1, groups.flat.length));
    } else if (event.key === "Enter" && safeActiveIndex >= 0 && groups.flat[safeActiveIndex]) {
      event.preventDefault();
      navigate(groups.flat[safeActiveIndex]!.href);
    }
  }

  const activeOptionId =
    open && safeActiveIndex >= 0 && groups.flat[safeActiveIndex]
      ? `${listboxId}-opt-${safeActiveIndex}`
      : undefined;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setSearchState({ settledQuery: "", results: [] });
          setActiveIndex(0);
          setOpen(true);
        }}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground outline-none hover:border-input hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.6} />
        <span className="sr-only lg:not-sr-only">Cari</span>
        <kbd
          aria-hidden="true"
          className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground lg:inline"
        >
          ⌘K
        </kbd>
      </button>

      {open
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Pencarian cepat ruang kerja"
              className="fixed inset-0 z-50 flex items-start justify-center bg-nav/60 px-4 pt-20 pb-6 backdrop-blur-xs"
              onClick={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-border bg-card shadow-card">
                <div className="flex items-center gap-2 border-b border-border px-4">
                  <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  <input
                    ref={inputRef}
                    type="search"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls={listboxId}
                    aria-activedescendant={activeOptionId}
                    aria-autocomplete="list"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setActiveIndex(0);
                    }}
                    onKeyDown={handleInputKeyDown}
                    placeholder="Cari halaman, tamu, vendor, tugas, anggaran..."
                    className="h-13 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    aria-label="Tutup pencarian"
                    onClick={() => setOpen(false)}
                    className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <div id={listboxId} role="listbox" className="max-h-80 overflow-y-auto p-2">
                  {searching ? (
                    <p role="status" className="px-3 py-2 text-xs text-muted-foreground">
                      Mencari data ruang kerja...
                    </p>
                  ) : null}
                  {groups.entries.length === 0 ? (
                    <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                      {searching
                        ? "Menunggu hasil pencarian..."
                        : "Tidak ada halaman atau data yang cocok."}
                    </p>
                  ) : (
                    groups.entries.map(([group, items], groupIdx) => {
                      const groupLabelId = `${listboxId}-grp-${groupIdx}`;
                      return (
                        <div
                          key={group}
                          role="group"
                          aria-labelledby={groupLabelId}
                          className="mb-2 last:mb-0"
                        >
                          <p
                            id={groupLabelId}
                            className="px-3 pt-2 pb-1 font-mono text-[11px] font-medium tracking-wide text-muted-foreground uppercase"
                          >
                            {group}
                          </p>
                          <ul className="flex flex-col">
                            {items.map(({ option, index }) => {
                              const active = index === safeActiveIndex;
                              return (
                                <li
                                  key={option.id}
                                  id={`${listboxId}-opt-${index}`}
                                  role="option"
                                  aria-selected={active}
                                  ref={(el) => {
                                    optionRefs.current[index] = el;
                                  }}
                                  onMouseEnter={() => setActiveIndex(index)}
                                  onClick={() => navigate(option.href)}
                                  className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                                    active
                                      ? "bg-nav-active font-semibold text-nav-active-foreground"
                                      : "font-medium text-foreground hover:bg-muted"
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate">{option.label}</p>
                                    {option.subtitle ? (
                                      <p
                                        className={`truncate text-xs ${
                                          active
                                            ? "text-nav-active-foreground/80"
                                            : "text-muted-foreground"
                                        }`}
                                      >
                                        {option.subtitle}
                                      </p>
                                    ) : null}
                                  </div>
                                  <span
                                    aria-hidden="true"
                                    className={`font-mono text-xs ${
                                      active
                                        ? "text-nav-active-foreground"
                                        : "text-muted-foreground"
                                    }`}
                                  >
                                    ↵
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
