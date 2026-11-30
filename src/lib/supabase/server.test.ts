import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "./server";

const { io, cookies, createServerClient } = vi.hoisted(() => ({
  io: vi.fn<() => Promise<void>>(),
  cookies: vi.fn(async () => ({ getAll: () => [], set: () => {} })),
  createServerClient: vi.fn(() => ({})),
}));

vi.mock("next/cache", () => ({ io }));
vi.mock("next/headers", () => ({ cookies }));
vi.mock("@supabase/ssr", () => ({ createServerClient }));
vi.mock("@/lib/env", () => ({ publicEnv: () => ({}) }));

describe("createClient", () => {
  beforeEach(() => vi.clearAllMocks());

  // Saat prerender, io() tidak pernah selesai. Klien tidak boleh terlanjur dibuat,
  // karena pembuatannya saja sudah membaca jam lewat auth-js.
  it("tidak membuat klien sebelum io() selesai", async () => {
    let release!: () => void;
    io.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));

    const pending = createClient();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createServerClient).not.toHaveBeenCalled();

    release();
    await pending;
    expect(createServerClient).toHaveBeenCalledOnce();
  });

  // Urutan ini menentukan strategi prefetch: prerender saat build harus sempat
  // menyentuh cookies() sebelum berhenti di io().
  it("membaca cookies sebelum io()", async () => {
    io.mockResolvedValue();

    await createClient();

    expect(cookies.mock.invocationCallOrder[0]).toBeLessThan(io.mock.invocationCallOrder[0]!);
  });
});
