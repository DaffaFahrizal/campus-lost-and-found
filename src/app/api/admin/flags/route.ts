import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "";

  const supabaseAdmin = createServiceRoleClient();
  let query = supabaseAdmin
    .from("listing_flags")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (
    status &&
    ["open", "reviewed", "dismissed", "action_taken"].includes(status)
  ) {
    query = query.eq("status", status);
  }

  const { data: flags, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load flagged listings." },
      { status: 500 }
    );
  }

  const lostIds = (flags ?? [])
    .filter((f) => f.listing_type === "lost")
    .map((f) => f.listing_id);
  const foundIds = (flags ?? [])
    .filter((f) => f.listing_type === "found")
    .map((f) => f.listing_id);

  const [lostRes, foundRes] = await Promise.all([
    lostIds.length > 0
      ? supabaseAdmin
          .from("lost_reports")
          .select("id, tracking_id, item_name, status, is_hidden")
          .in("id", lostIds)
      : Promise.resolve({ data: [] }),
    foundIds.length > 0
      ? supabaseAdmin
          .from("found_items")
          .select("id, tracking_id, item_name, status, is_hidden")
          .in("id", foundIds)
      : Promise.resolve({ data: [] }),
  ]);

  const lostMap = new Map((lostRes.data ?? []).map((item) => [item.id, item]));
  const foundMap = new Map((foundRes.data ?? []).map((item) => [item.id, item]));

  const enriched = (flags ?? []).map((flag) => ({
    ...flag,
    listing_summary:
      flag.listing_type === "lost"
        ? lostMap.get(flag.listing_id) ?? null
        : foundMap.get(flag.listing_id) ?? null,
  }));

  return NextResponse.json({ flags: enriched });
}
