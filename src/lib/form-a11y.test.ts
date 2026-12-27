// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FormError } from "@/components/form-error";
import { invalidFieldProps } from "./form-a11y";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("penanda isian tidak sah", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  async function mount() {
    await act(async () => {
      root.render(
        createElement(
          "form",
          { ...invalidFieldProps, noValidate: false },
          createElement("input", { name: "nama", required: true, "aria-label": "Nama" }),
          createElement("input", { name: "kota", "aria-label": "Kota" }),
        ),
      );
    });
    return host.querySelector("form")!;
  }

  it("menandai isian wajib yang kosong dengan aria-invalid saat dikirim", async () => {
    const form = await mount();
    await act(async () => {
      form.requestSubmit();
    });
    expect(form.querySelector('[name="nama"]')!.getAttribute("aria-invalid")).toBe("true");
    expect(form.querySelector('[name="kota"]')!.hasAttribute("aria-invalid")).toBe(false);
  });

  it("mencabut tanda pada select yang hanya memicu change", async () => {
    await act(async () => {
      root.render(
        createElement(
          "form",
          { ...invalidFieldProps },
          createElement(
            "select",
            { name: "jenis", required: true, "aria-label": "Jenis" },
            createElement("option", { value: "" }, "Pilih"),
            createElement("option", { value: "a" }, "A"),
          ),
        ),
      );
    });
    const form = host.querySelector("form")!;
    await act(async () => {
      form.requestSubmit();
    });
    const select = form.querySelector("select")!;
    expect(select.getAttribute("aria-invalid")).toBe("true");
    await act(async () => {
      select.value = "a";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(select.hasAttribute("aria-invalid")).toBe(false);
  });

  it("mencabut tanda begitu isian diubah", async () => {
    const form = await mount();
    await act(async () => {
      form.requestSubmit();
    });
    const input = form.querySelector<HTMLInputElement>('[name="nama"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "Rina",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });
});

describe("FormError", () => {
  it("memindahkan fokus ke pesan galat saat muncul", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(createElement(FormError, { className: "text-sm" }, "Nama wajib diisi."));
    });
    const alert = host.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(document.activeElement).toBe(alert);
    act(() => root.unmount());
    host.remove();
  });
});
