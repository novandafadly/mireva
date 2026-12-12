import "server-only";
import { createClient } from "@/lib/supabase/server";

export type AssistantMessage = { id: string; role: "user" | "assistant"; content: string };
export type AssistantAction = {
  id: string;
  title: string;
  stage: string;
  dueDate: string | null;
  status: "pending" | "applied" | "rejected" | "expired";
  expiresAt: string;
};
export type AssistantThread = {
  id: string;
  messages: AssistantMessage[];
  actions: AssistantAction[];
};

/** Percakapan terbaru milik pengguna (RLS: hanya miliknya). Usulan basi ditampilkan sebagai expired. */
export async function getLatestThread(weddingId: string): Promise<AssistantThread | null> {
  const supabase = await createClient();
  const { data: thread } = await supabase
    .from("ai_threads")
    .select("id")
    .eq("wedding_id", weddingId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!thread) return null;

  const [{ data: messages }, { data: actions }] = await Promise.all([
    supabase
      .from("ai_messages")
      .select("id, role, content")
      .eq("thread_id", thread.id)
      .order("created_at")
      .limit(100),
    supabase
      .from("ai_actions")
      .select("id, after_state, status, expires_at")
      .eq("thread_id", thread.id)
      .order("created_at")
      .limit(50),
  ]);

  const now = Date.now();
  return {
    id: thread.id,
    messages: (messages ?? []).map((row) => ({
      id: row.id,
      role: row.role as "user" | "assistant",
      content: row.content,
    })),
    actions: (actions ?? []).map((row) => {
      const after = (row.after_state ?? {}) as {
        title?: string;
        stage?: string;
        dueDate?: string | null;
      };
      const expired = row.status === "pending" && new Date(row.expires_at).getTime() <= now;
      return {
        id: row.id,
        title: String(after.title ?? ""),
        stage: String(after.stage ?? ""),
        dueDate: after.dueDate ?? null,
        status: (expired ? "expired" : row.status) as AssistantAction["status"],
        expiresAt: row.expires_at,
      };
    }),
  };
}
