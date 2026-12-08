import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { createServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "";
  const hidden = searchParams.get("hidden") || "";
  const q = searchParams.get("q")?.trim() || "";

  const supabaseAdmin = createServiceRoleClient();
  let query = supabaseAdmin
    .from("found_items")
    .select("*, found_item_private(*)")
    .order("published_at", { ascending: false })
    .limit(100);

  if (
    status &&
    ["available", "claimed", "returned", "archived"].includes(status)
  ) {
    query = query.eq("status", status);
  }
  if (hidden === "true") {
    query = query.eq("is_hidden", true);
  } else if (hidden === "false") {
    query = query.eq("is_hidden", false);
  }
  if (q) {
    query = query.or(
      `item_name.ilike.%${q}%,tracking_id.ilike.%${q}%,location.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load found items." },
      { status: 500 }
    );
  }

  const items = (data ?? []).map((row) => {
    const priv = Array.isArray(row.found_item_private)
      ? row.found_item_private[0] ?? null
      : row.found_item_private ?? null;
    const { found_item_private: _omit, ...pub } = row;
    void _omit;
    return {
      ...pub,
      private_details: priv,
    };
  });

  return NextResponse.json({ items });
}
