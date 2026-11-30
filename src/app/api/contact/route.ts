import nodemailer from "nodemailer";
import { clientIp, rateLimit, sameOrigin } from "@/lib/rate-limit";

export const runtime = "nodejs";

const LIMITS = { name: 120, email: 200, company: 160, message: 5000, transcript: 12000 };

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Header values must stay on one line. */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

const json = (body: unknown, status: number) => Response.json(body, { status });

export async function POST(request: Request) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_TO } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return json({ error: "not_configured" }, 503);
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);

  const limit = rateLimit(`contact:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return json({ error: "rate_limited" }, 429);

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  // Bots fill every field and submit instantly. People do neither.
  const startedAt = typeof payload.startedAt === "number" ? payload.startedAt : 0;
  if (text(payload.website, 200) || Date.now() - startedAt < 3000) return json({ ok: true }, 200);

  const kind = payload.kind === "project" ? "project" : "contact";
  const name = oneLine(text(payload.name, LIMITS.name));
  const email = oneLine(text(payload.email, LIMITS.email));
  const company = oneLine(text(payload.company, LIMITS.company));
  const message = text(payload.message, LIMITS.message);
  const transcript = text(payload.transcript, LIMITS.transcript);

  if (!name || message.length < 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ error: "invalid_fields" }, 400);
  }

  const lines = [
    kind === "project" ? "Nouvelle demande de projet depuis le portfolio" : "Nouveau message depuis le portfolio",
    "",
    `Nom : ${name}`,
    `Email : ${email}`,
    ...(company ? [`Société : ${company}`] : []),
    "",
    kind === "project" ? "Projet décrit :" : "Message :",
    message,
    ...(transcript ? ["", "Échange avec l'agent du site :", transcript] : []),
  ];

  const port = Number(SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  try {
    await transport.sendMail({
      from: { name: "Portfolio", address: SMTP_USER },
      to: CONTACT_TO || SMTP_USER,
      replyTo: { name, address: email },
      subject: `[Portfolio] ${kind === "project" ? "Projet" : "Message"} de ${name}`,
      text: lines.join("\n"),
    });
  } catch (error) {
    console.error("[contact] the message could not be sent", error instanceof Error ? error.message : error);
    return json({ error: "send_failed" }, 502);
  }

  return json({ ok: true }, 200);
}
