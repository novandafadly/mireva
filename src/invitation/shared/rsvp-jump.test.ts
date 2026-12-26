import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { INVITATION_TEMPLATES, TEMPLATE_KEYS } from "../templates";
import { readableTextOn, RsvpJump } from "./rsvp-jump";

describe("tombol Konfirmasi kehadiran di hero", () => {
  it("menuju formulir RSVP dan memakai warna aksen template", () => {
    const template = INVITATION_TEMPLATES["kertas-klasik"];
    const html = renderToStaticMarkup(
      createElement(RsvpJump, { label: "Konfirmasi kehadiran", template }),
    );
    expect(html).toContain('href="#rsvp"');
    expect(html).toContain("Konfirmasi kehadiran");
    expect(html.toLowerCase()).toContain(template.accent.toLowerCase());
  });

  it("memilih teks gelap di atas aksen terang dan putih di atas aksen gelap", () => {
    expect(readableTextOn("#E2BE8D")).toBe("#111111");
    expect(readableTextOn("#1F3A5F")).toBe("#FFFFFF");
    expect(readableTextOn("bukan-warna")).toBe("#FFFFFF");
  });

  it.each(TEMPLATE_KEYS)("%s memasang tombol hanya saat formulir RSVP ada", (key) => {
    const source = readFileSync(join(__dirname, "..", key, "view.tsx"), "utf8");
    expect(source).toContain("guestSlot ? <RsvpJump");
  });

  it("formulir RSVP punya jangkar dan isian 16px dengan kontrol minimal 48px", () => {
    const source = readFileSync(join(__dirname, "..", "rsvp-client.tsx"), "utf8");
    expect(source).toContain('id="rsvp"');
    expect(source).not.toContain("h-10 rounded-lg");
    expect(source).not.toContain("h-11 rounded-lg border bg-white px-3 text-sm");
    expect(source).toContain("h-12 rounded-lg border bg-white px-3 text-base");
  });
});
