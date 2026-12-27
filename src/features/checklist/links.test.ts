import { describe, expect, it } from "vitest";
import { taskAnchorId, taskHref } from "./links";

describe("tautan tugas", () => {
  it("tautan menunjuk jangkar yang sama dengan id baris", () => {
    const href = taskHref("w1", "t9");
    expect(href).toBe("/app/w/w1/checklist#task-t9");
    expect(href.endsWith(`#${taskAnchorId("t9")}`)).toBe(true);
  });
});
