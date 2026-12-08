import crypto from "node:crypto";

export type CaptchaProvider = "turnstile" | "recaptcha" | "dev-challenge";

export interface DevChallengePayload {
  provider: "dev-challenge";
  question: string;
  challengeToken: string;
}

export type CaptchaConfigResponse =
  | { provider: "turnstile"; siteKey: string }
  | { provider: "recaptcha"; siteKey: string }
  | DevChallengePayload;

const CHALLENGE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MIN_HUMAN_DELAY_MS = 1000; // 1 second minimum between challenge issue and submit

function getCaptchaSecret(): string {
  return (
    process.env.CAPTCHA_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "campus-lost-found-dev-captcha-secret"
  );
}

export function getActiveCaptchaProvider(): CaptchaProvider {
  if (
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.TURNSTILE_SECRET_KEY
  ) {
    return "turnstile";
  }
  if (
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY &&
    process.env.RECAPTCHA_SECRET_KEY
  ) {
    return "recaptcha";
  }
  return "dev-challenge";
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getCaptchaSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createDevChallenge(): DevChallengePayload {
  const a = crypto.randomInt(2, 15);
  const b = crypto.randomInt(2, 15);
  const answer = String(a + b);
  const issuedAt = Date.now();
  const nonce = crypto.randomBytes(8).toString("hex");

  const payload = {
    aHash: crypto
      .createHmac("sha256", getCaptchaSecret())
      .update(`${nonce}:${answer}`)
      .digest("hex"),
    nonce,
    issuedAt,
  };

  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signPayload(encoded);

  return {
    provider: "dev-challenge",
    question: `What is ${a} + ${b}?`,
    challengeToken: `${encoded}.${signature}`,
  };
}

export function getClientCaptchaConfig(): CaptchaConfigResponse {
  const provider = getActiveCaptchaProvider();
  if (provider === "turnstile") {
    return {
      provider: "turnstile",
      siteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
    };
  }
  if (provider === "recaptcha") {
    return {
      provider: "recaptcha",
      siteKey: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!,
    };
  }
  return createDevChallenge();
}

export interface CaptchaVerificationInput {
  token: string;
  challengeToken?: string;
  honeypot?: string;
  remoteIp?: string;
  skipDelayCheck?: boolean;
}

export async function verifyCaptchaToken(
  input: CaptchaVerificationInput
): Promise<{ ok: boolean; error?: string }> {
  // Honeypot field must always remain empty
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, error: "Bot check failed." };
  }

  const provider = getActiveCaptchaProvider();

  if (provider === "turnstile") {
    if (!input.token) {
      return { ok: false, error: "Please complete the Turnstile verification." };
    }
    const form = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY!,
      response: input.token,
    });
    if (input.remoteIp) {
      form.set("remoteip", input.remoteIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, error: "Turnstile verification failed." };
    }
    return { ok: true };
  }

  if (provider === "recaptcha") {
    if (!input.token) {
      return { ok: false, error: "Please complete the reCAPTCHA verification." };
    }
    const form = new URLSearchParams({
      secret: process.env.RECAPTCHA_SECRET_KEY!,
      response: input.token,
    });
    if (input.remoteIp) {
      form.set("remoteip", input.remoteIp);
    }

    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const data = (await res.json()) as { success?: boolean; score?: number };
    if (!data.success || (typeof data.score === "number" && data.score < 0.5)) {
      return { ok: false, error: "reCAPTCHA verification failed." };
    }
    return { ok: true };
  }

  // Built-in HMAC-signed dev-challenge fallback
  if (!input.challengeToken || !input.token) {
    return {
      ok: false,
      error: "Please answer the human verification question.",
    };
  }

  const parts = input.challengeToken.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "Invalid verification challenge." };
  }

  const [encoded, signature] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, error: "Verification signature mismatch." };
  }

  let parsed: { aHash: string; nonce: string; issuedAt: number };
  try {
    parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return { ok: false, error: "Malformed verification challenge." };
  }

  const ageMs = Date.now() - parsed.issuedAt;
  if (ageMs > CHALLENGE_TTL_MS || ageMs < 0) {
    return {
      ok: false,
      error: "Verification challenge expired. Please refresh and try again.",
    };
  }

  if (!input.skipDelayCheck && ageMs < MIN_HUMAN_DELAY_MS) {
    return {
      ok: false,
      error: "Submission was too fast. Please wait a moment and try again.",
    };
  }

  const expectedAnswerHash = crypto
    .createHmac("sha256", getCaptchaSecret())
    .update(`${parsed.nonce}:${input.token.trim()}`)
    .digest("hex");

  const ansBuf = Buffer.from(expectedAnswerHash);
  const targetBuf = Buffer.from(parsed.aHash);

  if (ansBuf.length !== targetBuf.length || !crypto.timingSafeEqual(ansBuf, targetBuf)) {
    return { ok: false, error: "Incorrect verification answer." };
  }

  return { ok: true };
}
