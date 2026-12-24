import { describe, expect, it } from "vitest";
import {
  vendorInstagramHref,
  vendorMailHref,
  vendorTelHref,
  vendorWaHref,
  vendorWebsiteHref,
} from "./contact-links";

describe("vendor contact links", () => {
  it("normalizes Indonesian phone numbers for wa.me and tel:", () => {
    expect(vendorWaHref("0812-3456-7890")).toBe("https://wa.me/6281234567890");
    expect(vendorTelHref("+62 812-3456-7890")).toBe("tel:+6281234567890");
    expect(vendorWaHref("12")).toBeNull();
  });

  it("validates email, instagram handle, and safe http(s) website URLs", () => {
    expect(vendorMailHref("tim@vendor.test")).toBe("mailto:tim@vendor.test");
    expect(vendorMailHref("bukan-email")).toBeNull();
    expect(vendorInstagramHref("@dekor.bandung")).toBe("https://instagram.com/dekor.bandung");
    expect(vendorInstagramHref("https://instagram.com/dekor.bandung/")).toBe(
      "https://instagram.com/dekor.bandung",
    );
    expect(vendorWebsiteHref("vendor.test")).toBe("https://vendor.test/");
    expect(vendorWebsiteHref("javascript:alert(1)")).toBeNull();
  });
});
