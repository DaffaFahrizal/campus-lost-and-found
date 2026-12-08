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
    .from("claims")
    .select(
      "*, found_items(id, tracking_id, item_name, status, location, found_date, image_url)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (
    status &&
    ["pending", "under_review", "approved", "rejected", "completed"].includes(
      status
    )
  ) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load claims." },
      { status: 500 }
    );
  }

  const claims = (data ?? []).map((row) => {
    const foundItem = Array.isArray(row.found_items)
      ? row.found_items[0] ?? null
      : row.found_items ?? null;
    const { found_items: _omit, ...rest } = row;
    void _omit;
    return {
      ...rest,
      found_item: foundItem,
    };
  });

  return NextResponse.json({ claims });
}
