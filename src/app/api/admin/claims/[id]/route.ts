import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { requireAdmin } from "@/lib/auth/admin";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { adminClaimUpdateSchema } from "@/lib/validation/schemas";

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

  const parsed = adminClaimUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Invalid claim update payload.",
      },
      { status: 400 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("claims")
    .select("id, tracking_id, found_item_id, status, returned_at")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Claim not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const nextStatus = parsed.data.status;

  const updatePayload: Record<string, unknown> = {
    status: nextStatus,
    reviewed_by: auth.admin.userId,
    reviewed_at: nowIso,
  };

  if (parsed.data.admin_notes !== undefined) {
    updatePayload.admin_notes = parsed.data.admin_notes;
  }
  if (nextStatus === "completed" && !existing.returned_at) {
    updatePayload.returned_at = nowIso;
  }

  const { data: updatedClaim, error: updateError } = await supabaseAdmin
    .from("claims")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updatedClaim) {
    return NextResponse.json(
      { error: "Failed to update claim." },
      { status: 500 }
    );
  }

  // Synchronize parent found item status when claim is approved or return is confirmed (completed)
  if (nextStatus === "approved") {
    await supabaseAdmin
      .from("found_items")
      .update({ status: "claimed" })
      .eq("id", existing.found_item_id)
      .eq("status", "available");
  } else if (nextStatus === "completed") {
    await supabaseAdmin
      .from("found_items")
      .update({ status: "returned" })
      .eq("id", existing.found_item_id);
  }

  await logActivity(supabaseAdmin, {
    actorType: "admin",
    actorId: auth.admin.userId,
    actorEmail: auth.admin.email,
    action:
      nextStatus === "completed" ? "claim.return_confirmed" : "claim.updated",
    entityType: "claim",
    entityId: id,
    summary:
      nextStatus === "completed"
        ? `Confirmed item return for claim ${existing.tracking_id}`
        : `Updated claim ${existing.tracking_id} status to ${nextStatus}`,
    metadata: {
      claim_tracking_id: existing.tracking_id,
      previous_status: existing.status,
      new_status: nextStatus,
      found_item_id: existing.found_item_id,
    },
  });

  return NextResponse.json({ claim: updatedClaim });
}
