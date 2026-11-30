"use client";

import { useState } from "react";
import { form, intake, profile } from "@/content/site";
import type { Locale } from "@/lib/i18n";
import { Honeypot, inputClass, isEmail, labelClass, primaryButton, sendLead, useStartedAt } from "./shared";

type Turn = { role: "user" | "assistant"; content: string };
type SendStatus = "idle" | "sending" | "sent" | "invalid" | "error";

const MAX_VISITOR_MESSAGES = 5;
const MIN_DESCRIPTION = 40;

/**
 * The visitor describes a project, the agent answers with a short preview,
 * then the request is sent to Ronald with the whole exchange attached.
 * Without an API key on the server, only the form is shown.
 */
export function ProjectIntake({ lang, agentEnabled }: { lang: Locale; agentEnabled: boolean }) {
  const [description, setDescription] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [sendStatus, setSendStatus] = useState<SendStatus>("idle");
  const startedAt = useStartedAt();

  const visitorMessages = turns.filter((turn) => turn.role === "user").length;
  const canReply = turns.length > 0 && !streaming && visitorMessages < MAX_VISITOR_MESSAGES;

  async function ask(history: Turn[]) {
    setNotice(null);
    setStreaming(true);
    setTurns([...history, { role: "assistant", content: "" }]);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history, lang }),
      });

      if (!response.ok || !response.body) {
        setTurns(history.slice(0, -1));
        setNotice(response.status === 429 ? intake.rateLimited[lang] : intake.unavailable[lang]);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setTurns([...history, { role: "assistant", content: answer }]);
      }
      if (!answer.trim()) {
        setTurns(history.slice(0, -1));
        setNotice(intake.unavailable[lang]);
      }
    } catch {
      setTurns(history.slice(0, -1));
      setNotice(intake.unavailable[lang]);
    } finally {
      setStreaming(false);
    }
  }

  function analyze() {
    const text = description.trim();
    if (text.length < MIN_DESCRIPTION) {
      setNotice(intake.tooShort[lang]);
      return;
    }
    void ask([{ role: "user", content: text.slice(0, 2000) }]);
  }

  function sendReply(event: React.FormEvent) {
    event.preventDefault();
    const text = reply.trim();
    if (!text || !canReply) return;
    setReply("");
    void ask([...turns, { role: "user", content: text.slice(0, 2000) }]);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !isEmail(email) || description.trim().length < 10) {
      setSendStatus("invalid");
      return;
    }
    setSendStatus("sending");
    const transcript = turns
      .filter((turn) => turn.content.trim())
      .map((turn) => `${turn.role === "user" ? "Visiteur" : "Agent"} : ${turn.content.trim()}`)
      .join("\n\n");
    const result = await sendLead({
      kind: "project",
      name,
      email,
      company,
      message: description,
      transcript,
      website,
      startedAt: startedAt.current,
    });
    setSendStatus(result === "ok" ? "sent" : result);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="project-description" className={labelClass}>
            {intake.describeLabel[lang]}
          </label>
          <button
            type="button"
            onClick={() => setDescription(intake.example[lang])}
            className="shrink-0 text-xs text-muted underline underline-offset-4 hover:text-ink"
          >
            {intake.useExample[lang]}
          </button>
        </div>
        <textarea
          id="project-description"
          className={`${inputClass} resize-y`}
          rows={6}
          maxLength={2000}
          placeholder={intake.placeholder[lang]}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />

        {agentEnabled && (
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" onClick={analyze} disabled={streaming} className={primaryButton}>
              {streaming && turns.length <= 2 ? intake.analyzing[lang] : intake.analyze[lang]}
            </button>
            <p className="text-xs text-muted">{intake.aiNote[lang]}</p>
          </div>
        )}

        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-human">
          {notice}
        </p>

        {turns.length > 0 && (
          <div aria-live="polite" className="mt-4 grid gap-4 rounded-lg border border-line bg-paper p-5">
            {turns.slice(1).map((turn, index) => (
              <div key={index}>
                <p
                  className={`font-mono text-xs uppercase tracking-wider ${
                    turn.role === "assistant" ? "text-auto" : "text-muted"
                  }`}
                >
                  {turn.role === "assistant" ? intake.agentLabel[lang] : intake.youLabel[lang]}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
                  {turn.content}
                  {streaming && index === turns.length - 2 && (
                    <span aria-hidden className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-auto" />
                  )}
                </p>
              </div>
            ))}

            {canReply && (
              <form onSubmit={sendReply} className="flex gap-2 border-t border-line pt-4">
                <label htmlFor="agent-reply" className="sr-only">
                  {intake.followLabel[lang]}
                </label>
                <input
                  id="agent-reply"
                  className={`${inputClass} mt-0`}
                  type="text"
                  maxLength={2000}
                  placeholder={intake.followLabel[lang]}
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full border border-ink px-4 text-sm font-medium hover:bg-ink hover:text-paper"
                >
                  {intake.followSend[lang]}
                </button>
              </form>
            )}
            {!streaming && visitorMessages >= MAX_VISITOR_MESSAGES && (
              <p className="border-t border-line pt-4 text-sm text-muted">{intake.limit[lang]}</p>
            )}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-line bg-paper p-6 lg:self-start">
        <h3 className="font-display text-2xl leading-tight">{intake.sendTitle[lang]}</h3>
        {sendStatus === "sent" ? (
          <p role="status" className="mt-4 text-lg">
            {form.success[lang]}
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="relative mt-4 grid gap-4">
            <Honeypot value={website} onChange={setWebsite} />
            {agentEnabled && <p className="text-sm text-muted">{intake.sendIntro[lang]}</p>}
            <label className={labelClass}>
              {form.name[lang]}
              <input
                className={inputClass}
                type="text"
                autoComplete="name"
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label className={labelClass}>
              {form.email[lang]}
              <input
                className={inputClass}
                type="email"
                autoComplete="email"
                maxLength={200}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className={labelClass}>
              {form.company[lang]}
              <input
                className={inputClass}
                type="text"
                autoComplete="organization"
                maxLength={160}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
            </label>
            <button type="submit" className={primaryButton} disabled={sendStatus === "sending"}>
              {sendStatus === "sending" ? form.sending[lang] : intake.submit[lang]}
            </button>
            <p role="status" aria-live="polite" className="min-h-5 text-sm text-human">
              {sendStatus === "invalid" && form.invalid[lang]}
              {sendStatus === "error" && (
                <>
                  {form.error[lang]}{" "}
                  <a className="underline underline-offset-4" href={`mailto:${profile.email}`}>
                    {profile.email}
                  </a>
                  .
                </>
              )}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
