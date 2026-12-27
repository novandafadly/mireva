/**
 * Kerangka tunggu halaman ruang kerja: judul, deretan kartu, dan daftar. Berdenyut hanya bila
 * pengguna tidak meminta gerak berkurang, dan membacakan satu pesan status untuk pembaca layar.
 */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="flex flex-col gap-6 motion-safe:animate-pulse">
        <div className="h-10 w-2/3 max-w-sm rounded-xl bg-muted" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 rounded-3xl bg-muted" />
          ))}
        </div>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-14 rounded-2xl bg-muted/70" />
          ))}
        </div>
      </div>
    </div>
  );
}
