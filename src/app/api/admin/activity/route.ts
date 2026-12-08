import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entityType") || "";
  const limitParam = Number(searchParams.get("limit") || "80");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 200)
    : 80;

  const supabaseAdmin = createServiceRoleClient();
  let query = supabaseAdmin
    .from("activity_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (
    entityType &&
    ["lost_report", "found_item", "claim", "listing_flag"].includes(entityType)
  ) {
    query = query.eq("entity_type", entityType);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load activity logs." },
      { status: 500 }
    );
  }

  return NextResponse.json({ logs: data ?? [] });
}
