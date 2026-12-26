/** Pengaturan dan geometri kamera pemindai: tidak bergantung pada DOM supaya mudah diuji. */

/** Resolusi ideal 1280: cukup tajam untuk QR di layar HP tamu, tanpa membebani HP kru yang lemah. */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: "environment",
    width: { ideal: 1280 },
    height: { ideal: 720 },
  },
};

export type CropRect = { sx: number; sy: number; size: number };

/**
 * Persegi tengah bingkai video. QR dipindai di tengah, jadi memangkas tepi mengurangi piksel yang
 * diproses jsQR (lebih cepat di HP lama) tanpa menghilangkan area yang diarahkan kru.
 * `fraction` adalah porsi sisi pendek yang dipakai (1 = seluruh sisi pendek).
 */
export function centerCropRect(width: number, height: number, fraction = 0.8): CropRect {
  const shortSide = Math.min(width, height);
  const size = Math.max(1, Math.floor(shortSide * Math.min(1, Math.max(0.1, fraction))));
  return {
    sx: Math.floor((width - size) / 2),
    sy: Math.floor((height - size) / 2),
    size,
  };
}

/**
 * Kamera perlu dimulai ulang bila halaman kembali terlihat (mis. HP baru dibuka dari kunci layar)
 * dan aliran lama sudah berhenti atau tidak punya trek hidup.
 */
export function cameraNeedsRestart(
  tracks: readonly { readyState: string }[] | null | undefined,
): boolean {
  if (!tracks || tracks.length === 0) return true;
  return tracks.every((track) => track.readyState === "ended");
}
