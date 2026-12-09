"use client";

import Link from "next/link";
import { Radio } from "lucide-react";
import { useRealtimeListings } from "@/hooks/useRealtimeListings";
import { ListingCard } from "./ListingCard";
import type { PublicFoundItem, PublicLostReport } from "@/types/database";

export function HomeLiveFeed({
  initialLost,
  initialFound,
}: {
  initialLost: PublicLostReport[];
  initialFound: PublicFoundItem[];
}) {
  const { items: lostItems, connectionState: lostSync } = useRealtimeListings(
    "lost_reports",
    initialLost
  );
  const { items: foundItems, connectionState: foundSync } =
    useRealtimeListings("found_items", initialFound);

  const isLive = lostSync === "live" || foundSync === "live";

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Latest Found Items
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isLive
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800"
                  : "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
              }`}
            >
              <Radio className="h-3 w-3" />
              {isLive ? "Live" : "Sync"}
            </span>
          </div>
          <Link
            href="/found"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            View all found &rarr;
          </Link>
        </div>

        {foundItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            No found items published yet. Be the first to report a found item!
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {foundItems.slice(0, 6).map((item) => (
              <ListingCard
                key={item.id}
                listing={{ ...item, kind: "found" }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Latest Lost Reports
          </h2>
          <Link
            href="/lost"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            View all lost &rarr;
          </Link>
        </div>

        {lostItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            No active lost reports yet.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lostItems.slice(0, 6).map((item) => (
              <ListingCard key={item.id} listing={{ ...item, kind: "lost" }} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
