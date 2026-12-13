"use client";
import "./shared.css";

import { useState } from "react";

export type GuestbookLabels = {
  empty: string;
  prev: string;
  next: string;
  page: string;
};

const PAGE_SIZE = 5;

/** Buku tamu dengan halaman, supaya daftar ucapan yang panjang tidak memanjangkan undangan. */
export function Guestbook({
  messages,
  labels,
}: {
  messages: { id: string; displayName: string; message: string }[];
  labels: GuestbookLabels;
}) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(messages.length / PAGE_SIZE));

  if (messages.length === 0) {
    return <p className="iv-empty">{labels.empty}</p>;
  }

  const slice = messages.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div>
      <ul>
        {slice.map((item) => (
          <li key={item.id} className="iv-wish">
            <p className="iv-wish-name">{item.displayName}</p>
            <p className="iv-wish-text">{item.message}</p>
          </li>
        ))}
      </ul>
      {totalPages > 1 ? (
        <nav
          className="iv-pager"
          aria-label={labels.page
            .replace("{page}", String(page + 1))
            .replace("{total}", String(totalPages))}
        >
          <button
            type="button"
            className="iv-btn"
            disabled={page === 0}
            onClick={() => setPage((value) => value - 1)}
          >
            {labels.prev}
          </button>
          <p aria-live="polite" className="iv-pager-status">
            {labels.page.replace("{page}", String(page + 1)).replace("{total}", String(totalPages))}
          </p>
          <button
            type="button"
            className="iv-btn"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((value) => value + 1)}
          >
            {labels.next}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
