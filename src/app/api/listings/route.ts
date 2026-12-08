import { NextResponse } from "next/server";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { ITEM_CATEGORIES } from "@/types/database";

export const dynamic = "force-dynamic";

const PUBLIC_LOST_COLUMNS =
  "id, tracking_id, item_name, category, public_description, lost_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at";
const PUBLIC_FOUND_COLUMNS =
  "id, tracking_id, item_name, category, public_description, found_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at";

export async function GET(request: Request) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json({
      lost: [],
      found: [],
      configured: false,
    });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "all";
  const q = searchParams.get("q")?.trim() || "";
  const category = searchParams.get("category") || "";
  const status = searchParams.get("status") || "";
  const location = searchParams.get("location")?.trim() || "";
  const dateFrom = searchParams.get("dateFrom") || "";
  const dateTo = searchParams.get("dateTo") || "";
  const limitParam = Number(searchParams.get("limit") || "50");
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 100)
    : 50;

  const supabaseAdmin = createServiceRoleClient();
  const validCategory = ITEM_CATEGORIES.includes(
    category as (typeof ITEM_CATEGORIES)[number]
  )
    ? category
    : "";

  let lost: unknown[] = [];
  let found: unknown[] = [];

  if (type === "all" || type === "lost") {
    let query = supabaseAdmin
      .from("lost_reports")
      .select(PUBLIC_LOST_COLUMNS)
      .eq("is_hidden", false)
      .order("published_at", { ascending: false })
      .limit(limit);

    if (status && ["active", "resolved", "archived"].includes(status)) {
      query = query.eq("status", status);
    } else {
      query = query.neq("status", "archived");
    }

    if (validCategory) {
      query = query.eq("category", validCategory);
    }
    if (location) {
      query = query.ilike("location", `%${location}%`);
    }
    if (dateFrom) {
      query = query.gte("lost_date", dateFrom);
    }
    if (dateTo) {
      query = query.lte("lost_date", dateTo);
    }
    if (q) {
      query = query.or(
        `item_name.ilike.%${q}%,public_description.ilike.%${q}%,location.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        { error: "Failed to load lost reports." },
        { status: 500 }
      );
    }
    lost = data ?? [];
  }

  if (type === "all" || type === "found") {
    let query = supabaseAdmin
      .from("found_items")
      .select(PUBLIC_FOUND_COLUMNS)
      .eq("is_hidden", false)
      .order("published_at", { ascending: false })
      .limit(limit);

    if (
      status &&
      ["available", "claimed", "returned", "archived"].includes(status)
    ) {
      query = query.eq("status", status);
    } else {
      query = query.neq("status", "archived");
    }

    if (validCategory) {
      query = query.eq("category", validCategory);
    }
    if (location) {
      query = query.ilike("location", `%${location}%`);
    }
    if (dateFrom) {
      query = query.gte("found_date", dateFrom);
    }
    if (dateTo) {
      query = query.lte("found_date", dateTo);
    }
    if (q) {
      query = query.or(
        `item_name.ilike.%${q}%,public_description.ilike.%${q}%,location.ilike.%${q}%`
      );
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        { error: "Failed to load found items." },
        { status: 500 }
      );
    }
    found = data ?? [];
  }

  return NextResponse.json({
    lost,
    found,
    configured: true,
  });
}
