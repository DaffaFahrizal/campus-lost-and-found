"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PlusCircle, Radio, Search } from "lucide-react";
import { useRealtimeListings } from "@/hooks/useRealtimeListings";
import { ListingCard } from "./ListingCard";
import {
  CATEGORY_LABELS,
  FOUND_STATUSES,
  ITEM_CATEGORIES,
  LOST_STATUSES,
  type PublicFoundItem,
  type PublicLostReport,
} from "@/types/database";

type BoardProps =
  | {
      kind: "lost";
      initialItems: PublicLostReport[];
      configured: boolean;
    }
  | {
      kind: "found";
      initialItems: PublicFoundItem[];
      configured: boolean;
    };

export function ListingsBoard(props: BoardProps) {
  const table = props.kind === "lost" ? "lost_reports" : "found_items";
  const { items, connectionState } = useRealtimeListings(
    table,
    props.initialItems as Array<PublicLostReport | PublicFoundItem>
  );

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const statusChoices =
    props.kind === "lost"
      ? LOST_STATUSES.filter((s) => s !== "archived")
      : FOUND_STATUSES.filter((s) => s !== "archived");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.item_name} ${item.public_description} ${item.location} ${item.tracking_id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, category, statusFilter, query]);

  return (
    <div className="space-y-6">
      {/* Header & Realtime Pill */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              {props.kind === "lost" ? "Lost Items Board" : "Found Items Board"}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                connectionState === "live"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800"
                  : connectionState === "connecting"
                  ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800"
                  : "bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
              }`}
            >
              <Radio className="h-3 w-3" />
              {connectionState === "live"
                ? "Live Sync Active"
                : connectionState === "connecting"
                ? "Connecting..."
                : "Offline"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {props.kind === "lost"
              ? "Public lost item reports appear here immediately upon submission."
              : "Items found on campus appear here immediately with public photographs."}
          </p>
        </div>

        <Link
          href={props.kind === "lost" ? "/report/lost" : "/report/found"}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          {props.kind === "lost" ? "Report Lost Item" : "Report Found Item"}
        </Link>
      </div>

      {!props.configured && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Supabase environment variables are not configured yet. Set{" "}
          <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> to enable live listings.
        </div>
      )}

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search item name, description, location, or tracking ID..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-900"
        >
          <option value="all">All Categories</option>
          {ITEM_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:ring-indigo-900"
        >
          <option value="all">All Active Statuses</option>
          {statusChoices.map((st) => (
            <option key={st} value={st}>
              {st.charAt(0).toUpperCase() + st.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            No matching {props.kind === "lost" ? "lost reports" : "found items"}{" "}
            found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try adjusting your search filters or submit a new report.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) =>
            props.kind === "lost" ? (
              <ListingCard
                key={item.id}
                listing={{ ...(item as PublicLostReport), kind: "lost" }}
              />
            ) : (
              <ListingCard
                key={item.id}
                listing={{ ...(item as PublicFoundItem), kind: "found" }}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
