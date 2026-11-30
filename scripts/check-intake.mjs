// Smoke test of the project form and its agent, in a real browser.
// Run it against a server that uses scripts/mock-claude.mjs so no token is spent:
//
//   BASE_URL=http://localhost:3211 node scripts/check-intake.mjs
import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://localhost:3211";
const failures = [];
const check = (label, ok) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
  if (!ok) failures.push(label);
};

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${base}/fr#votre-projet`);

const analyze = page.getByRole("button", { name: "Obtenir un aperçu" });
check("the agent button is shown", await analyze.isVisible());

await analyze.click();
check(
  "a description that is too short is refused",
  await page.getByText("40 caractères au minimum").isVisible(),
);

await page.getByRole("button", { name: "Remplir avec un exemple" }).click();
await analyze.click();
const panel = page.locator("#votre-projet [aria-live=polite]").filter({ hasText: "Aperçu de l'agent" });
await panel.getByText("formulaire de la page.").waitFor({ timeout: 20000 });
check("the reply is streamed into the page", (await panel.innerText()).includes("RÉPONSE SIMULÉE"));

const reply = page.getByPlaceholder("Répondre à l'agent");
await reply.fill("Nous utilisons un logiciel de gestion locative en ligne.");
await page.getByRole("button", { name: "Envoyer", exact: true }).click();
await panel.getByText("formulaire de la page.").nth(1).waitFor({ timeout: 20000 });
check("a follow-up message gets a second reply", (await panel.getByText("Vous", { exact: true }).count()) === 1);

await page.getByRole("button", { name: "Envoyer ma demande" }).click();
check(
  "the request form refuses empty contact details",
  await page.getByText("Vérifiez votre nom, votre email").first().isVisible(),
);

await browser.close();
if (failures.length) {
  console.error(`${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("all checks passed");
