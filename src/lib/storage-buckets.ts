/**
 * Konstanta pusat seluruh bucket Storage milik wedding (Vol. 02 §7).
 * Wajib diperbarui jika modul fase berikutnya menambahkan bucket baru,
 * agar proses hapus wedding permanen tidak menyisakan objek yatim.
 */
export const WEDDING_STORAGE_BUCKETS = ["wedding-files", "invitation-media"] as const;

export type WeddingStorageBucket = (typeof WEDDING_STORAGE_BUCKETS)[number];

type StorageListEntry = {
  name: string;
  id?: string | null;
};

type StorageBucketLike = {
  list(
    path: string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ data: StorageListEntry[] | null; error: { message: string } | null }>;
  remove(paths: string[]): Promise<{ data: unknown; error: { message: string } | null }>;
};

export type StorageServiceClientLike = {
  storage: {
    from(bucket: string): StorageBucketLike;
  };
};

const PAGE_LIMIT = 100;
const REMOVE_BATCH_SIZE = 100;

async function collectBucketPaths(bucketApi: StorageBucketLike, prefix: string): Promise<string[]> {
  const files: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await bucketApi.list(prefix, { limit: PAGE_LIMIT, offset });
    if (error) {
      throw new Error(error.message);
    }
    if (!data || data.length === 0) break;

    for (const entry of data) {
      if (!entry.name || entry.name === ".emptyFolderPlaceholder") continue;
      const fullPath = `${prefix}/${entry.name}`;
      if (entry.id == null) {
        const nested = await collectBucketPaths(bucketApi, fullPath);
        files.push(...nested);
      } else {
        files.push(fullPath);
      }
    }

    if (data.length < PAGE_LIMIT) break;
    offset += PAGE_LIMIT;
  }

  return files;
}

export type WeddingStorageRef = { bucket: string; path: string };

/** Mengumpulkan path semua objek milik `weddingId` tanpa menghapus apa pun. */
export async function collectWeddingStoragePaths(
  serviceClient: StorageServiceClientLike,
  weddingId: string,
): Promise<WeddingStorageRef[]> {
  const refs: WeddingStorageRef[] = [];
  for (const bucket of WEDDING_STORAGE_BUCKETS) {
    const paths = await collectBucketPaths(serviceClient.storage.from(bucket), weddingId);
    for (const path of paths) refs.push({ bucket, path });
  }
  return refs;
}

/** Menghapus path yang sudah dikumpulkan; melempar galat pada kegagalan pertama. */
export async function removeWeddingStoragePaths(
  serviceClient: StorageServiceClientLike,
  refs: WeddingStorageRef[],
): Promise<number> {
  const byBucket = new Map<string, string[]>();
  for (const { bucket, path } of refs) {
    byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), path]);
  }
  let deleted = 0;
  for (const [bucket, paths] of byBucket) {
    const bucketApi = serviceClient.storage.from(bucket);
    for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
      const chunk = paths.slice(i, i + REMOVE_BATCH_SIZE);
      const { error } = await bucketApi.remove(chunk);
      if (error) throw new Error(error.message);
      deleted += chunk.length;
    }
  }
  return deleted;
}

/**
 * Mengumpulkan lalu menghapus seluruh objek milik `weddingId` di semua bucket
 * `WEDDING_STORAGE_BUCKETS`. Penghapusan wedding permanen memakai dua langkah terpisah
 * (kumpulkan, hapus baris DB, hapus berkas) agar galat DB tidak menghilangkan berkas.
 */
export async function deleteAllWeddingStorageObjects(
  serviceClient: StorageServiceClientLike,
  weddingId: string,
): Promise<number> {
  const refs = await collectWeddingStoragePaths(serviceClient, weddingId);
  return removeWeddingStoragePaths(serviceClient, refs);
}
