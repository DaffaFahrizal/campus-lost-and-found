import Link from "next/link";
import { Calendar, MapPin, Tag } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import {
  CATEGORY_LABELS,
  type PublicFoundItem,
  type PublicLostReport,
} from "@/types/database";

type ListingUnion =
  | ({ kind: "lost" } & PublicLostReport)
  | ({ kind: "found" } & PublicFoundItem);

export function ListingCard({ listing }: { listing: ListingUnion }) {
  const href =
    listing.kind === "lost" ? `/lost/${listing.id}` : `/found/${listing.id}`;
  const eventDate =
    listing.kind === "lost" ? listing.lost_date : listing.found_date;

  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/70"
    >
      <div className="relative h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {listing.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={listing.image_url}
            alt={listing.item_name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400 dark:text-slate-500">
            <Tag className="h-8 w-8 opacity-60" />
            <span className="text-xs font-medium">No photo provided</span>
          </div>
        )}
        <div className="absolute left-3 top-3">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide shadow-sm ${
              listing.kind === "lost"
                ? "bg-rose-600 text-white"
                : "bg-emerald-600 text-white"
            }`}
          >
            {listing.kind === "lost" ? "Lost" : "Found"}
          </span>
        </div>
        <div className="absolute right-3 top-3">
          <StatusBadge status={listing.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-indigo-700 dark:text-indigo-400">
            {CATEGORY_LABELS[listing.category] || listing.category}
          </span>
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
            {listing.tracking_id}
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-1 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
          {listing.item_name}
        </h3>

        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600 dark:text-slate-300">
          {listing.public_description}
        </p>

        <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
            <span className="truncate">{listing.location}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
            <span>
              {listing.kind === "lost" ? "Lost on " : "Found on "}
              {eventDate}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
