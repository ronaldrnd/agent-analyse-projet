/**
 * Two questions, asked at two different moments.
 *
 * isAgentSwitchedOn: do the pages show the agent? Read when the site is built.
 * isAgentEnabled: can the agent answer? Read on each request.
 *
 * The switch matters. Some hosts add an API key of their own to every site and
 * bill its use to the account. A key alone must not turn the agent on.
 *
 * The pages look at the switch only. A host may keep a secret key away from
 * the build and hand it to the server alone, so the build cannot tell whether
 * a key will be there.
 */
export function isAgentSwitchedOn(): boolean {
  return process.env.AGENT_ENABLED === "1";
}

export function isAgentEnabled(): boolean {
  return isAgentSwitchedOn() && Boolean(process.env.OPENAI_API_KEY);
}
