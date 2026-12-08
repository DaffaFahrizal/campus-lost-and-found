import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { requireAdmin } from "@/lib/auth/admin";
import { deleteStorageFile, PUBLIC_IMAGES_BUCKET } from "@/lib/storage/upload";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminFlagUpdateSchema } from "@/lib/validation/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = adminFlagUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Invalid flag update payload.",
      },
      { status: 400 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  const { data: flag, error: fetchError } = await supabaseAdmin
    .from("listing_flags")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !flag) {
    return NextResponse.json({ error: "Flag not found." }, { status: 404 });
  }

  const targetTable =
    flag.listing_type === "lost" ? "lost_reports" : "found_items";
  const listingAction = parsed.data.listingAction ?? "none";

  if (listingAction === "hide") {
    await supabaseAdmin
      .from(targetTable)
      .update({ is_hidden: true })
      .eq("id", flag.listing_id);
  } else if (listingAction === "unhide") {
    await supabaseAdmin
      .from(targetTable)
      .update({ is_hidden: false })
      .eq("id", flag.listing_id);
  } else if (listingAction === "archive") {
    await supabaseAdmin
      .from(targetTable)
      .update({ status: "archived" })
      .eq("id", flag.listing_id);
  } else if (listingAction === "delete") {
    const { data: targetRow } = await supabaseAdmin
      .from(targetTable)
      .select("image_path")
      .eq("id", flag.listing_id)
      .maybeSingle();

    await supabaseAdmin.from(targetTable).delete().eq("id", flag.listing_id);
    await deleteStorageFile(
      supabaseAdmin,
      PUBLIC_IMAGES_BUCKET,
      targetRow?.image_path
    );
  }

  const nowIso = new Date().toISOString();
  const { data: updatedFlag, error: updateError } = await supabaseAdmin
    .from("listing_flags")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.admin_notes ?? flag.admin_notes,
      reviewed_by: auth.admin.userId,
      reviewed_at: nowIso,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updatedFlag) {
    return NextResponse.json(
      { error: "Failed to update flag." },
      { status: 500 }
    );
  }

  await logActivity(supabaseAdmin, {
    actorType: "admin",
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "listing_flag.reviewed",
    entityType: "listing_flag",
    entityId: id,
    summary: `Reviewed flag on ${flag.listing_type} listing (${flag.reason}) -> ${parsed.data.status}${
      listingAction !== "none" ? ` (listing action: ${listingAction})` : ""
    }`,
    metadata: {
      listing_type: flag.listing_type,
      listing_id: flag.listing_id,
      flag_status: parsed.data.status,
      listing_action: listingAction,
    },
  });

  return NextResponse.json({ flag: updatedFlag });
}
