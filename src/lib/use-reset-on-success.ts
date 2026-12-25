"use client";

import { useEffect, useRef } from "react";

/**
 * Untuk formulir yang dikirim lewat `submitWithoutReset`: kosongkan isian hanya setelah
 * server menyatakan berhasil, bukan saat gagal validasi atau jaringan putus.
 */
export function useResetOnSuccess<S>(
  state: S,
  isSuccess: (state: S) => boolean = (s) => (s as { saved?: boolean }).saved === true,
) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (isSuccess(state)) formRef.current?.reset();
    // isSuccess adalah fungsi murni dari pemanggil; hanya state baru yang perlu diperiksa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return formRef;
}
