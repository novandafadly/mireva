import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { isAiAvailable } from "@/lib/ai/availability";
import {
  getAssistantProvider,
  loadAssistantContext,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_CHARS,
  renderContext,
  type SupabaseLike,
} from "@/lib/ai/assistant";
import { currentWibMonth } from "@/lib/ai/receipt";
import { limit } from "@/lib/entitlements";
import { checkRateLimits, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

const payloadSchema = z.object({
  weddingId: z.uuid(),
  threadId: z.uuid().optional(),
  message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
});

function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error, ...extra }, { status, headers: NO_STORE });
}

/**
 * Asisten AI kontekstual (Phase 3.4 / F-21).
 * - Hanya sesi RLS pengguna (`createClient()`); tidak ada jalur `service_role` ke data wedding.
 * - Kuota `ai.monthly_tokens` ditegakkan (reset bulanan WIB) dan dicatat di `ai_usage`.
 * - AI hanya MENGUSULKAN: usulan disimpan `pending` di `ai_actions` dan baru berlaku setelah
 *   pengguna menyetujui diff-nya (D-021). Isi prompt dan jawaban tidak pernah dicatat ke log.
 */
export async function POST(request: NextRequest) {
  if (!isAiAvailable()) return fail(503, "ai_unavailable");
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "invalid_json");
  }
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) return fail(400, "invalid_payload");
  const input = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401, "unauthorized");

  const context = await getWeddingContext(input.weddingId, user.id);
  if (!context || !canView(context, "planning") || context.status !== "active") {
    return fail(403, "forbidden");
  }

  const limited = await checkRateLimits([
    {
      key: `ai:assistant:user:${user.id}`,
      limit: RATE_LIMIT_POLICIES.aiAssistantUser.limit,
      windowSeconds: RATE_LIMIT_POLICIES.aiAssistantUser.windowSeconds,
    },
  ]);
  if (!limited.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(limited.retryAfterSeconds) } },
    );
  }

  const monthWib = currentWibMonth();
  const monthlyQuota = limit(context.entitlements, "ai.monthly_tokens");
  if (monthlyQuota <= 0) return fail(403, "ai_not_included");
  const { data: usageRows } = await supabase
    .from("ai_usage")
    .select("tokens_used")
    .eq("wedding_id", input.weddingId)
    .eq("month_wib", monthWib);
  const usedSoFar = (usageRows ?? []).reduce((sum, row) => sum + row.tokens_used, 0);
  if (usedSoFar >= monthlyQuota) {
    return fail(429, "ai_quota_exceeded", { used: usedSoFar, quota: monthlyQuota });
  }

  // Percakapan: pakai yang ada (RLS memastikan milik pengguna) atau mulai yang baru.
  let threadId = input.threadId;
  if (threadId) {
    const { data: thread } = await supabase
      .from("ai_threads")
      .select("id")
      .eq("id", threadId)
      .eq("wedding_id", input.weddingId)
      .maybeSingle();
    if (!thread) return fail(404, "thread_not_found");
  } else {
    const { data: created, error } = await supabase
      .from("ai_threads")
      .insert({ wedding_id: input.weddingId, title: input.message.slice(0, 80) })
      .select("id")
      .single();
    if (error || !created) return fail(500, "thread_create_failed");
    threadId = created.id;
  }

  const { data: historyRows } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("thread_id", threadId)
    .order("created_at", { ascending: false })
    .limit(MAX_HISTORY_MESSAGES);
  const history = (historyRows ?? [])
    .reverse()
    .map((row) => ({ role: row.role as "user" | "assistant", content: row.content }));

  const assistantContext = await loadAssistantContext(
    supabase as unknown as SupabaseLike,
    input.weddingId,
    { budget: canView(context, "budget"), guests: canView(context, "guests") },
    context.displayName,
  );

  let result;
  try {
    result = await getAssistantProvider().reply({
      context: renderContext(assistantContext),
      history,
      message: input.message,
    });
  } catch {
    return fail(502, "ai_failed");
  }

  const isDemoMode = result.provider === "fake";
  const chargedTokens = isDemoMode ? 0 : result.tokens;

  // Jangan potong kuota pada mode demo (penyedia palsu tanpa ANTHROPIC_API_KEY).
  if (!isDemoMode) {
    const { error: usageError } = await supabase.from("ai_usage").insert({
      wedding_id: input.weddingId,
      user_id: user.id,
      month_wib: monthWib,
      feature: "assistant",
      tokens_used: chargedTokens,
    });
    if (usageError) {
      const isQuota = usageError.message.includes("ai_quota_exceeded");
      return fail(isQuota ? 429 : 500, isQuota ? "ai_quota_exceeded" : "usage_record_failed");
    }
  }

  const { error: messageError } = await supabase.from("ai_messages").insert([
    { wedding_id: input.weddingId, thread_id: threadId, role: "user", content: input.message },
    {
      wedding_id: input.weddingId,
      thread_id: threadId,
      role: "assistant",
      content: result.reply.answer,
    },
  ]);
  if (messageError) return fail(500, "message_save_failed");

  const actions: { id: string; title: string; stage: string; dueDate: string | null }[] = [];
  for (const action of result.reply.actions) {
    const { data: row } = await supabase
      .from("ai_actions")
      .insert({
        wedding_id: input.weddingId,
        thread_id: threadId,
        kind: action.kind,
        payload: { title: action.title, stage: action.stage, dueDate: action.dueDate ?? "" },
        before_state: null,
        after_state: { title: action.title, stage: action.stage, dueDate: action.dueDate ?? null },
      })
      .select("id")
      .single();
    if (row) {
      actions.push({
        id: row.id,
        title: action.title,
        stage: action.stage,
        dueDate: action.dueDate ?? null,
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      demoMode: isDemoMode,
      threadId,
      answer: result.reply.answer,
      actions,
      remainingTokens: Math.max(0, monthlyQuota - usedSoFar - chargedTokens),
    },
    { status: 200, headers: NO_STORE },
  );
}
