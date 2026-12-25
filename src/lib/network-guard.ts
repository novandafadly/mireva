/**
 * Pembungkus server action untuk jaringan yang putus saat menyimpan. Tanpa ini, galat fetch
 * dilempar ke error boundary dan seluruh isian formulir hilang. Galat lain (termasuk redirect
 * dan notFound dari Next) tetap dilempar ulang supaya perilakunya tidak berubah.
 */

export type NetworkAware<S> = S & { networkLost?: boolean };

const NETWORK_MESSAGE =
  /failed to fetch|load failed|networkerror|network request failed|fetch failed/i;

export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof TypeError)) return false;
  return NETWORK_MESSAGE.test(error.message);
}

function withoutFlag<S>(state: NetworkAware<S>): S {
  const copy = { ...state } as NetworkAware<S>;
  delete copy.networkLost;
  return copy as S;
}

export function guardNetwork<S, A extends unknown[]>(
  action: (state: S, ...args: A) => Promise<S>,
): (state: NetworkAware<S>, ...args: A) => Promise<NetworkAware<S>> {
  return async (state, ...args) => {
    try {
      return (await action(withoutFlag(state), ...args)) as NetworkAware<S>;
    } catch (error) {
      if (isNetworkError(error)) return { ...state, networkLost: true };
      throw error;
    }
  };
}
