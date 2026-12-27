import { describe, expect, it } from "vitest";
import { privacyContact } from "./privacy-contact";

describe("privacyContact", () => {
  it("kosong bila env tidak diisi", () => {
    expect(privacyContact({})).toEqual({ name: null, email: null });
  });
  it("membaca nama dan email yang valid", () => {
    expect(
      privacyContact({ PRIVACY_CONTACT_NAME: " Tim Data ", PRIVACY_CONTACT_EMAIL: " a@b.id " }),
    ).toEqual({ name: "Tim Data", email: "a@b.id" });
  });
  it("menolak email yang bentuknya tidak sah", () => {
    expect(privacyContact({ PRIVACY_CONTACT_EMAIL: "bukan email" }).email).toBeNull();
    expect(privacyContact({ PRIVACY_CONTACT_EMAIL: "a@b.id<script>" }).email).toBeNull();
  });
});
