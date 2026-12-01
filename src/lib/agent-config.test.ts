import { afterEach, describe, expect, it, vi } from "vitest";
import { isAgentEnabled, isAgentSwitchedOn } from "./agent-config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isAgentSwitchedOn", () => {
  it("is on when the switch is set, with or without a key", () => {
    vi.stubEnv("AGENT_ENABLED", "1");
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(isAgentSwitchedOn()).toBe(true);
  });

  it("is off when the switch is not set, even with a key", () => {
    vi.stubEnv("AGENT_ENABLED", "");
    vi.stubEnv("OPENAI_API_KEY", "added-by-the-host");
    expect(isAgentSwitchedOn()).toBe(false);
  });

  it("only accepts the value 1", () => {
    vi.stubEnv("AGENT_ENABLED", "true");
    expect(isAgentSwitchedOn()).toBe(false);
  });
});

describe("isAgentEnabled", () => {
  it("is on when the switch is set and a key is present", () => {
    vi.stubEnv("AGENT_ENABLED", "1");
    vi.stubEnv("OPENAI_API_KEY", "test");
    expect(isAgentEnabled()).toBe(true);
  });

  it("stays off when a key is present but the switch is not set", () => {
    vi.stubEnv("AGENT_ENABLED", "");
    vi.stubEnv("OPENAI_API_KEY", "added-by-the-host");
    expect(isAgentEnabled()).toBe(false);
  });

  it("stays off when the switch is set but there is no key", () => {
    vi.stubEnv("AGENT_ENABLED", "1");
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(isAgentEnabled()).toBe(false);
  });
});
