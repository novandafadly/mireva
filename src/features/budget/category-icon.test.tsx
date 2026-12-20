import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CategoryIcon, ICON_COMPONENT_KEYS } from "./category-icon";
import { DEFAULT_ICON, ICON_KEYS } from "./icons";

describe("CategoryIcon", () => {
  it("setiap kunci ikon terdaftar punya gambar, tanpa kelebihan", () => {
    expect([...ICON_COMPONENT_KEYS].sort()).toEqual([...ICON_KEYS].sort());
  });

  it("menggambar svg yang disembunyikan dari pembaca layar", () => {
    const html = renderToStaticMarkup(<CategoryIcon name="bunga" className="size-5" />);
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("size-5");
  });

  it("kunci tak dikenal jatuh ke ikon bawaan", () => {
    expect(renderToStaticMarkup(<CategoryIcon name="usang" />)).toBe(
      renderToStaticMarkup(<CategoryIcon name={DEFAULT_ICON} />),
    );
  });
});
