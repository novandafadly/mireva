import { describe, expect, it } from "vitest";
import {
  FakeAssistantProvider,
  loadAssistantContext,
  parseAssistantReply,
  renderContext,
  type AssistantContext,
} from "./assistant";

describe("parseAssistantReply (output model tidak dipercaya)", () => {
  it("accepts a valid reply and keeps only known action kinds and stages", () => {
    const reply = parseAssistantReply(
      'Ini: {"answer":"Mulai dari venue.","actions":[{"kind":"add_checklist_item","title":"Survei venue","stage":"m9","dueDate":"2027-02-01"}]}',
    );
    expect(reply.answer).toBe("Mulai dari venue.");
    expect(reply.actions).toEqual([
      { kind: "add_checklist_item", title: "Survei venue", stage: "m9", dueDate: "2027-02-01" },
    ]);
  });

  it("drops unknown action kinds, bad stages, bad dates and caps the action count", () => {
    const reply = parseAssistantReply(
      JSON.stringify({
        answer: "ok",
        actions: [
          { kind: "delete_all", title: "x", stage: "m9" },
          { kind: "add_checklist_item", title: "A", stage: "zzz" },
          { kind: "add_checklist_item", title: "B", stage: "m9", dueDate: "besok" },
          { kind: "add_checklist_item", title: "C", stage: "m9" },
          { kind: "add_checklist_item", title: "D", stage: "m6" },
          { kind: "add_checklist_item", title: "E", stage: "m3" },
          { kind: "add_checklist_item", title: "F", stage: "m1" },
        ],
      }),
    );
    expect(reply.actions.map((a) => a.title)).toEqual(["C", "D", "E"]);
  });

  it("scrubs PII from answers and titles and rejects non-JSON output", () => {
    const reply = parseAssistantReply(
      JSON.stringify({
        answer: "Hubungi 081234567890 atau a@b.id",
        actions: [{ kind: "add_checklist_item", title: "Telepon 081234567890", stage: "m1" }],
      }),
    );
    expect(reply.answer).not.toContain("081234567890");
    expect(reply.actions[0]?.title).toContain("[TELEPON]");
    expect(() => parseAssistantReply("tidak ada json")).toThrow("invalid_ai_json");
    expect(() => parseAssistantReply('{"answer":""}')).toThrow("invalid_ai_schema");
  });
});

describe("loadAssistantContext (konteks mengikuti izin)", () => {
  function fakeSupabase(tables: string[]) {
    const chain = (rows: unknown[]) => {
      const builder: Record<string, unknown> = {};
      for (const method of ["select", "eq", "order", "limit", "neq"]) {
        builder[method] = () => builder;
      }
      builder.then = (resolve: (value: unknown) => void) => resolve({ data: rows, error: null });
      return builder;
    };
    return {
      from(table: string) {
        tables.push(table);
        return chain([]);
      },
    };
  }

  it("never reads budget or guest tables without those permissions", async () => {
    const tables: string[] = [];
    await loadAssistantContext(fakeSupabase(tables) as never, "w1", {
      budget: false,
      guests: false,
    });
    expect(tables).toContain("checklist_items");
    expect(tables).not.toContain("budget_items");
    expect(tables).not.toContain("budget_categories");
    expect(tables).not.toContain("guests");
  });

  it("reads budget and guests when permitted", async () => {
    const tables: string[] = [];
    await loadAssistantContext(fakeSupabase(tables) as never, "w1", { budget: true, guests: true });
    expect(tables).toEqual(expect.arrayContaining(["budget_items", "guests"]));
  });
});

describe("renderContext", () => {
  it("omits sections that were not loaded and never includes guest names", () => {
    const context: AssistantContext = {
      weddingName: "Rina & Dimas",
      checklist: [{ title: "Booking MUA", status: "todo", stage: "m6", dueDate: null }],
      sessions: [],
    };
    const text = renderContext(context);
    expect(text).toContain("Booking MUA");
    expect(text).not.toContain("Anggaran");
    expect(text).not.toContain("Tamu");
  });
});

describe("FakeAssistantProvider", () => {
  it("proposes a checklist item only when asked to add one", async () => {
    const provider = new FakeAssistantProvider();
    const plain = await provider.reply({ context: "x", history: [], message: "Apa kabar?" });
    expect(plain.reply.actions).toEqual([]);
    const add = await provider.reply({
      context: "x",
      history: [],
      message: "tambah checklist Survei katering",
    });
    expect(add.reply.actions).toHaveLength(1);
    expect(add.reply.actions[0]?.title).toBe("Survei katering");
  });
});
