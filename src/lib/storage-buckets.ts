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

/**
 * Menghapus seluruh objek milik `weddingId` di semua bucket `WEDDING_STORAGE_BUCKETS`.
 * Dipanggil SEBELUM `DELETE FROM public.weddings` untuk mencegah objek yatim (Vol. 02 §7).
 */
export async function deleteAllWeddingStorageObjects(
  serviceClient: StorageServiceClientLike,
  weddingId: string,
): Promise<number> {
  let deleted = 0;

  for (const bucket of WEDDING_STORAGE_BUCKETS) {
    const bucketApi = serviceClient.storage.from(bucket);
    const paths = await collectBucketPaths(bucketApi, weddingId);
    for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
      const chunk = paths.slice(i, i + REMOVE_BATCH_SIZE);
      const { error } = await bucketApi.remove(chunk);
      if (error) {
        throw new Error(error.message);
      }
      deleted += chunk.length;
    }
  }

  return deleted;
}
