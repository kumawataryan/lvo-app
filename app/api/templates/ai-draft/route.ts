import { canUserAddTemplates } from "@/lib/auth/permissions";
import { buildDraftMessages, parseAiDraft, type AiDraftInput, type AiDifficulty } from "@/lib/templates/ai-draft";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { openRouterConfig, requestOpenRouterText } from "@/lib/templates/openrouter";

const DIFFICULTIES: AiDifficulty[] = ["easy", "medium", "advanced"];

// Up to two model calls of 45 seconds each.
export const maxDuration = 100;

function clampInteger(value: unknown, min: number, max: number, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
}

// Drafts only generate text. Nothing here writes to Supabase.
export async function POST(request: Request) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!canUserAddTemplates(user)) return Response.json({ error: "You do not have permission." }, { status: 403 });

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  if (title.length < 3) return Response.json({ error: "Type a title first (at least 3 letters)." }, { status: 400 });

  const input: AiDraftInput = {
    title,
    categoryNames: Array.isArray(body.categoryNames)
      ? body.categoryNames.filter((name): name is string => typeof name === "string").map((name) => name.slice(0, 60)).slice(0, 6)
      : [],
    minimumAge: clampInteger(body.minimumAge, 0, 16, 4),
    maximumAge: clampInteger(body.maximumAge, 0, 16, 8),
    difficulty: DIFFICULTIES.includes(body.difficulty as AiDifficulty) ? body.difficulty as AiDifficulty : "easy",
    durationMinutes: clampInteger(body.durationMinutes, 1, 1440, 15),
    notes: typeof body.notes === "string" ? body.notes.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 500) : "",
  };

  const { keys, models, backupModels } = openRouterConfig();
  if (!keys.length) return Response.json({ error: "AI drafts are not configured yet." }, { status: 503 });

  const fallback = { title: input.title, durationMinutes: input.durationMinutes, difficulty: input.difficulty };

  // Tried in order until one gives a complete draft. Free models hit rate limits, go offline or return
  // broken JSON without notice, so a failed step moves on to the backup models.
  const steps = [
    { name: "main models", models },
    ...(backupModels.length ? [{ name: "backup models", models: backupModels }] : []),
  ];
  const messages = buildDraftMessages(input);

  let reachedAi = false;
  for (const step of steps) {
    try {
      const raw = await requestOpenRouterText(messages, { keys, models: step.models });
      reachedAi = true;
      const suggestion = parseAiDraft(raw, fallback);
      if (suggestion) return Response.json({ suggestion });
      console.error(`AI draft incomplete (${step.name}).`);
    } catch (error) {
      // Log the real reason on the server; the author only sees the friendly message.
      console.error(`AI draft failed (${step.name}):`, error);
    }
  }

  return Response.json({
    error: reachedAi
      ? "The AI draft came back incomplete. Try again."
      : "The free AI models are busy or unavailable right now. Try again in a few minutes.",
  }, { status: 502 });
}
