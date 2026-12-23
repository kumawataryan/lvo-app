// Server-only helper for OpenRouter's OpenAI-compatible chat endpoint.
// Never import this from a client component: it reads the API keys from the server environment.

// Tried in order by OpenRouter (max 3). Free models get retired or rate-limited without notice, so never rely on one.
// Each must allow reasoning to be turned off. Drafts are text only: no photos are sent.
export const DEFAULT_OPENROUTER_MODELS = [
  "nvidia/nemotron-3.5-super-vl:free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
];
// Used when the main list fails. Checked on 2026-12-23: all three returned a complete draft.
export const BACKUP_OPENROUTER_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
];
const MAX_MODELS = 3;
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

// Every key name we accept. Numbered keys are used when set; the unnumbered ones still work on their own.
const KEY_ENV_NAMES = [
  "OPEN_ROUTER_API_KEY_1",
  "OPEN_ROUTER_API_KEY_2",
  "OPEN_ROUTER_API_KEY_3",
  "OPEN_ROUTER_API_KEY_4",
  "OPEN_ROUTER_API_KEY_5",
  "OPEN_ROUTER_API_KEY",
  "OPENROUTER_API_KEY",
];

// Errors that mean "this key cannot serve the request right now", so the next key is worth trying.
const ROTATE_STATUSES = new Set([401, 402, 403, 429]);

// Round-robin start position, so load spreads across keys instead of always hitting the first one.
let nextKeyIndex = 0;

export function openRouterKeys(): string[] {
  const keys = KEY_ENV_NAMES
    .map((name) => process.env[name]?.trim() ?? "")
    .filter(Boolean);
  return [...new Set(keys)];
}

export function openRouterConfig() {
  // OPENROUTER_MODEL, when set, goes first; the defaults stay behind it as fallbacks.
  const preferred = process.env.OPENROUTER_MODEL?.trim();
  const models = [...new Set([...(preferred ? [preferred] : []), ...DEFAULT_OPENROUTER_MODELS])].slice(0, MAX_MODELS);
  return {
    keys: openRouterKeys(),
    models,
    backupModels: BACKUP_OPENROUTER_MODELS.filter((model) => !models.includes(model)).slice(0, MAX_MODELS),
  };
}

// Returns the keys in the order to try them: starting from the next round-robin position.
function keyOrder(keys: string[]) {
  const start = nextKeyIndex % keys.length;
  nextKeyIndex = (nextKeyIndex + 1) % Math.max(keys.length, 1);
  return [...keys.slice(start), ...keys.slice(0, start)];
}

async function callOnce(
  apiKey: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string | Array<Record<string, unknown>> }>,
  { models, temperature, maxTokens }: { models: string[]; temperature: number; maxTokens: number },
) {
  return fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "Template Studio",
    },
    // Turn off hidden reasoning: it otherwise uses the token budget and leaves the JSON answer empty.
    body: JSON.stringify({
      models,
      messages,
      temperature,
      max_tokens: maxTokens,
      reasoning: { enabled: false },
      response_format: { type: "json_object" },
    }),
    // A draft normally takes 5 to 15 seconds. A short limit leaves time for the backup models.
    signal: AbortSignal.timeout(45_000),
    cache: "no-store",
  });
}

export async function requestOpenRouterText(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string | Array<Record<string, unknown>> }>,
  { keys, models, temperature = 0.6, maxTokens = 2000 }: { keys: string[]; models: string[]; temperature?: number; maxTokens?: number },
): Promise<string> {
  if (!keys.length) throw new Error("No OpenRouter API key is configured.");

  let lastStatus = 0;
  for (const apiKey of keyOrder(keys)) {
    const response = await callOnce(apiKey, messages, { models, temperature, maxTokens });
    if (!response.ok) {
      lastStatus = response.status;
      // Try the next key only when this one is rate-limited, out of credit or refused; other errors are final.
      if (ROTATE_STATUSES.has(response.status)) continue;
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error(`OpenRouter request failed (${response.status}). ${detail}`);
    }

    const data = await response.json() as { choices?: Array<{ message?: { content?: string | null } }> };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("The AI returned an empty draft.");
    return content;
  }
  throw new Error(`Every OpenRouter key failed (last status ${lastStatus}).`);
}
