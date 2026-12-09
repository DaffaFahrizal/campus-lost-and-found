const STATUS_STYLES: Record<string, string> = {
  // Lost statuses
  active:
    "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800",
  resolved:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800",
  // Found statuses
  available:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800",
  claimed:
    "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800",
  returned:
    "bg-teal-50 text-teal-800 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:ring-teal-800",
  // Claim statuses
  pending:
    "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:ring-amber-800",
  under_review:
    "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800",
  approved:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800",
  rejected:
    "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800",
  completed:
    "bg-teal-50 text-teal-800 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:ring-teal-800",
  // Shared
  archived:
    "bg-slate-100 text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  // Flag statuses
  open: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:ring-rose-800",
  reviewed:
    "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800",
  dismissed:
    "bg-slate-100 text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  action_taken:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  resolved: "Resolved",
  available: "Available",
  claimed: "Claimed",
  returned: "Returned",
  pending: "Pending",
  under_review: "Under Review",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Completed",
  archived: "Archived",
  open: "Open",
  reviewed: "Reviewed",
  dismissed: "Dismissed",
  action_taken: "Action Taken",
};

export function StatusBadge({
  status,
  isHidden = false,
}: {
  status: string;
  isHidden?: boolean;
}) {
  const style =
    STATUS_STYLES[status] ||
    "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700";
  const label = STATUS_LABELS[status] || status;

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
      >
        {label}
      </span>
      {isHidden && (
        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-inset ring-rose-300 dark:bg-rose-950/80 dark:text-rose-200 dark:ring-rose-800">
          Hidden
        </span>
      )}
    </span>
  );
}
