import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { requireAdmin } from "@/lib/auth/admin";
import { createEvidenceSignedUrl } from "@/lib/storage/upload";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabaseAdmin = createServiceRoleClient();

  const { data: claim, error } = await supabaseAdmin
    .from("claims")
    .select("id, tracking_id, evidence_path")
    .eq("id", id)
    .maybeSingle();

  if (error || !claim) {
    return NextResponse.json({ error: "Claim not found." }, { status: 404 });
  }

  if (!claim.evidence_path) {
    return NextResponse.json(
      { error: "This claim has no uploaded evidence file." },
      { status: 404 }
    );
  }

  try {
    const signedUrl = await createEvidenceSignedUrl(
      supabaseAdmin,
      claim.evidence_path,
      60
    );

    await logActivity(supabaseAdmin, {
      actorType: "admin",
      actorId: auth.admin.userId,
      actorEmail: auth.admin.email,
      action: "claim.evidence_viewed",
      entityType: "claim",
      entityId: claim.id,
      summary: `Generated short-lived private evidence link for claim ${claim.tracking_id}`,
    });

    return NextResponse.json({ signedUrl, expiresInSeconds: 60 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate evidence URL.",
      },
      { status: 500 }
    );
  }
}
