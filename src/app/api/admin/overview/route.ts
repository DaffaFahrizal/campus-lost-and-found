import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const supabaseAdmin = createServiceRoleClient();

  const [
    lostActiveRes,
    lostTotalRes,
    foundAvailableRes,
    foundReturnedRes,
    hiddenLostRes,
    hiddenFoundRes,
    openFlagsRes,
    pendingClaimsRes,
    recentLogsRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("lost_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .eq("is_hidden", false),
    supabaseAdmin
      .from("lost_reports")
      .select("id", { count: "exact", head: true }),
    supabaseAdmin
      .from("found_items")
      .select("id", { count: "exact", head: true })
      .eq("status", "available")
      .eq("is_hidden", false),
    supabaseAdmin
      .from("found_items")
      .select("id", { count: "exact", head: true })
      .eq("status", "returned"),
    supabaseAdmin
      .from("lost_reports")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", true),
    supabaseAdmin
      .from("found_items")
      .select("id", { count: "exact", head: true })
      .eq("is_hidden", true),
    supabaseAdmin
      .from("listing_flags")
      .select("id", { count: "exact", head: true })
      .eq("status", "open"),
    supabaseAdmin
      .from("claims")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "under_review"]),
    supabaseAdmin
      .from("activity_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  return NextResponse.json({
    counts: {
      activeLost: lostActiveRes.count ?? 0,
      totalLost: lostTotalRes.count ?? 0,
      availableFound: foundAvailableRes.count ?? 0,
      returnedFound: foundReturnedRes.count ?? 0,
      hiddenListings: (hiddenLostRes.count ?? 0) + (hiddenFoundRes.count ?? 0),
      openFlags: openFlagsRes.count ?? 0,
      openClaims: pendingClaimsRes.count ?? 0,
    },
    recentLogs: recentLogsRes.data ?? [],
  });
}
