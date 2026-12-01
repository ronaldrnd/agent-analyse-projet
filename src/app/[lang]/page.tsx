import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectIntake } from "@/components/forms/ProjectIntake";
import { intake } from "@/content/site";
import { isAgentSwitchedOn } from "@/lib/agent-config";
import { hasLocale, otherLocale } from "@/lib/i18n";

export default async function Page({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  // When the agent is not switched on, it is hidden and only the form remains.
  // Whether the server has a key is checked on each request.
  const agentEnabled = isAgentSwitchedOn();

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-20">
      <p className="text-right text-sm">
        <Link
          href={`/${otherLocale(lang)}`}
          className="text-muted underline underline-offset-4 hover:text-ink"
        >
          {lang === "fr" ? "English" : "Français"}
        </Link>
      </p>
      <section id="votre-projet" className="mt-8">
        <p className="font-mono text-xs uppercase tracking-wider text-muted">{intake.eyebrow[lang]}</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight sm:text-5xl">
          {agentEnabled ? intake.title[lang] : intake.titleNoAgent[lang]}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
          {agentEnabled ? intake.intro[lang] : intake.introNoAgent[lang]}
        </p>
        <div className="mt-12">
          <ProjectIntake lang={lang} agentEnabled={agentEnabled} />
        </div>
      </section>
    </main>
  );
}
