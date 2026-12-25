/**
 * Menggabungkan pemicu beruntun menjadi paling sering satu panggilan per `intervalMs`.
 * Pemicu pertama langsung jalan; pemicu yang datang dalam jendela ditunda ke ujung jendela,
 * sehingga event terakhir tidak pernah hilang.
 */
export function createThrottledRefresh(run: () => void, intervalMs: number) {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function fire() {
    timer = null;
    lastRun = Date.now();
    run();
  }

  return {
    trigger() {
      if (timer) return;
      const wait = lastRun + intervalMs - Date.now();
      if (wait <= 0) fire();
      else timer = setTimeout(fire, wait);
    },
    cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
