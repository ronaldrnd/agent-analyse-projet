import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clientIp, rateLimit, sameOrigin } from "./rate-limit";

const request = (headers: Record<string, string>) => new Request("http://site.test/api", { headers });

describe("rateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets requests through up to the limit, then refuses", () => {
    expect(rateLimit("limit", 2, 60_000).ok).toBe(true);
    expect(rateLimit("limit", 2, 60_000).ok).toBe(true);
    expect(rateLimit("limit", 2, 60_000).ok).toBe(false);
  });

  it("says how many seconds are left before the next try", () => {
    rateLimit("wait", 1, 60_000);
    vi.advanceTimersByTime(15_000);
    expect(rateLimit("wait", 1, 60_000)).toEqual({ ok: false, retryAfter: 45 });
  });

  it("starts a new window once the previous one has ended", () => {
    rateLimit("window", 1, 60_000);
    expect(rateLimit("window", 1, 60_000).ok).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(rateLimit("window", 1, 60_000).ok).toBe(true);
  });

  it("counts each key on its own", () => {
    rateLimit("first", 1, 60_000);
    expect(rateLimit("second", 1, 60_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  it("reads the first address of the forwarding chain", () => {
    expect(clientIp(request({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to a fixed key when the address is unknown", () => {
    expect(clientIp(request({}))).toBe("local");
  });
});

describe("sameOrigin", () => {
  it("accepts a request sent from the site's own pages", () => {
    expect(sameOrigin(request({ origin: "http://site.test", host: "site.test" }))).toBe(true);
  });

  it("refuses a request sent from another site", () => {
    expect(sameOrigin(request({ origin: "https://other.test", host: "site.test" }))).toBe(false);
  });

  it("accepts a request with no origin, such as a test or a command line call", () => {
    expect(sameOrigin(request({ host: "site.test" }))).toBe(true);
  });

  it("refuses an origin that is not an address", () => {
    expect(sameOrigin(request({ origin: "null", host: "site.test" }))).toBe(false);
  });
});
