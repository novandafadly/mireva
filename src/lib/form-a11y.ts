import type { FormEvent } from "react";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isField(target: EventTarget | null): target is Field {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

/**
 * Tandai isian yang gagal validasi bawaan peramban dengan `aria-invalid`, supaya pembaca layar
 * menyebutnya tidak sah, bukan hanya menampilkan gelembung yang cepat hilang. Dipasang di
 * `<form onInvalidCapture>`: peramban sudah memindahkan fokus ke isian tidak sah pertama.
 */
export function markInvalid(event: FormEvent<HTMLFormElement>) {
  if (isField(event.target)) event.target.setAttribute("aria-invalid", "true");
}

/** Cabut tanda begitu pengguna mengubah isian itu. Dipasang di `<form onInputCapture>`. */
export function clearInvalid(event: FormEvent<HTMLFormElement>) {
  if (isField(event.target) && event.target.getAttribute("aria-invalid") === "true") {
    event.target.removeAttribute("aria-invalid");
  }
}

/** Props untuk `<form>`: gabungan markInvalid dan clearInvalid. */
export const invalidFieldProps = {
  onInvalidCapture: markInvalid,
  onInputCapture: clearInvalid,
  // select, radio, dan checkbox tidak selalu memicu `input` di semua peramban.
  onChangeCapture: clearInvalid,
} as const;
