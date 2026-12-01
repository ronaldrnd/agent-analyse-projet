// A stand-in for the OpenAI API, for testing the agent's plumbing without a key.
// It answers every request with a fixed, clearly labelled reply, streamed like the real API.
//
//   node scripts/mock-openai.mjs            (listens on http://127.0.0.1:3999)
//   AGENT_ENABLED=1 OPENAI_API_KEY=test AGENT_BASE_URL=http://127.0.0.1:3999/v1 pnpm start -p 3211
//
// It proves that streaming, limits and the interface work. It says nothing
// about the quality of the real model's answers.
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PORT) || 3999;
const REPLY =
  "[RÉPONSE SIMULÉE] Si je comprends bien, vous voulez arrêter de ressaisir des factures reçues par email. " +
  "La première étape serait de lire ces emails et d'extraire les données, avec une validation humaine avant l'envoi dans votre logiciel. " +
  "Il resterait à préciser quel logiciel vous utilisez. Envoyez votre demande avec le formulaire de la page.";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url?.startsWith("/v1/responses")) {
    res.writeHead(404).end();
    return;
  }

  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw);
  const input = Array.isArray(body.input) ? body.input : [];
  console.log(
    JSON.stringify({
      url: req.url,
      model: body.model,
      stream: body.stream,
      store: body.store,
      max_output_tokens: body.max_output_tokens,
      effort: body.reasoning?.effort,
      instructionChars: input.find((item) => item.role === "developer")?.content?.length,
      turns: input
        .filter((item) => item.role !== "developer")
        .map((item) => item.role)
        .join(","),
    }),
  );

  let sequence = 0;
  const send = (type, data) =>
    res.write(`event: ${type}\ndata: ${JSON.stringify({ type, sequence_number: sequence++, ...data })}\n\n`);

  const response = {
    id: "resp_mock",
    object: "response",
    created_at: Math.floor(Date.now() / 1000),
    model: body.model,
    status: "in_progress",
    output: [],
    usage: null,
  };
  const item = { id: "msg_mock", type: "message", role: "assistant", status: "in_progress", content: [] };
  const part = { type: "output_text", text: REPLY, annotations: [] };
  const at = { item_id: item.id, output_index: 0, content_index: 0 };

  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  send("response.created", { response });
  send("response.in_progress", { response });
  send("response.output_item.added", { output_index: 0, item });
  send("response.content_part.added", { ...at, part: { ...part, text: "" } });
  for (const word of REPLY.split(" ")) {
    send("response.output_text.delta", { ...at, delta: `${word} ` });
    await wait(25);
  }
  send("response.output_text.done", { ...at, text: REPLY });
  send("response.content_part.done", { ...at, part });
  const done = { ...item, status: "completed", content: [part] };
  send("response.output_item.done", { output_index: 0, item: done });
  send("response.completed", {
    response: {
      ...response,
      status: "completed",
      output: [done],
      usage: { input_tokens: 1, output_tokens: 60, total_tokens: 61 },
    },
  });
  res.end();
}).listen(PORT, "127.0.0.1", () => console.log(`mock OpenAI API on http://127.0.0.1:${PORT}`));
