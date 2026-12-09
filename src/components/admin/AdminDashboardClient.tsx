"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Flag,
  LogOut,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  CATEGORY_LABELS,
  CLAIM_STATUSES,
  FLAG_REASON_LABELS,
  FOUND_STATUSES,
  ITEM_CATEGORIES,
  LOST_STATUSES,
  type ActivityLog,
  type AdminClaim,
  type AdminFoundItem,
  type AdminListingFlag,
  type AdminLostReport,
  type ClaimStatus,
  type FoundStatus,
  type ItemCategory,
  type LostStatus,
} from "@/types/database";

type AdminTab =
  | "overview"
  | "lost"
  | "found"
  | "claims"
  | "flags"
  | "activity";

interface OverviewCounts {
  activeLost: number;
  totalLost: number;
  availableFound: number;
  returnedFound: number;
  hiddenListings: number;
  openFlags: number;
  openClaims: number;
}

export function AdminDashboardClient({
  adminEmail,
  adminRole,
}: {
  adminEmail: string;
  adminRole: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncLive, setSyncLive] = useState(false);

  const [counts, setCounts] = useState<OverviewCounts>({
    activeLost: 0,
    totalLost: 0,
    availableFound: 0,
    returnedFound: 0,
    hiddenListings: 0,
    openFlags: 0,
    openClaims: 0,
  });
  const [recentLogs, setRecentLogs] = useState<ActivityLog[]>([]);
  const [lostReports, setLostReports] = useState<AdminLostReport[]>([]);
  const [foundItems, setFoundItems] = useState<AdminFoundItem[]>([]);
  const [claims, setClaims] = useState<AdminClaim[]>([]);
  const [flags, setFlags] = useState<AdminListingFlag[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  // Edit modal state
  const [editing, setEditing] = useState<
    | { kind: "lost"; item: AdminLostReport }
    | { kind: "found"; item: AdminFoundItem }
    | null
  >(null);

  const [editForm, setEditForm] = useState({
    item_name: "",
    category: "other" as ItemCategory,
    public_description: "",
    location: "",
    date: "",
    status: "",
    is_hidden: false,
    admin_notes: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, lostRes, foundRes, claimsRes, flagsRes, actRes] =
        await Promise.all([
          fetch("/api/admin/overview", { cache: "no-store" }),
          fetch("/api/admin/lost", { cache: "no-store" }),
          fetch("/api/admin/found", { cache: "no-store" }),
          fetch("/api/admin/claims", { cache: "no-store" }),
          fetch("/api/admin/flags", { cache: "no-store" }),
          fetch("/api/admin/activity", { cache: "no-store" }),
        ]);

      if (ovRes.status === 401 || ovRes.status === 403) {
        router.push("/admin/login");
        return;
      }

      const [ov, lost, found, clm, flg, act] = await Promise.all([
        ovRes.json(),
        lostRes.json(),
        foundRes.json(),
        claimsRes.json(),
        flagsRes.json(),
        actRes.json(),
      ]);

      if (ov.counts) setCounts(ov.counts);
      if (ov.recentLogs) setRecentLogs(ov.recentLogs);
      if (lost.items) setLostReports(lost.items);
      if (found.items) setFoundItems(found.items);
      if (clm.claims) setClaims(clm.claims);
      if (flg.flags) setFlags(flg.flags);
      if (act.logs) setActivityLogs(act.logs);
    } catch {
      setError("Failed to refresh administrator data.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Realtime sync so newly published reports appear on the admin dashboard automatically
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel("admin-realtime-dashboard")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "lost_reports" },
        () => void loadAll()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "found_items" },
        () => void loadAll()
      )
      .subscribe((status) => {
        setSyncLive(status === "SUBSCRIBED");
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadAll]);

  function openEditModal(
    kind: "lost" | "found",
    item: AdminLostReport | AdminFoundItem
  ) {
    setEditing(
      kind === "lost"
        ? { kind: "lost", item: item as AdminLostReport }
        : { kind: "found", item: item as AdminFoundItem }
    );
    setEditForm({
      item_name: item.item_name,
      category: item.category,
      public_description: item.public_description,
      location: item.location,
      date:
        kind === "lost"
          ? (item as AdminLostReport).lost_date
          : (item as AdminFoundItem).found_date,
      status: item.status,
      is_hidden: item.is_hidden,
      admin_notes: item.private_details?.admin_notes ?? "",
    });
  }

  async function saveEditModal(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError(null);

    const url =
      editing.kind === "lost"
        ? `/api/admin/lost/${editing.item.id}`
        : `/api/admin/found/${editing.item.id}`;

    const body: Record<string, unknown> = {
      item_name: editForm.item_name,
      category: editForm.category,
      public_description: editForm.public_description,
      location: editForm.location,
      status: editForm.status,
      is_hidden: editForm.is_hidden,
      admin_notes: editForm.admin_notes || null,
    };

    if (editing.kind === "lost") {
      body.lost_date = editForm.date;
    } else {
      body.found_date = editForm.date;
    }

    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save changes.");
      return;
    }

    setEditing(null);
    setBanner("Listing updated successfully.");
    await loadAll();
  }

  async function quickPatchListing(
    kind: "lost" | "found",
    id: string,
    payload: Record<string, unknown>,
    message: string
  ) {
    setError(null);
    const url =
      kind === "lost" ? `/api/admin/lost/${id}` : `/api/admin/found/${id}`;
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed.");
      return;
    }
    setBanner(message);
    await loadAll();
  }

  async function deleteListing(kind: "lost" | "found", id: string, name: string) {
    if (
      !window.confirm(
        `Permanently delete "${name}" and its uploaded public photo? This cannot be undone.`
      )
    ) {
      return;
    }

    const url =
      kind === "lost" ? `/api/admin/lost/${id}` : `/api/admin/found/${id}`;
    const res = await fetch(url, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to delete listing.");
      return;
    }
    setBanner(`Deleted "${name}".`);
    await loadAll();
  }

  async function updateClaimStatus(
    claimId: string,
    status: ClaimStatus,
    adminNotes?: string | null
  ) {
    setError(null);
    const res = await fetch(`/api/admin/claims/${claimId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, admin_notes: adminNotes ?? undefined }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update claim.");
      return;
    }
    setBanner(
      status === "completed"
        ? "Item return confirmed and found listing marked as returned."
        : `Claim status updated to ${status}.`
    );
    await loadAll();
  }

  async function viewPrivateEvidence(claimId: string) {
    setError(null);
    const res = await fetch(`/api/admin/claims/${claimId}/evidence`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok || !data.signedUrl) {
      setError(data.error || "Could not load private evidence.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function handleFlagAction(
    flagId: string,
    status: "reviewed" | "dismissed" | "action_taken",
    listingAction: "none" | "hide" | "archive" | "delete"
  ) {
    if (
      listingAction === "delete" &&
      !window.confirm("Delete the flagged listing permanently?")
    ) {
      return;
    }

    const res = await fetch(`/api/admin/flags/${flagId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, listingAction }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to process flag.");
      return;
    }
    setBanner("Flag review recorded.");
    await loadAll();
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-slate-900 dark:text-indigo-400" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Admin Management Console
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                syncLive
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <Radio className="h-3 w-3" />
              {syncLive ? "Realtime Connected" : "Manual Sync"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Signed in as <strong>{adminEmail}</strong> ({adminRole}). Instant
            publishing is active — new submissions appear publicly without an
            approval queue.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {(
          [
            ["overview", "Overview"],
            ["lost", `Lost Reports (${lostReports.length})`],
            ["found", `Found Items (${foundItems.length})`],
            ["claims", `Claims (${claims.length})`],
            ["flags", `Flagged Listings (${counts.openFlags} open)`],
            ["activity", "Activity Logs"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                Active Lost Reports
              </p>
              <p className="mt-2 text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                {counts.activeLost}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                {counts.totalLost} total in database
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                Available Found Items
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                {counts.availableFound}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                {counts.returnedFound} returned
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                Open Claims
              </p>
              <p className="mt-2 text-3xl font-bold text-amber-600 dark:text-amber-400">
                {counts.openClaims}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Pending or under review
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                Flagged / Hidden
              </p>
              <p className="mt-2 text-3xl font-bold text-rose-600 dark:text-rose-400">
                {counts.openFlags} / {counts.hiddenListings}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Open flags / hidden listings
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Activity
            </h2>
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentLogs.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No activity recorded yet.
                </p>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {log.summary}
                      </span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {log.action}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* LOST REPORTS TAB */}
      {tab === "lost" && (
        <div className="space-y-4">
          {lostReports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No lost reports found.
            </div>
          ) : (
            lostReports.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {item.tracking_id}
                      </span>
                      <StatusBadge
                        status={item.status}
                        isHidden={item.is_hidden}
                      />
                      <span className="text-xs text-indigo-700 dark:text-indigo-400">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {item.item_name}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {item.public_description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Location: {item.location} &bull; Lost: {item.lost_date}
                    </p>

                    {item.private_details && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          Private Reporter Details (Never Public)
                        </p>
                        <p className="mt-1">
                          <strong>Reporter:</strong>{" "}
                          {item.private_details.reporter_name} (
                          {item.private_details.reporter_email}
                          {item.private_details.reporter_phone
                            ? `, ${item.private_details.reporter_phone}`
                            : ""}
                          )
                        </p>
                        {item.private_details.secret_details && (
                          <p className="mt-1">
                            <strong>Secret Details:</strong>{" "}
                            {item.private_details.secret_details}
                          </p>
                        )}
                        {item.private_details.sensitive_serial_number && (
                          <p className="mt-1">
                            <strong>Serial:</strong>{" "}
                            {item.private_details.sensitive_serial_number}
                          </p>
                        )}
                        {item.private_details.admin_notes && (
                          <p className="mt-1 text-indigo-700 dark:text-indigo-400">
                            <strong>Admin Notes:</strong>{" "}
                            {item.private_details.admin_notes}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        void quickPatchListing(
                          "lost",
                          item.id,
                          { status: e.target.value as LostStatus },
                          `Updated status to ${e.target.value}`
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {LOST_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal("lost", item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void quickPatchListing(
                          "lost",
                          item.id,
                          { is_hidden: !item.is_hidden },
                          item.is_hidden
                            ? "Listing is now visible publicly."
                            : "Suspicious listing hidden from public view."
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                        item.is_hidden
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800"
                          : "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800"
                      }`}
                    >
                      {item.is_hidden ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Unhide
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Hide
                        </>
                      )}
                    </button>

                    {item.status !== "archived" && (
                      <button
                        type="button"
                        onClick={() =>
                          void quickPatchListing(
                            "lost",
                            item.id,
                            { status: "archived" },
                            "Report archived."
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void deleteListing("lost", item.id, item.item_name)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800 dark:hover:bg-rose-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* FOUND ITEMS TAB */}
      {tab === "found" && (
        <div className="space-y-4">
          {foundItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No found items in database.
            </div>
          ) : (
            foundItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {item.tracking_id}
                      </span>
                      <StatusBadge
                        status={item.status}
                        isHidden={item.is_hidden}
                      />
                      <span className="text-xs text-emerald-700 dark:text-emerald-400">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {item.item_name}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {item.public_description}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Location: {item.location} &bull; Found: {item.found_date}
                    </p>

                    {item.private_details && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          Private Finder Details (Never Public)
                        </p>
                        <p className="mt-1">
                          <strong>Finder:</strong>{" "}
                          {item.private_details.finder_name} (
                          {item.private_details.finder_email}
                          {item.private_details.finder_phone
                            ? `, ${item.private_details.finder_phone}`
                            : ""}
                          )
                        </p>
                        {item.private_details.dropoff_location && (
                          <p className="mt-1">
                            <strong>Drop-off Desk:</strong>{" "}
                            {item.private_details.dropoff_location}
                          </p>
                        )}
                        {item.private_details.secret_details && (
                          <p className="mt-1">
                            <strong>Secret Details:</strong>{" "}
                            {item.private_details.secret_details}
                          </p>
                        )}
                        {item.private_details.sensitive_serial_number && (
                          <p className="mt-1">
                            <strong>Serial:</strong>{" "}
                            {item.private_details.sensitive_serial_number}
                          </p>
                        )}
                        {item.private_details.admin_notes && (
                          <p className="mt-1 text-indigo-700 dark:text-indigo-400">
                            <strong>Admin Notes:</strong>{" "}
                            {item.private_details.admin_notes}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        void quickPatchListing(
                          "found",
                          item.id,
                          { status: e.target.value as FoundStatus },
                          `Updated status to ${e.target.value}`
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {FOUND_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal("found", item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void quickPatchListing(
                          "found",
                          item.id,
                          { is_hidden: !item.is_hidden },
                          item.is_hidden
                            ? "Listing is now visible publicly."
                            : "Suspicious listing hidden from public view."
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                        item.is_hidden
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800"
                          : "bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800"
                      }`}
                    >
                      {item.is_hidden ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> Unhide
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Hide
                        </>
                      )}
                    </button>

                    {item.status !== "archived" && (
                      <button
                        type="button"
                        onClick={() =>
                          void quickPatchListing(
                            "found",
                            item.id,
                            { status: "archived" },
                            "Found item archived."
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void deleteListing("found", item.id, item.item_name)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800 dark:hover:bg-rose-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CLAIMS TAB */}
      {tab === "claims" && (
        <div className="space-y-4">
          {claims.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No ownership claims submitted yet.
            </div>
          ) : (
            claims.map((claim) => (
              <div
                key={claim.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {claim.tracking_id}
                      </span>
                      <StatusBadge status={claim.status} />
                      {claim.found_item && (
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          For: {claim.found_item.item_name} (
                          {claim.found_item.tracking_id})
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Claimant: {claim.claimant_name} ({claim.claimant_email}
                      {claim.claimant_phone ? `, ${claim.claimant_phone}` : ""})
                    </p>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Private Ownership Proof
                      </p>
                      <p className="mt-1 whitespace-pre-line">
                        {claim.ownership_proof}
                      </p>
                    </div>
                    {claim.evidence_path && (
                      <button
                        type="button"
                        onClick={() => void viewPrivateEvidence(claim.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-950"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View Private Evidence (60s Signed Link)
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={claim.status}
                      onChange={(e) =>
                        void updateClaimStatus(
                          claim.id,
                          e.target.value as ClaimStatus,
                          claim.admin_notes
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      {CLAIM_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    {claim.status !== "completed" && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateClaimStatus(
                            claim.id,
                            "completed",
                            claim.admin_notes
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm Item Return
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* FLAGS TAB */}
      {tab === "flags" && (
        <div className="space-y-4">
          {flags.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No community flags reported.
            </div>
          ) : (
            flags.map((flag) => (
              <div
                key={flag.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Flag className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                      <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                        {flag.listing_type} listing
                      </span>
                      <StatusBadge status={flag.status} />
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        {new Date(flag.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {flag.listing_summary
                        ? `${flag.listing_summary.item_name} (${flag.listing_summary.tracking_id})`
                        : `Listing ${flag.listing_id} (removed)`}
                    </p>
                    <p className="text-sm text-rose-700 dark:text-rose-400">
                      Reason: {FLAG_REASON_LABELS[flag.reason] || flag.reason}
                    </p>
                    {flag.details && (
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {flag.details}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleFlagAction(flag.id, "action_taken", "hide")
                      }
                      className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800 dark:hover:bg-amber-950"
                    >
                      Hide Listing
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleFlagAction(
                          flag.id,
                          "action_taken",
                          "archive"
                        )
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Archive Listing
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleFlagAction(flag.id, "action_taken", "delete")
                      }
                      className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800 dark:hover:bg-rose-950"
                    >
                      Delete Listing
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleFlagAction(flag.id, "dismissed", "none")
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      Dismiss Flag
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ACTIVITY LOGS TAB */}
      {tab === "activity" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {activityLogs.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No activity logs recorded yet.
              </p>
            ) : (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {log.summary}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Actor: {log.actor_type}
                      {log.actor_email ? ` (${log.actor_email})` : ""} &bull;{" "}
                      <code>{log.action}</code>
                    </p>
                  </div>
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-black/70">
          <div className="my-8 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Edit {editing.kind === "lost" ? "Lost Report" : "Found Item"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveEditModal} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Item Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.item_name}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, item_name: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        category: e.target.value as ItemCategory,
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, status: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {(editing.kind === "lost"
                      ? LOST_STATUSES
                      : FOUND_STATUSES
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.location}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, location: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.date}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Public Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={editForm.public_description}
                  onChange={(e) =>
                    setEditForm((f) => ({
                      ...f,
                      public_description: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Internal Admin Notes (Private)
                </label>
                <textarea
                  rows={2}
                  value={editForm.admin_notes}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, admin_notes: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={editForm.is_hidden}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, is_hidden: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800"
                />
                <span>Hide suspicious listing from public view</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
