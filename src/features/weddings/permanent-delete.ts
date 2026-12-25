export type StorageObjectRef = { bucket: string; path: string };

export type PermanentDeleteAuditEntry = {
  weddingId: null;
  actorType: "user";
  actorId: string;
  action: "wedding.deleted_permanently";
  entityType: "wedding";
  entityId: string;
  meta: {
    deletedStorageObjects: number;
    storageCleanupComplete: boolean;
    pendingStorageObjects?: number;
  };
};

export type PermanentDeleteDeps = {
  weddingId: string;
  userId: string;
  collectStoragePaths: (weddingId: string) => Promise<StorageObjectRef[]>;
  deleteWeddingRow: (weddingId: string) => Promise<void>;
  removeStoragePaths: (paths: StorageObjectRef[]) => Promise<void>;
  writeAudit: (entry: PermanentDeleteAuditEntry) => Promise<unknown>;
};

/**
 * Urutan penghapusan permanen wedding (UU PDP, Vol. 02 §7):
 * 1. Kumpulkan path seluruh objek Storage (belum ada yang dihapus).
 * 2. Hapus baris `public.weddings` (cascade seluruh tabel anak). Bila gagal, tidak ada berkas
 *    yang disentuh sehingga wedding yang masih ada tidak kehilangan berkasnya.
 * 3. Hapus berkas yang sudah terkumpul. Galat di sini tidak menggagalkan penghapusan (datanya
 *    sudah hilang); sisa dicatat di audit agar bisa dibersihkan.
 * 4. Tulis jejak audit append-only dengan `wedding_id = null`.
 */
export async function executePermanentWeddingDelete(
  deps: PermanentDeleteDeps,
): Promise<{ deletedStorageObjects: number; storageCleanupComplete: boolean }> {
  const paths = await deps.collectStoragePaths(deps.weddingId);
  await deps.deleteWeddingRow(deps.weddingId);

  let deletedStorageObjects = 0;
  let storageCleanupComplete = true;
  try {
    await deps.removeStoragePaths(paths);
    deletedStorageObjects = paths.length;
  } catch {
    storageCleanupComplete = false;
  }

  await deps.writeAudit({
    weddingId: null,
    actorType: "user",
    actorId: deps.userId,
    action: "wedding.deleted_permanently",
    entityType: "wedding",
    entityId: deps.weddingId,
    meta: storageCleanupComplete
      ? { deletedStorageObjects, storageCleanupComplete }
      : { deletedStorageObjects, storageCleanupComplete, pendingStorageObjects: paths.length },
  });
  return { deletedStorageObjects, storageCleanupComplete };
}
