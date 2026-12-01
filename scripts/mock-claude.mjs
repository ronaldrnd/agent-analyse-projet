// A stand-in for the Claude API, for testing the agent's plumbing without a key.
// It answers every request with a fixed, clearly labelled reply, streamed like the real API.
//
//   node scripts/mock-claude.mjs            (listens on http://127.0.0.1:3999)
//   AGENT_ENABLED=1 ANTHROPIC_API_KEY=test ANTHROPIC_BASE_URL=http://127.0.0.1:3999 pnpm start -p 3211
//
// It proves that streaming, limits and the interface work. It says nothing
// about the quality of the real model's answers.
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PORT) || 3999;
const REPLY =
  "[RÉPONSE SIMULÉE] Si je comprends bien, vous voulez arrêter de ressaisir des factures reçues par email. " +
  "La première étape serait de lire ces emails et d'extraire les données, avec une validation humaine avant l'envoi dans votre logiciel. " +
  "Il resterait à préciser quel logiciel vous utilisez. Envoyez votre demande avec le formulaire de la page.";

const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

createServer(async (req, res) => {
  if (req.method !== "POST" || !req.url?.startsWith("/v1/messages")) {
    res.writeHead(404).end();
    return;
  }

  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = JSON.parse(raw);
  console.log(
    JSON.stringify({
      url: req.url,
      model: body.model,
      stream: body.stream,
      max_tokens: body.max_tokens,
      effort: body.output_config?.effort,
      fallbacks: body.fallbacks,
      beta: req.headers["anthropic-beta"],
      systemChars: body.system?.[0]?.text?.length,
      turns: body.messages?.map((message) => message.role).join(","),
    }),
  );

  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  send(res, "message_start", {
    type: "message_start",
    message: {
      id: "msg_mock",
      type: "message",
      role: "assistant",
      model: body.model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  });
  send(res, "content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  for (const word of REPLY.split(" ")) {
    send(res, "content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: `${word} ` } });
    await wait(25);
  }
  send(res, "content_block_stop", { type: "content_block_stop", index: 0 });
  send(res, "message_delta", {
    type: "message_delta",
    delta: { stop_reason: "end_turn", stop_sequence: null },
    usage: { output_tokens: 60 },
  });
  send(res, "message_stop", { type: "message_stop" });
  res.end();
}).listen(PORT, "127.0.0.1", () => console.log(`mock Claude API on http://127.0.0.1:${PORT}`));
