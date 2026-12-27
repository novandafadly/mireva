// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseRupiah } from "@/lib/money";
import { AmountInput } from "./amount-input";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;

function type(el: HTMLInputElement, value: string) {
  nativeSetter.call(el, value);
  el.setSelectionRange(value.length, value.length);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("AmountInput dalam formulir", () => {
  let host: HTMLDivElement;
  let root: Root;
  let submitted: FormData | null;

  beforeEach(() => {
    submitted = null;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  async function mount(defaultValue?: string) {
    await act(async () => {
      root.render(
        createElement(
          "form",
          {
            onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              submitted = new FormData(event.currentTarget);
            },
          },
          createElement(AmountInput, { name: "amount", defaultValue }),
          createElement("button", { type: "submit" }, "Simpan"),
        ),
      );
    });
    return host.querySelector<HTMLInputElement>('input[name="amount"]')!;
  }

  it("menampilkan titik ribuan saat mengetik, dan server membaca angka yang sama", async () => {
    const input = await mount();
    await act(async () => type(input, "1500000"));
    expect(input.value).toBe("1.500.000");
    await act(async () => host.querySelector("button")!.click());
    expect(parseRupiah(String(submitted!.get("amount")))).toBe(1_500_000);
  });

  it("tetap benar bila diketik bertahap angka demi angka", async () => {
    const input = await mount();
    for (const partial of ["2", "25", "250", "2500", "25000", "250000", "2500000"]) {
      await act(async () => type(input, partial));
    }
    expect(input.value).toBe("2.500.000");
    await act(async () => host.querySelector("button")!.click());
    expect(parseRupiah(String(submitted!.get("amount")))).toBe(2_500_000);
  });

  it("nilai awal tetap terkirim apa adanya bila tidak diubah", async () => {
    const input = await mount("750.000");
    expect(input.value).toBe("750.000");
    await act(async () => host.querySelector("button")!.click());
    expect(parseRupiah(String(submitted!.get("amount")))).toBe(750_000);
  });

  it("isian bukan angka tidak dihapus diam-diam dan ditolak oleh pembaca nominal", async () => {
    const input = await mount();
    await act(async () => type(input, "1,5jt"));
    expect(input.value).toBe("1,5jt");
    await act(async () => host.querySelector("button")!.click());
    expect(parseRupiah(String(submitted!.get("amount")))).toBeNull();
  });
});
