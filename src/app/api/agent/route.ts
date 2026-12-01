import Anthropic from "@anthropic-ai/sdk";
import { agentFacts } from "@/content/agent-facts";
import { isAgentEnabled } from "@/lib/agent-config";
import { agentMessages, buildSystemPrompt } from "@/lib/agent-prompt";
import { hasLocale, type Locale } from "@/lib/i18n";
import { clientIp, rateLimit, sameOrigin } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_MODEL = "claude-opus-5-5";
const MODEL = process.env.AGENT_MODEL || DEFAULT_MODEL;

const MAX_TURNS = 9; // five visitor messages and the four replies between them
const MAX_CHARS = 2000;

type Turn = { role: "user" | "assistant"; content: string };

function parseTurns(value: unknown): Turn[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_TURNS) return null;
  const turns: Turn[] = [];
  for (const [index, item] of value.entries()) {
    if (typeof item !== "object" || item === null) return null;
    const { role, content } = item as Record<string, unknown>;
    const expected = index % 2 === 0 ? "user" : "assistant";
    if (role !== expected || typeof content !== "string") return null;
    const text = content.trim();
    if (!text || text.length > MAX_CHARS) return null;
    turns.push({ role: expected, content: text });
  }
  return turns.length % 2 === 1 ? turns : null; // the last turn is the visitor's
}

const json = (body: unknown, status: number, headers?: Record<string, string>) =>
  Response.json(body, { status, headers });

export async function POST(request: Request) {
  if (!isAgentEnabled()) return json({ error: "not_configured" }, 503);
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);

  const ip = clientIp(request);
  const perVisitor = rateLimit(`agent:${ip}`, 12, 10 * 60 * 1000);
  const perDay = rateLimit("agent:all", 400, 24 * 60 * 60 * 1000);
  if (!perVisitor.ok || !perDay.ok) {
    const retryAfter = String(perVisitor.ok ? perDay.retryAfter : perVisitor.retryAfter);
    return json({ error: "rate_limited" }, 429, { "Retry-After": retryAfter });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const { messages, lang: rawLang } = (payload ?? {}) as Record<string, unknown>;
  const turns = parseTurns(messages);
  if (!turns) return json({ error: "invalid_messages" }, 400);
  const lang: Locale = typeof rawLang === "string" && hasLocale(rawLang) ? rawLang : "fr";

  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    // Room for the model's own reasoning. The reply itself is kept short by the prompt.
    max_tokens: 4096,
    output_config: { effort: "low" },
    system: [{ type: "text", text: buildSystemPrompt(lang, agentFacts), cache_control: { type: "ephemeral" } }],
    messages: turns,
    // If the default model declines a request, the API retries it on a fallback model.
    ...(MODEL === DEFAULT_MODEL
      ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
      : {}),
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
            sent = true;
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !sent) {
          controller.enqueue(encoder.encode(agentMessages.refusal[lang]));
        }
      } catch (error) {
        if (error instanceof Anthropic.AuthenticationError) {
          console.error("[agent] the API key was rejected");
        } else if (error instanceof Anthropic.RateLimitError) {
          console.error("[agent] rate limited by the API");
        } else if (error instanceof Anthropic.APIError) {
          console.error(`[agent] API error ${error.status}: ${error.message}`);
        } else {
          console.error("[agent] stream failed", error);
        }
        controller.enqueue(encoder.encode((sent ? "\n\n" : "") + agentMessages.failure[lang]));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
