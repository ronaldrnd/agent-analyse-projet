import { afterEach, describe, expect, it, vi } from "vitest";
import { isAgentEnabled } from "./agent-config";

describe("isAgentEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is on when the switch is set and a key is present", () => {
    vi.stubEnv("AGENT_ENABLED", "1");
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    expect(isAgentEnabled()).toBe(true);
  });

  it("stays off when a key is present but the switch is not set", () => {
    vi.stubEnv("AGENT_ENABLED", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "added-by-the-host");
    expect(isAgentEnabled()).toBe(false);
  });

  it("stays off when the switch is set but there is no key", () => {
    vi.stubEnv("AGENT_ENABLED", "1");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(isAgentEnabled()).toBe(false);
  });
});
