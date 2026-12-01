import { describe, expect, it, vi } from "vitest";
import { executePermanentWeddingDelete } from "./permanent-delete";

describe("executePermanentWeddingDelete", () => {
  it("menjalankan urutan wajib: hapus objek Storage dulu -> DELETE weddings -> tulis audit_logs", async () => {
    const steps: string[] = [];

    const result = await executePermanentWeddingDelete({
      weddingId: "w-123",
      userId: "u-999",
      deleteStorageObjects: vi.fn(async (id: string) => {
        steps.push(`storage:${id}`);
        return 4;
      }),
      deleteWeddingRow: vi.fn(async (id: string) => {
        steps.push(`db:${id}`);
      }),
      writeAudit: vi.fn(async (entry) => {
        steps.push(`audit:${entry.action}:${entry.weddingId ?? "null"}`);
      }),
    });

    expect(result).toEqual({ deletedStorageObjects: 4 });
    expect(steps).toEqual(["storage:w-123", "db:w-123", "audit:wedding.deleted_permanently:null"]);
  });

  it("membatalkan penghapusan DB bila penghapusan Storage gagal agar tidak ada objek yatim", async () => {
    const deleteWeddingRow = vi.fn(async () => {});
    const writeAudit = vi.fn(async () => {});

    await expect(
      executePermanentWeddingDelete({
        weddingId: "w-123",
        userId: "u-999",
        deleteStorageObjects: vi.fn(async () => {
          throw new Error("storage_failed");
        }),
        deleteWeddingRow,
        writeAudit,
      }),
    ).rejects.toThrow("storage_failed");

    expect(deleteWeddingRow).not.toHaveBeenCalled();
    expect(writeAudit).not.toHaveBeenCalled();
  });
});
