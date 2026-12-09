"use client";

import { AlertTriangle } from "lucide-react";

export function PrivacyWarningBanner({
  acknowledged,
  onToggle,
}: {
  acknowledged: boolean;
  onToggle: (checked: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-100">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold">
            Privacy &amp; Public Photo Warning (Instant Publishing)
          </p>
          <p className="leading-relaxed text-amber-900 dark:text-amber-200">
            Public item details and your uploaded item photograph are published{" "}
            <strong>immediately</strong> without waiting for administrator
            approval.{" "}
            <strong>
              Do NOT upload photographs containing personal documents, student
              ID numbers, national IDs, credit cards, phone numbers, home
              addresses, or other sensitive personal information.
            </strong>
          </p>
          <p className="text-xs text-amber-800 dark:text-amber-300">
            Keep your email, phone number, serial numbers, and secret
            identifying details strictly inside the Private Verification section
            below — those fields are never published.
          </p>
          <label className="mt-2 flex cursor-pointer items-start gap-2.5 rounded-lg border border-amber-300/80 bg-white/80 p-2.5 text-xs font-medium text-slate-800 dark:border-amber-800/70 dark:bg-slate-900/80 dark:text-slate-200">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => onToggle(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
              required
            />
            <span>
              I confirm that my public description and uploaded photograph do
              not contain personal documents, ID numbers, contact info, or
              sensitive personal data.
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
