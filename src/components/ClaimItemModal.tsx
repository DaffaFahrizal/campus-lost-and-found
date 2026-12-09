"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, Lock, ShieldCheck, X } from "lucide-react";
import { CaptchaField, type CaptchaValues } from "./CaptchaField";

export function ClaimItemModal({
  foundItemId,
  itemName,
  disabled,
}: {
  foundItemId: string;
  itemName: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [claimantName, setClaimantName] = useState("");
  const [claimantEmail, setClaimantEmail] = useState("");
  const [claimantPhone, setClaimantPhone] = useState("");
  const [ownershipProof, setOwnershipProof] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [captcha, setCaptcha] = useState<CaptchaValues>({
    token: "",
    challengeToken: "",
    honeypot: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackingId, setTrackingId] = useState<string | null>(null);

  const handleCaptchaChange = useCallback((vals: CaptchaValues) => {
    setCaptcha(vals);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("foundItemId", foundItemId);
      formData.set("claimantName", claimantName);
      formData.set("claimantEmail", claimantEmail);
      formData.set("claimantPhone", claimantPhone);
      formData.set("ownershipProof", ownershipProof);
      formData.set("captchaToken", captcha.token);
      formData.set("challengeToken", captcha.challengeToken);
      formData.set("website", captcha.honeypot);
      if (evidenceFile) {
        formData.set("evidence", evidenceFile);
      }

      const res = await fetch("/api/claims", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit claim.");
        return;
      }
      setTrackingId(data.trackingId);
    } catch {
      setError("Network error while submitting claim.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen(true);
          setError(null);
        }}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
      >
        <ShieldCheck className="h-4 w-4" />
        {disabled ? "Item Not Available for Claim" : "Claim This Item"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-black/70">
          <div className="my-8 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Submit Ownership Claim
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Item: {itemName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {trackingId ? (
              <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100">
                <div className="flex items-center gap-2 text-base font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Claim Submitted for Verification</span>
                </div>
                <p className="text-sm text-emerald-900 dark:text-emerald-200">
                  Your claim evidence is encrypted in private administrator
                  storage and is never visible publicly. Save your Claim Tracking
                  ID below:
                </p>
                <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-white px-4 py-3 dark:border-emerald-800 dark:bg-slate-950">
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    {trackingId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(trackingId)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={`/track?id=${encodeURIComponent(trackingId)}`}
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Track Claim Status
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-200"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900 dark:border-indigo-800/80 dark:bg-indigo-950/50 dark:text-indigo-200">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    All claim details and uploaded evidence are stored in the{" "}
                    <strong>private-evidence</strong> bucket and private
                    database tables. Only authorized administrators can review
                    them.
                  </span>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={claimantName}
                      onChange={(e) => setClaimantName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-900"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={claimantEmail}
                      onChange={(e) => setClaimantEmail(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Phone Number (optional)
                  </label>
                  <input
                    type="tel"
                    value={claimantPhone}
                    onChange={(e) => setClaimantPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Proof of Ownership *
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={15}
                    value={ownershipProof}
                    onChange={(e) => setOwnershipProof(e.target.value)}
                    placeholder="Describe unique identifying marks, lock-screen details, serial numbers, receipts, or contents inside..."
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Private Evidence File (optional: JPEG, PNG, WebP, PDF up to
                    10 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) =>
                      setEvidenceFile(e.target.files?.[0] ?? null)
                    }
                    className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 dark:text-slate-300 dark:file:bg-indigo-950 dark:file:text-indigo-300 dark:hover:file:bg-indigo-900"
                  />
                </div>

                <CaptchaField onChange={handleCaptchaChange} />

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit Claim"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
