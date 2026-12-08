import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { requireAdmin } from "@/lib/auth/admin";
import { deleteStorageFile, PUBLIC_IMAGES_BUCKET } from "@/lib/storage/upload";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminEditFoundSchema } from "@/lib/validation/schemas";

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

  const parsed = adminEditFoundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Invalid update payload.",
      },
      { status: 400 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("found_items")
    .select("id, tracking_id, item_name, status, is_hidden")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json(
      { error: "Found item not found." },
      { status: 404 }
    );
  }

  const { admin_notes, ...publicUpdates } = parsed.data;
  const hasPublicUpdates = Object.keys(publicUpdates).length > 0;

  let updatedPublic = existing;
  if (hasPublicUpdates) {
    const { data, error } = await supabaseAdmin
      .from("found_items")
      .update(publicUpdates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Failed to update found item." },
        { status: 500 }
      );
    }
    updatedPublic = data;
  }

  if (admin_notes !== undefined) {
    const { error: privError } = await supabaseAdmin
      .from("found_item_private")
      .update({ admin_notes })
      .eq("item_id", id);

    if (privError) {
      return NextResponse.json(
        { error: "Failed to update administrator notes." },
        { status: 500 }
      );
    }
  }

  const action =
    parsed.data.is_hidden !== undefined &&
    parsed.data.is_hidden !== existing.is_hidden
      ? parsed.data.is_hidden
        ? "found_item.hidden"
        : "found_item.unhidden"
      : parsed.data.status === "archived"
      ? "found_item.archived"
      : parsed.data.status === "returned"
      ? "found_item.returned"
      : "found_item.updated";

  await logActivity(supabaseAdmin, {
    actorType: "admin",
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action,
    entityType: "found_item",
    entityId: id,
    summary: `Updated found item "${updatedPublic.item_name}" (${existing.tracking_id})`,
    metadata: {
      changes: Object.keys(parsed.data),
      status: updatedPublic.status,
      is_hidden: updatedPublic.is_hidden,
    },
  });

  return NextResponse.json({ item: updatedPublic });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabaseAdmin = createServiceRoleClient();

  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("found_items")
    .select("id, tracking_id, item_name, image_path")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json(
      { error: "Found item not found." },
      { status: 404 }
    );
  }

  const { error: deleteError } = await supabaseAdmin
    .from("found_items")
    .delete()
    .eq("id", id);

  if (deleteError) {
    return NextResponse.json(
      { error: "Failed to delete found item." },
      { status: 500 }
    );
  }

  await deleteStorageFile(
    supabaseAdmin,
    PUBLIC_IMAGES_BUCKET,
    existing.image_path
  );

  await logActivity(supabaseAdmin, {
    actorType: "admin",
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action: "found_item.deleted",
    entityType: "found_item",
    entityId: id,
    summary: `Deleted found item "${existing.item_name}" (${existing.tracking_id})`,
    metadata: { tracking_id: existing.tracking_id },
  });

  return NextResponse.json({ ok: true });
}
