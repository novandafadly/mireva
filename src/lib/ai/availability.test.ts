import { describe, expect, it } from "vitest";
import { isAiAvailable } from "./availability";

describe("isAiAvailable", () => {
  it("tersedia di produksi hanya bila ada kunci API", () => {
    expect(isAiAvailable({ NODE_ENV: "production", ANTHROPIC_API_KEY: "sk-ant-x" })).toBe(true);
    expect(isAiAvailable({ NODE_ENV: "production" })).toBe(false);
    expect(isAiAvailable({ NODE_ENV: "production", ANTHROPIC_API_KEY: "   " })).toBe(false);
  });

  it("tersedia di luar produksi walau tanpa kunci (penyedia palsu untuk pengembangan)", () => {
    expect(isAiAvailable({ NODE_ENV: "development" })).toBe(true);
    expect(isAiAvailable({ NODE_ENV: "test" })).toBe(true);
  });
});
