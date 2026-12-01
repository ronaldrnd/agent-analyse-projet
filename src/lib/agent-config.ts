/**
 * The agent is on only when it is switched on (AGENT_ENABLED=1) and a key is present.
 *
 * The switch matters. Some hosts add an ANTHROPIC_API_KEY of their own to every
 * site and bill its use to the account. A key alone must not turn the agent on.
 */
export function isAgentEnabled(): boolean {
  return process.env.AGENT_ENABLED === "1" && Boolean(process.env.ANTHROPIC_API_KEY);
}
