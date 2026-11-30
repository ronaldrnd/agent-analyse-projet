import type { AgentFacts } from "@/lib/agent-prompt";

/**
 * What the agent knows, and nothing else. On my portfolio this list is built
 * from the pages of the site, so the agent cannot say more than the site does.
 * Here it is written by hand: replace it with your own offers and work.
 */
export const agentFacts: AgentFacts = {
  offers: [
    {
      title: "Automatiser une tâche qui revient",
      text: "Pièces à saisir, emails à trier, relances, rapports. Je regarde la tâche avec vous et je construis l'automatisation, avec une validation humaine là où une erreur coûte cher.",
    },
    {
      title: "Un agent IA relié à vos outils",
      text: "Un agent qui lit vos documents, cherche sur le web ou alimente votre CRM, branché sur vos logiciels par leurs API.",
    },
    {
      title: "Un assistant qui connaît vos documents",
      text: "Un assistant de rédaction ou de recherche qui s'appuie sur vos contenus, cloisonnés par client ou par équipe.",
    },
    {
      title: "Une application web complète",
      text: "Tableau de bord, outil interne ou SaaS : interface, API, base de données, paiement et mise en ligne.",
    },
  ],
  work: [
    {
      title: "Agent d'analyse de projet",
      tagline:
        "L'agent de ce site : il lit la description d'un projet et répond en quelques phrases par ce qui peut être automatisé et par où commencer.",
    },
    {
      title: "Extracteur de contacts",
      tagline:
        "Une petite librairie TypeScript qui relève emails, téléphones français et numéros SIREN et SIRET, clé de contrôle vérifiée.",
    },
  ],
};
