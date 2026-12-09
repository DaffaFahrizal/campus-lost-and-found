import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, MapPin, Tag } from "lucide-react";
import { ClaimItemModal } from "@/components/ClaimItemModal";
import { FlagListingModal } from "@/components/FlagListingModal";
import { StatusBadge } from "@/components/StatusBadge";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, type PublicFoundItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FoundItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isServiceRoleConfigured()) {
    notFound();
  }

  const supabaseAdmin = createServiceRoleClient();
  const { data } = await supabaseAdmin
    .from("found_items")
    .select(
      "id, tracking_id, item_name, category, public_description, found_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  const item = data as PublicFoundItem | null;
  if (!item || item.is_hidden) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/found"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Found Items
      </Link>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {item.image_url && (
          <div className="max-h-[420px] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.image_url}
              alt={item.item_name}
              className="h-full max-h-[420px] w-full object-contain"
            />
          </div>
        )}

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                  Found Item
                </span>
                <StatusBadge status={item.status} />
                <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                  {item.tracking_id}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
                {item.item_name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FlagListingModal
                listingType="found"
                listingId={item.id}
                itemName={item.item_name}
              />
              <ClaimItemModal
                foundItemId={item.id}
                itemName={item.item_name}
                disabled={item.status !== "available"}
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-3">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Tag className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{CATEGORY_LABELS[item.category]}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{item.location}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Found on {item.found_date}</span>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Public Description
            </h2>
            <p className="mt-2 whitespace-pre-line text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {item.public_description}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Published immediately at{" "}
              {new Date(item.published_at).toLocaleString()}
            </span>
            <span>
              Think this is yours? Click &ldquo;Claim This Item&rdquo; to submit
              private verification proof.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
