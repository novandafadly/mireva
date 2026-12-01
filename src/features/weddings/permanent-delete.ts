export type PermanentDeleteAuditEntry = {
  weddingId: null;
  actorType: "user";
  actorId: string;
  action: "wedding.deleted_permanently";
  entityType: "wedding";
  entityId: string;
  meta: {
    deletedStorageObjects: number;
  };
};

export type PermanentDeleteDeps = {
  weddingId: string;
  userId: string;
  deleteStorageObjects: (weddingId: string) => Promise<number>;
  deleteWeddingRow: (weddingId: string) => Promise<void>;
  writeAudit: (entry: PermanentDeleteAuditEntry) => Promise<unknown>;
};

/**
 * Menjalankan urutan wajib penghapusan permanen wedding (UU PDP, Vol. 02 §7):
 * 1. Hapus seluruh objek Storage di semua bucket `WEDDING_STORAGE_BUCKETS`.
 * 2. Hapus baris `public.weddings` (cascade seluruh tabel anak).
 * 3. Tulis jejak audit append-only dengan `wedding_id = null`.
 */
export async function executePermanentWeddingDelete(
  deps: PermanentDeleteDeps,
): Promise<{ deletedStorageObjects: number }> {
  const deletedStorageObjects = await deps.deleteStorageObjects(deps.weddingId);
  await deps.deleteWeddingRow(deps.weddingId);
  await deps.writeAudit({
    weddingId: null,
    actorType: "user",
    actorId: deps.userId,
    action: "wedding.deleted_permanently",
    entityType: "wedding",
    entityId: deps.weddingId,
    meta: { deletedStorageObjects },
  });
  return { deletedStorageObjects };
}
