import Link from "next/link";
import { ArrowRight, Lock, Search, Zap } from "lucide-react";
import { HomeLiveFeed } from "@/components/HomeLiveFeed";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicFoundItem, PublicLostReport } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let lostItems: PublicLostReport[] = [];
  let foundItems: PublicFoundItem[] = [];
  let activeLostCount = 0;
  let availableFoundCount = 0;
  let returnedCount = 0;

  if (isServiceRoleConfigured()) {
    const supabaseAdmin = createServiceRoleClient();
    const [lostRes, foundRes, lostCountRes, availCountRes, retCountRes] =
      await Promise.all([
        supabaseAdmin
          .from("lost_reports")
          .select(
            "id, tracking_id, item_name, category, public_description, lost_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
          )
          .eq("is_hidden", false)
          .neq("status", "archived")
          .order("published_at", { ascending: false })
          .limit(6),
        supabaseAdmin
          .from("found_items")
          .select(
            "id, tracking_id, item_name, category, public_description, found_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
          )
          .eq("is_hidden", false)
          .neq("status", "archived")
          .order("published_at", { ascending: false })
          .limit(6),
        supabaseAdmin
          .from("lost_reports")
          .select("id", { count: "exact", head: true })
          .eq("is_hidden", false)
          .eq("status", "active"),
        supabaseAdmin
          .from("found_items")
          .select("id", { count: "exact", head: true })
          .eq("is_hidden", false)
          .eq("status", "available"),
        supabaseAdmin
          .from("found_items")
          .select("id", { count: "exact", head: true })
          .eq("status", "returned"),
      ]);

    lostItems = (lostRes.data ?? []) as PublicLostReport[];
    foundItems = (foundRes.data ?? []) as PublicFoundItem[];
    activeLostCount = lostCountRes.count ?? 0;
    availableFoundCount = availCountRes.count ?? 0;
    returnedCount = retCountRes.count ?? 0;
  }

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 px-6 py-12 text-white shadow-lg dark:ring-1 dark:ring-slate-800 sm:px-12 sm:py-16">
        <div className="max-w-3xl space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            <Zap className="h-3.5 w-3.5" />
            Instant Publishing — No Approval Delay
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
            Campus Lost &amp; Found, Live in Seconds.
          </h1>
          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            Submit a lost or found item report and see it go live immediately on
            the campus board with real-time synchronization. Contact details and
            verification evidence remain strictly private.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/report/lost"
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-500"
            >
              Report a Lost Item
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/report/found"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
            >
              Report a Found Item
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Quick Tracking Bar */}
        <form
          action="/track"
          method="GET"
          className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl bg-white/10 p-2 backdrop-blur sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              name="id"
              placeholder="Enter Tracking ID (e.g., LST-..., FND-..., CLM-...)"
              className="w-full rounded-xl bg-white/95 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-slate-900/95 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400"
          >
            Track Status
          </button>
        </form>
      </section>

      {/* Metrics & Privacy Highlights */}
      <section className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Active Lost Reports
          </p>
          <p className="mt-2 text-3xl font-bold text-indigo-600 dark:text-indigo-400">
            {activeLostCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Available Found Items
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
            {availableFoundCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Items Returned
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-600 dark:text-teal-400">
            {returnedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Privacy Isolation</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Emails, phones, serial numbers, and claim evidence are stored in
            admin-only tables and buckets.
          </p>
        </div>
      </section>

      <HomeLiveFeed initialLost={lostItems} initialFound={foundItems} />
    </div>
  );
}
