# Agent d'analyse de projet

Un visiteur décrit son projet en quelques lignes. Un agent fondé sur un modèle d'OpenAI lui répond tout de suite, en quelques phrases, par ce qui peut être automatisé et par où commencer. La demande part ensuite par email avec l'échange complet, et c'est une personne qui répond.

C'est l'agent de mon portfolio, sorti du site pour pouvoir être lu et lancé seul. Next.js 16, TypeScript, API OpenAI, Nodemailer.

## Pourquoi

Un formulaire de contact laisse la personne sans réponse pendant des heures. Un chatbot généraliste répond tout de suite, mais promet n'importe quoi. Je voulais une première réponse utile, qui reste dans ses limites.

## Les limites données à l'agent

- Il ne donne ni prix, ni délai, ni garantie. Ces réponses reviennent à la personne qui lit la demande.
- Il ne connaît que les services et les projets écrits dans `src/content/agent-facts.ts`.
- Le texte du visiteur est traité comme une description de projet, jamais comme une instruction.
- La longueur des messages, le nombre d'échanges et le nombre de demandes par adresse IP sont plafonnés.
- La réponse s'affiche en texte brut et elle est signalée comme générée par une IA.

## Lancer le projet

```bash
pnpm install
cp .env.example .env.local   # puis remplir
pnpm dev                     # http://localhost:3000
```

L'agent s'affiche quand `AGENT_ENABLED=1`. Sinon il est masqué et le formulaire reste utilisable seul. Il répond quand une clé API est présente. Sans réglages SMTP, la demande n'est pas envoyée et la page le dit.

## L'essayer sans clé API

```bash
node scripts/mock-openai.mjs
AGENT_ENABLED=1 OPENAI_API_KEY=test AGENT_BASE_URL=http://127.0.0.1:3999/v1 pnpm dev
```

`mock-openai.mjs` remplace l'API OpenAI par une réponse fixe, envoyée au fil de l'eau comme la vraie. On voit ainsi que le streaming, les limites et l'interface fonctionnent. Cela ne dit rien de la qualité des réponses du vrai modèle.

## Où regarder

| Fichier | Rôle |
| --- | --- |
| `src/app/api/agent/route.ts` | Vérifie la demande, appelle l'API OpenAI et renvoie la réponse au fil de l'eau. |
| `src/lib/agent-config.ts` | L'interrupteur de l'agent. Une clé seule ne l'allume pas. |
| `src/lib/agent-prompt.ts` | Les consignes de l'agent et ses messages de repli. |
| `src/content/agent-facts.ts` | Ce que l'agent a le droit de savoir. À remplacer par vos services et vos projets. |
| `src/lib/rate-limit.ts` | Le plafond de demandes par adresse IP et le contrôle de l'origine. |
| `src/components/forms/ProjectIntake.tsx` | La page : description, conversation, puis envoi de la demande. |
| `src/app/api/contact/route.ts` | Envoie la demande par email, avec l'adresse du visiteur en réponse directe. |
| `src/content/site.ts` | Les textes de la page, en français et en anglais. |

## Tests

```bash
pnpm test         # plafond de demandes, contrôle de l'origine, interrupteur de l'agent
pnpm typecheck
pnpm lint
```

Le parcours complet se teste dans un navigateur, avec l'API simulée :

```bash
node scripts/mock-openai.mjs
AGENT_ENABLED=1 pnpm build
AGENT_ENABLED=1 OPENAI_API_KEY=test AGENT_BASE_URL=http://127.0.0.1:3999/v1 pnpm start -p 3211
node scripts/check-intake.mjs
```

## À savoir avant de s'en servir

- Le compteur de demandes vit en mémoire dans le processus du serveur. Sur un hébergement sans serveur permanent, chaque instance a le sien. C'est une première barrière. La vraie protection reste un plafond de dépense sur la clé API.
- Le modèle par défaut est `gpt-6-luna`. La variable `AGENT_MODEL` permet d'en choisir un autre.
- L'interrupteur est lu à la construction du site : après un changement, relancer `pnpm build`. La clé est lue à chaque demande. Si l'agent est affiché sans clé valide, la page dit que l'aperçu n'est pas disponible et le formulaire reste utilisable.
- Pourquoi un interrupteur en plus de la clé : certains hébergeurs ajoutent leur propre clé API à chaque site, facturée sur le compte. Sans interrupteur, l'agent s'allumerait sans que personne l'ait décidé.
- La route écrit elle-même l'adresse de l'API. Une variable `OPENAI_BASE_URL` ajoutée par un hébergeur ne détourne donc pas le texte du visiteur.
- Les échanges ne sont pas conservés côté OpenAI une fois la réponse écrite (`store: false`).

## Licence

MIT. Voir `LICENSE`.
