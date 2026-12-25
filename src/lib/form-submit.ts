import { startTransition, type FormEvent } from "react";

/**
 * Mengirim form ke server action tanpa reset otomatis React 19.
 *
 * Dengan `<form action={fn}>`, React mengosongkan isian tak terkontrol (`defaultValue`) kembali ke
 * nilai bawaan setelah action selesai, sebelum data baru dari server tiba. Akibatnya pilihan yang
 * baru disimpan (mis. status "terbit") tampil seperti nilai lama, simpan kedua mengirim nilai lama,
 * dan isian ikut hilang saat server menolak input. Handler ini mengirim FormData yang sama lewat
 * transisi dan membiarkan DOM apa adanya.
 */
export function submitWithoutReset(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as
      HTMLButtonElement | HTMLInputElement | null;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => action(formData));
  };
}
