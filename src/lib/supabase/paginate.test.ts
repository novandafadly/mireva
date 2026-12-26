import { describe, expect, it } from "vitest";
import { fetchAllResult, fetchAllRows } from "./paginate";

function source(total: number) {
  const calls: [number, number][] = [];
  const fetchPage = async (from: number, to: number) => {
    calls.push([from, to]);
    const data = Array.from(
      { length: Math.max(0, Math.min(to + 1, total) - from) },
      (_, i) => from + i,
    );
    return { data, error: null };
  };
  return { calls, fetchPage };
}

describe("fetchAllRows", () => {
  it("mengambil semua baris melewati batas satu halaman", async () => {
    const { fetchPage, calls } = source(2500);
    const rows = await fetchAllRows(fetchPage, 1000);
    expect(rows).toHaveLength(2500);
    expect(rows[2499]).toBe(2499);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("jumlah pas kelipatan halaman tetap berhenti dengan benar", async () => {
    const { fetchPage } = source(2000);
    expect(await fetchAllRows(fetchPage, 1000)).toHaveLength(2000);
  });

  it("daftar kosong mengembalikan array kosong", async () => {
    const { fetchPage } = source(0);
    expect(await fetchAllRows(fetchPage, 1000)).toEqual([]);
  });

  it("melempar galat, tidak memotong diam-diam", async () => {
    let call = 0;
    await expect(
      fetchAllRows(async () => {
        call += 1;
        return call === 1
          ? { data: Array.from({ length: 1000 }, (_, i) => i), error: null }
          : { data: null, error: { message: "timeout" } };
      }),
    ).rejects.toThrow("timeout");
  });
});

describe("fetchAllResult", () => {
  it("mengembalikan data lengkap tanpa galat", async () => {
    const { fetchPage } = source(1500);
    const result = await fetchAllResult(fetchPage, 1000);
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(1500);
  });

  it("mengembalikan galat dan data kosong, bukan data terpotong", async () => {
    let call = 0;
    const result = await fetchAllResult(async () => {
      call += 1;
      return call === 1
        ? { data: Array.from({ length: 1000 }, (_, i) => i), error: null }
        : { data: null, error: { message: "timeout" } };
    });
    expect(result.error).toEqual({ message: "timeout" });
    expect(result.data).toEqual([]);
  });
});
