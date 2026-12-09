"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Search, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { CATEGORY_LABELS, type TrackingResponse } from "@/types/database";

function TrackLookupContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id") || "";

  const [trackingId, setTrackingId] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResponse | null>(null);

  const performLookup = useCallback(async (idToLookup: string) => {
    const trimmed = idToLookup.trim().toUpperCase();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(
        `/api/track/${encodeURIComponent(trimmed)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to find that tracking ID.");
        return;
      }
      setResult(data as TrackingResponse);
    } catch {
      setError("Network error while looking up tracking ID.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialId) {
      void performLookup(initialId);
    }
  }, [initialId, performLookup]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void performLookup(trackingId);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
          Track Report or Claim
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Enter your Tracking ID (<code>LST-...</code>, <code>FND-...</code>, or{" "}
          <code>CLM-...</code>) to check live status progress. Private contact
          info and claim evidence are never displayed here.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            required
            value={trackingId}
            onChange={(e) => setTrackingId(e.target.value)}
            placeholder="e.g., LST-7K9P2M... or FND-... or CLM-..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? "Checking..." : "Check Status"}
        </button>
      </form>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                {result.tracking_id}
              </span>
              <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                {result.item_name}
              </h2>
            </div>
            <StatusBadge status={result.status} isHidden={result.is_hidden} />
          </div>

          {result.is_hidden && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                This listing has been temporarily hidden by an administrator for
                safety or content review.
              </span>
            </div>
          )}

          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 dark:text-slate-500">
                Record Type
              </p>
              <p className="mt-0.5 font-medium capitalize text-slate-800 dark:text-slate-100">
                {result.kind === "lost"
                  ? "Lost Item Report"
                  : result.kind === "found"
                  ? "Found Item Listing"
                  : "Ownership Claim"}
              </p>
            </div>
            {result.category && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400 dark:text-slate-500">
                  Category
                </p>
                <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                  {CATEGORY_LABELS[result.category]}
                </p>
              </div>
            )}
            {result.location && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400 dark:text-slate-500">
                  Campus Location
                </p>
                <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                  {result.location}
                </p>
              </div>
            )}
            {result.event_date && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400 dark:text-slate-500">
                  Item Date
                </p>
                <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                  {result.event_date}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <span>
                Submitted: {new Date(result.created_at).toLocaleString()}
              </span>
            </div>
            {result.published_at && (
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  Published publicly:{" "}
                  {new Date(result.published_at).toLocaleString()}
                </span>
              </div>
            )}
            {result.returned_at && (
              <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  Return confirmed:{" "}
                  {new Date(result.returned_at).toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {result.public_listing_url && (
            <div>
              <Link
                href={result.public_listing_url}
                className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Open Public Listing &rarr;
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl text-sm text-slate-500 dark:text-slate-400">
          Loading tracking lookup...
        </div>
      }
    >
      <TrackLookupContent />
    </Suspense>
  );
}
