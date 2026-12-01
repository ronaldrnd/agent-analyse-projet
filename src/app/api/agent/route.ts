import OpenAI from "openai";
import { agentFacts } from "@/content/agent-facts";
import { isAgentEnabled } from "@/lib/agent-config";
import { agentMessages, buildSystemPrompt } from "@/lib/agent-prompt";
import { hasLocale, type Locale } from "@/lib/i18n";
import { clientIp, rateLimit, sameOrigin } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = process.env.AGENT_MODEL || "gpt-6-luna";

// The address of the API is written here on purpose. A host that adds an
// OPENAI_BASE_URL of its own to the site must not reroute the visitor's text.
// AGENT_BASE_URL is for tests, see scripts/mock-openai.mjs.
const BASE_URL = process.env.AGENT_BASE_URL || "https://api.openai.com/v1";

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

  const client = new OpenAI({ baseURL: BASE_URL });
  const abort = new AbortController();
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      let refused = false;
      try {
        const stream = await client.responses.create(
          {
            model: MODEL,
            // The instructions go first, as a developer message, so the API can cache them.
            input: [{ role: "developer", content: buildSystemPrompt(lang, agentFacts) }, ...turns],
            reasoning: { effort: "low" },
            // Room for the model's own reasoning. The reply itself is kept short by the prompt.
            max_output_tokens: 4096,
            // The visitor's text is not kept on the API's side once the reply is written.
            store: false,
            stream: true,
          },
          { signal: abort.signal },
        );

        for await (const event of stream) {
          if (event.type === "response.output_text.delta") {
            controller.enqueue(encoder.encode(event.delta));
            sent = true;
          } else if (event.type === "response.refusal.done") {
            refused = true;
          } else if (event.type === "response.incomplete") {
            refused ||= event.response.incomplete_details?.reason === "content_filter";
          } else if (event.type === "response.failed") {
            throw new Error(event.response.error?.message ?? "the response failed");
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
        if (refused && !sent) controller.enqueue(encoder.encode(agentMessages.refusal[lang]));
      } catch (error) {
        if (abort.signal.aborted) return; // the visitor left, there is nobody to answer
        if (error instanceof OpenAI.AuthenticationError) {
          console.error("[agent] the API key was rejected");
        } else if (error instanceof OpenAI.RateLimitError) {
          console.error("[agent] rate limited by the API, or out of credit");
        } else if (error instanceof OpenAI.APIError) {
          console.error(`[agent] API error ${error.status}: ${error.message}`);
        } else {
          console.error("[agent] stream failed", error);
        }
        controller.enqueue(encoder.encode((sent ? "\n\n" : "") + agentMessages.failure[lang]));
      } finally {
        if (!abort.signal.aborted) controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
