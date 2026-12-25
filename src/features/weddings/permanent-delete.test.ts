import { describe, expect, it, vi } from "vitest";
import { executePermanentWeddingDelete } from "./permanent-delete";

const PATHS = [
  { bucket: "wedding-files", path: "w-123/a.pdf" },
  { bucket: "invitation-media", path: "w-123/hero.webp" },
];

describe("executePermanentWeddingDelete", () => {
  it("urutan: kumpulkan path -> hapus baris DB -> hapus berkas -> tulis audit", async () => {
    const steps: string[] = [];

    const result = await executePermanentWeddingDelete({
      weddingId: "w-123",
      userId: "u-999",
      collectStoragePaths: vi.fn(async (id: string) => {
        steps.push(`collect:${id}`);
        return PATHS;
      }),
      deleteWeddingRow: vi.fn(async (id: string) => {
        steps.push(`db:${id}`);
      }),
      removeStoragePaths: vi.fn(async (paths) => {
        steps.push(`remove:${paths.length}`);
      }),
      writeAudit: vi.fn(async (entry) => {
        steps.push(`audit:${entry.action}:${entry.weddingId ?? "null"}`);
      }),
    });

    expect(result).toEqual({ deletedStorageObjects: 2, storageCleanupComplete: true });
    expect(steps).toEqual([
      "collect:w-123",
      "db:w-123",
      "remove:2",
      "audit:wedding.deleted_permanently:null",
    ]);
  });

  it("galat database: tidak ada berkas yang dihapus dan tidak ada audit", async () => {
    const removeStoragePaths = vi.fn(async () => {});
    const writeAudit = vi.fn(async () => {});

    await expect(
      executePermanentWeddingDelete({
        weddingId: "w-123",
        userId: "u-999",
        collectStoragePaths: vi.fn(async () => PATHS),
        deleteWeddingRow: vi.fn(async () => {
          throw new Error("db_failed");
        }),
        removeStoragePaths,
        writeAudit,
      }),
    ).rejects.toThrow("db_failed");

    expect(removeStoragePaths).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("galat saat mengumpulkan path: baris DB tidak dihapus", async () => {
    const deleteWeddingRow = vi.fn(async () => {});

    await expect(
      executePermanentWeddingDelete({
        weddingId: "w-123",
        userId: "u-999",
        collectStoragePaths: vi.fn(async () => {
          throw new Error("list_failed");
        }),
        deleteWeddingRow,
        removeStoragePaths: vi.fn(async () => {}),
        writeAudit: vi.fn(async () => {}),
      }),
    ).rejects.toThrow("list_failed");

    expect(deleteWeddingRow).not.toHaveBeenCalled();
  });

  it("galat saat menghapus berkas setelah DB terhapus: tetap sukses, audit mencatat sisa", async () => {
    const writeAudit = vi.fn(async () => {});

    const result = await executePermanentWeddingDelete({
      weddingId: "w-123",
      userId: "u-999",
      collectStoragePaths: vi.fn(async () => PATHS),
      deleteWeddingRow: vi.fn(async () => {}),
      removeStoragePaths: vi.fn(async () => {
        throw new Error("storage_failed");
      }),
      writeAudit,
    });

    expect(result).toEqual({ deletedStorageObjects: 0, storageCleanupComplete: false });
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        meta: { deletedStorageObjects: 0, storageCleanupComplete: false, pendingStorageObjects: 2 },
      }),
    );
  });
});
