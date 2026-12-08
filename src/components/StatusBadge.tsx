const STATUS_STYLES: Record<string, string> = {
  // Lost statuses
  active: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  resolved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  // Found statuses
  available: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  claimed: "bg-amber-50 text-amber-800 ring-amber-200",
  returned: "bg-teal-50 text-teal-800 ring-teal-200",
  // Claim statuses
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  under_review: "bg-sky-50 text-sky-800 ring-sky-200",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-rose-200",
  completed: "bg-teal-50 text-teal-800 ring-teal-200",
  // Shared
  archived: "bg-slate-100 text-slate-700 ring-slate-300",
  // Flag statuses
  open: "bg-rose-50 text-rose-700 ring-rose-200",
  reviewed: "bg-sky-50 text-sky-700 ring-sky-200",
  dismissed: "bg-slate-100 text-slate-600 ring-slate-300",
  action_taken: "bg-emerald-50 text-emerald-700 ring-emerald-200",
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
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 ring-slate-200";
  const label = STATUS_LABELS[status] || status;

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
      >
        {label}
      </span>
      {isHidden && (
        <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800 ring-1 ring-inset ring-rose-300">
          Hidden
        </span>
      )}
    </span>
  );
}
