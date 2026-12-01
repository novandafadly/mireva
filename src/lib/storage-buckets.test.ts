import { describe, expect, it, vi } from "vitest";
import { WEDDING_STORAGE_BUCKETS, deleteAllWeddingStorageObjects } from "./storage-buckets";

describe("WEDDING_STORAGE_BUCKETS & deleteAllWeddingStorageObjects", () => {
  it("mendaftarkan seluruh bucket wedding di konstanta pusat", () => {
    expect(WEDDING_STORAGE_BUCKETS).toContain("wedding-files");
    expect(WEDDING_STORAGE_BUCKETS).toContain("invitation-media");
  });

  it("menghapus objek secara rekursif pada setiap bucket untuk weddingId terkait", async () => {
    const removedByBucket = new Map<string, string[]>();

    const serviceClient = {
      storage: {
        from(bucket: string) {
          return {
            async list(prefix: string) {
              if (bucket === "wedding-files" && prefix === "w-1") {
                return {
                  data: [
                    { name: "nested", id: null },
                    { name: "root.pdf", id: "obj-1" },
                  ],
                  error: null,
                };
              }
              if (bucket === "wedding-files" && prefix === "w-1/nested") {
                return {
                  data: [{ name: "contract.pdf", id: "obj-2" }],
                  error: null,
                };
              }
              if (bucket === "invitation-media" && prefix === "w-1") {
                return {
                  data: [{ name: "hero.webp", id: "obj-3" }],
                  error: null,
                };
              }
              return { data: [], error: null };
            },
            async remove(paths: string[]) {
              const existing = removedByBucket.get(bucket) ?? [];
              removedByBucket.set(bucket, [...existing, ...paths]);
              return { data: paths.map((name) => ({ name })), error: null };
            },
          };
        },
      },
    };

    const deletedCount = await deleteAllWeddingStorageObjects(serviceClient, "w-1");
    expect(deletedCount).toBe(3);
    expect(removedByBucket.get("wedding-files")?.sort()).toEqual([
      "w-1/nested/contract.pdf",
      "w-1/root.pdf",
    ]);
    expect(removedByBucket.get("invitation-media")).toEqual(["w-1/hero.webp"]);
  });

  it("mengembalikan error bila Storage API gagal menghapus objek", async () => {
    const serviceClient = {
      storage: {
        from() {
          return {
            async list() {
              return { data: [{ name: "a.pdf", id: "1" }], error: null };
            },
            async remove() {
              return { data: null, error: { message: "storage_down" } };
            },
          };
        },
      },
    };

    const removeSpy = vi.fn(() => deleteAllWeddingStorageObjects(serviceClient, "w-1"));
    await expect(removeSpy()).rejects.toThrow("storage_down");
  });
});
