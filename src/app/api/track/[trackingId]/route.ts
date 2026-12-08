import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/security/rate-limit";
import { detectTrackingPrefix } from "@/lib/security/tracking-id";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { TrackingResponse } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ trackingId: string }> }
) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  const ipHash = hashIp(getClientIp(request));
  const rate = await checkRateLimit(`track:${ipHash}`, 30, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many tracking lookups. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  const { trackingId } = await context.params;
  const normalized = trackingId.trim().toUpperCase();
  const prefix = detectTrackingPrefix(normalized);

  if (!prefix) {
    return NextResponse.json(
      { error: "Invalid tracking ID format. Expected LST-..., FND-..., or CLM-..." },
      { status: 400 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();

  if (prefix === "LST") {
    const { data, error } = await supabaseAdmin
      .from("lost_reports")
      .select(
        "id, tracking_id, item_name, category, public_description, lost_date, location, image_url, status, is_hidden, published_at, created_at, updated_at"
      )
      .eq("tracking_id", normalized)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "No lost report found with that tracking ID." },
        { status: 404 }
      );
    }

    // Strict privacy: never expose private contact info or secret details.
    // If hidden by admin moderation, mask public text/image.
    const response: TrackingResponse = {
      kind: "lost",
      tracking_id: data.tracking_id,
      status: data.status,
      is_hidden: data.is_hidden,
      item_name: data.is_hidden ? "Listing temporarily hidden for review" : data.item_name,
      category: data.is_hidden ? null : data.category,
      location: data.is_hidden ? null : data.location,
      event_date: data.is_hidden ? null : data.lost_date,
      published_at: data.published_at,
      created_at: data.created_at,
      updated_at: data.updated_at,
      public_listing_id: data.is_hidden ? null : data.id,
      public_listing_url: data.is_hidden ? null : `/lost/${data.id}`,
      public_description: data.is_hidden ? null : data.public_description,
      image_url: data.is_hidden ? null : data.image_url,
      returned_at: null,
    };

    return NextResponse.json(response);
  }

  if (prefix === "FND") {
    const { data, error } = await supabaseAdmin
      .from("found_items")
      .select(
        "id, tracking_id, item_name, category, public_description, found_date, location, image_url, status, is_hidden, published_at, created_at, updated_at"
      )
      .eq("tracking_id", normalized)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "No found item found with that tracking ID." },
        { status: 404 }
      );
    }

    const response: TrackingResponse = {
      kind: "found",
      tracking_id: data.tracking_id,
      status: data.status,
      is_hidden: data.is_hidden,
      item_name: data.is_hidden ? "Listing temporarily hidden for review" : data.item_name,
      category: data.is_hidden ? null : data.category,
      location: data.is_hidden ? null : data.location,
      event_date: data.is_hidden ? null : data.found_date,
      published_at: data.published_at,
      created_at: data.created_at,
      updated_at: data.updated_at,
      public_listing_id: data.is_hidden ? null : data.id,
      public_listing_url: data.is_hidden ? null : `/found/${data.id}`,
      public_description: data.is_hidden ? null : data.public_description,
      image_url: data.is_hidden ? null : data.image_url,
      returned_at: null,
    };

    return NextResponse.json(response);
  }

  // CLM-*: return ONLY non-sensitive status progress & parent public found item summary
  const { data: claim, error: claimError } = await supabaseAdmin
    .from("claims")
    .select(
      "tracking_id, status, returned_at, created_at, updated_at, found_items(id, item_name, category, location, found_date, is_hidden)"
    )
    .eq("tracking_id", normalized)
    .maybeSingle();

  if (claimError || !claim) {
    return NextResponse.json(
      { error: "No claim found with that tracking ID." },
      { status: 404 }
    );
  }

  const parent = Array.isArray(claim.found_items)
    ? claim.found_items[0]
    : claim.found_items;
  const parentHidden = Boolean(parent?.is_hidden);

  const response: TrackingResponse = {
    kind: "claim",
    tracking_id: claim.tracking_id,
    status: claim.status,
    is_hidden: parentHidden,
    item_name: parentHidden || !parent ? "Claimed Campus Item" : parent.item_name,
    category: parentHidden || !parent ? null : parent.category,
    location: parentHidden || !parent ? null : parent.location,
    event_date: parentHidden || !parent ? null : parent.found_date,
    published_at: null,
    created_at: claim.created_at,
    updated_at: claim.updated_at,
    public_listing_id: parentHidden || !parent ? null : parent.id,
    public_listing_url: parentHidden || !parent ? null : `/found/${parent.id}`,
    public_description: null,
    image_url: null,
    returned_at: claim.returned_at,
  };

  return NextResponse.json(response);
}
