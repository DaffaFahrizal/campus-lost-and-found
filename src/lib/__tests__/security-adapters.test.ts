import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createDevChallenge,
  verifyCaptchaToken,
} from "@/lib/security/captcha";
import { computeContentFingerprint } from "@/lib/security/duplicate-check";
import { InMemoryRateLimiter } from "@/lib/security/rate-limit";

describe("security adapters", () => {
  it("enforces sliding-window rate limits", () => {
    const limiter = new InMemoryRateLimiter();
    const r1 = limiter.check("ip:1", 2, 60_000);
    const r2 = limiter.check("ip:1", 2, 60_000);
    const r3 = limiter.check("ip:1", 2, 60_000);

    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.equal(r3.remaining, 0);
  });

  it("verifies signed dev CAPTCHA challenges and blocks tampering or honeypots", async () => {
    const challenge = createDevChallenge();
    const match = challenge.question.match(/(\d+)\s*\+\s*(\d+)/);
    assert.notEqual(match, null);
    const sum = String(Number(match![1]) + Number(match![2]));

    const ok = await verifyCaptchaToken({
      token: sum,
      challengeToken: challenge.challengeToken,
      honeypot: "",
      skipDelayCheck: true,
    });
    assert.equal(ok.ok, true);

    const wrong = await verifyCaptchaToken({
      token: "999",
      challengeToken: challenge.challengeToken,
      honeypot: "",
      skipDelayCheck: true,
    });
    assert.equal(wrong.ok, false);

    const bot = await verifyCaptchaToken({
      token: sum,
      challengeToken: challenge.challengeToken,
      honeypot: "https://spam.example",
      skipDelayCheck: true,
    });
    assert.equal(bot.ok, false);
  });

  it("normalizes duplicate detection fingerprints consistently", () => {
    const fp1 = computeContentFingerprint({
      itemName: "  Blue   Hydro Flask ",
      category: "OTHER",
      location: "Main Library",
      date: "2026-12-08",
    });
    const fp2 = computeContentFingerprint({
      itemName: "blue hydro flask",
      category: "other",
      location: " main  library ",
      date: "2026-12-08",
    });
    assert.equal(fp1, fp2);
  });
});
