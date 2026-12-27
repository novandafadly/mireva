/**
 * Posisi gulir yang menaruh tautan aktif di tengah pita yang bisa digulir, tidak melewati batas.
 * Tanpa ini, di HP tautan aktif sering tersembunyi di luar layar dan pengguna tidak tahu posisinya.
 */
export function scrollLeftToCenter(input: {
  containerWidth: number;
  scrollWidth: number;
  itemLeft: number;
  itemWidth: number;
}): number {
  const max = Math.max(0, input.scrollWidth - input.containerWidth);
  const target = input.itemLeft + input.itemWidth / 2 - input.containerWidth / 2;
  return Math.min(max, Math.max(0, Math.round(target)));
}

/**
 * Bayangan tepi tanpa JavaScript: gradien "local" ikut tergulir sedangkan gradien "scroll"
 * tetap di tepi, sehingga bayangan muncul hanya di sisi yang masih ada isi tersembunyi.
 */
export const EDGE_SHADOW_STYLE = {
  backgroundImage: [
    "linear-gradient(to right, var(--background), var(--background))",
    "linear-gradient(to left, var(--background), var(--background))",
    "linear-gradient(to right, color-mix(in srgb, var(--foreground) 16%, transparent), transparent)",
    "linear-gradient(to left, color-mix(in srgb, var(--foreground) 16%, transparent), transparent)",
  ].join(", "),
  backgroundPosition: "left center, right center, left center, right center",
  backgroundSize: "24px 100%, 24px 100%, 12px 100%, 12px 100%",
  backgroundRepeat: "no-repeat",
  backgroundAttachment: "local, local, scroll, scroll",
} as const;
