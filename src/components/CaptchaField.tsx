"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Shield } from "lucide-react";

type ChallengeResponse =
  | { provider: "turnstile"; siteKey: string }
  | { provider: "recaptcha"; siteKey: string }
  | { provider: "dev-challenge"; question: string; challengeToken: string };

export interface CaptchaValues {
  token: string;
  challengeToken: string;
  honeypot: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (id: string) => void;
    };
    grecaptcha?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; callback: (token: string) => void }
      ) => number;
    };
  }
}

export function CaptchaField({
  onChange,
  resetSignal = 0,
}: {
  onChange: (values: CaptchaValues) => void;
  resetSignal?: number;
}) {
  const [config, setConfig] = useState<ChallengeResponse | null>(null);
  const [answer, setAnswer] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [loading, setLoading] = useState(true);
  const widgetRef = useRef<HTMLDivElement | null>(null);

  const loadChallenge = useCallback(async () => {
    setLoading(true);
    setAnswer("");
    try {
      const res = await fetch("/api/captcha/challenge", { cache: "no-store" });
      const data = (await res.json()) as ChallengeResponse;
      setConfig(data);
      if (data.provider === "dev-challenge") {
        onChange({
          token: "",
          challengeToken: data.challengeToken,
          honeypot: "",
        });
      } else {
        onChange({ token: "", challengeToken: "", honeypot: "" });
      }
    } catch {
      setConfig(null);
    } finally {
      setLoading(false);
    }
  }, [onChange]);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge, resetSignal]);

  useEffect(() => {
    if (!config || config.provider === "dev-challenge") return;

    if (config.provider === "turnstile") {
      const scriptId = "cf-turnstile-script";
      const renderWidget = () => {
        if (widgetRef.current && window.turnstile) {
          widgetRef.current.innerHTML = "";
          window.turnstile.render(widgetRef.current, {
            sitekey: config.siteKey,
            callback: (token) =>
              onChange({ token, challengeToken: "", honeypot }),
            "expired-callback": () =>
              onChange({ token: "", challengeToken: "", honeypot }),
          });
        }
      };

      if (!document.getElementById(scriptId)) {
        const script = document.createElement("script");
        script.id = scriptId;
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        renderWidget();
      }
    } else if (config.provider === "recaptcha") {
      const scriptId = "google-recaptcha-script";
      const renderWidget = () => {
        if (widgetRef.current && window.grecaptcha) {
          widgetRef.current.innerHTML = "";
          window.grecaptcha.render(widgetRef.current, {
            sitekey: config.siteKey,
            callback: (token) =>
              onChange({ token, challengeToken: "", honeypot }),
          });
        }
      };

      if (!document.getElementById(scriptId)) {
        const script = document.createElement("script");
        script.id = scriptId;
        script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
        script.async = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
      } else {
        renderWidget();
      }
    }
  }, [config, honeypot, onChange]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
      {/* Honeypot input hidden from visual users to trap automated bots */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="website-hp">Leave this field blank</label>
        <input
          id="website-hp"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => {
            const val = e.target.value;
            setHoneypot(val);
            onChange({
              token: answer,
              challengeToken:
                config?.provider === "dev-challenge"
                  ? config.challengeToken
                  : "",
              honeypot: val,
            });
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <Shield className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Anti-Spam Human Verification</span>
        </div>
        {config?.provider === "dev-challenge" && (
          <button
            type="button"
            onClick={() => void loadChallenge()}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            New challenge
          </button>
        )}
      </div>

      {loading && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Loading verification challenge...
        </p>
      )}

      {!loading && config?.provider === "dev-challenge" && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label
            htmlFor="captcha-answer"
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            {config.question}
          </label>
          <input
            id="captcha-answer"
            type="text"
            inputMode="numeric"
            required
            placeholder="Enter answer"
            value={answer}
            onChange={(e) => {
              const val = e.target.value;
              setAnswer(val);
              onChange({
                token: val,
                challengeToken: config.challengeToken,
                honeypot,
              });
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900 sm:w-40"
          />
        </div>
      )}

      {!loading &&
        (config?.provider === "turnstile" ||
          config?.provider === "recaptcha") && (
          <div ref={widgetRef} className="mt-3" />
        )}
    </div>
  );
}
