import { describe, expect, it } from "vitest";
import { isAwaitingRsvp } from "./rsvp-filter";

describe("isAwaitingRsvp", () => {
  it("terkirim atau dibuka tanpa jawaban termasuk belum menjawab", () => {
    expect(isAwaitingRsvp("sent")).toBe(true);
    expect(isAwaitingRsvp("opened")).toBe(true);
  });
  it("belum dikirim, sudah menjawab, dan sudah check-in tidak termasuk", () => {
    expect(isAwaitingRsvp("not_sent")).toBe(false);
    expect(isAwaitingRsvp("rsvp_attending")).toBe(false);
    expect(isAwaitingRsvp("rsvp_declined")).toBe(false);
    expect(isAwaitingRsvp("checked_in")).toBe(false);
  });
});
