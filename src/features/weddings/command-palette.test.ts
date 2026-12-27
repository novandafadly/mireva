// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { CommandPalette } from "./command-palette";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("CommandPalette", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    // jsdom tidak punya scrollIntoView.
    Element.prototype.scrollIntoView = vi.fn();
    host = document.createElement("div");
    host.id = "header-host";
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("menampilkan dialog di body, bukan di dalam header yang bisa memotongnya", async () => {
    await act(async () => {
      root.render(
        createElement(CommandPalette, {
          entries: [{ href: "/app", label: "Beranda", group: "Halaman" }],
        }),
      );
    });
    const trigger = host.querySelector("button");
    expect(trigger).not.toBeNull();
    await act(async () => {
      trigger!.click();
    });
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(host.contains(dialog)).toBe(false);
    expect(dialog!.parentElement).toBe(document.body);
  });

  it("menutup dialog dengan tombol tutup dan melepasnya dari body", async () => {
    await act(async () => {
      root.render(
        createElement(CommandPalette, {
          entries: [{ href: "/app", label: "Beranda", group: "Halaman" }],
        }),
      );
    });
    await act(async () => {
      host.querySelector("button")!.click();
    });
    await act(async () => {
      document.querySelector<HTMLButtonElement>('[aria-label="Tutup pencarian"]')!.click();
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
