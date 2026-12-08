import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { verifyCaptchaToken } from "@/lib/security/captcha";
import { validateUploadedFile } from "@/lib/security/file-validation";
import {
  checkRateLimit,
  getClientIp,
  hashIp,
} from "@/lib/security/rate-limit";
import { generateTrackingId } from "@/lib/security/tracking-id";
import {
  deleteStorageFile,
  PRIVATE_EVIDENCE_BUCKET,
  uploadValidatedFile,
} from "@/lib/storage/upload";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { claimSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const ipHash = hashIp(ip);

  const rate = await checkRateLimit(`claim:${ipHash}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many claim requests from your connection. Please try again later.",
      },
      { status: 429 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form submission." },
      { status: 400 }
    );
  }

  const captchaResult = await verifyCaptchaToken({
    token: String(formData.get("captchaToken") || ""),
    challengeToken: String(formData.get("challengeToken") || ""),
    honeypot: String(formData.get("website") || ""),
    remoteIp: ip,
  });

  if (!captchaResult.ok) {
    return NextResponse.json(
      { error: captchaResult.error || "Human verification failed." },
      { status: 400 }
    );
  }

  const parsed = claimSchema.safeParse({
    foundItemId: formData.get("foundItemId"),
    claimantName: formData.get("claimantName"),
    claimantEmail: formData.get("claimantEmail"),
    claimantPhone: formData.get("claimantPhone")?.toString() || undefined,
    ownershipProof: formData.get("ownershipProof"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Please complete all claim fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabaseAdmin = createServiceRoleClient();

  const { data: foundItem, error: itemError } = await supabaseAdmin
    .from("found_items")
    .select("id, tracking_id, item_name, status, is_hidden")
    .eq("id", input.foundItemId)
    .maybeSingle();

  if (itemError || !foundItem || foundItem.is_hidden) {
    return NextResponse.json(
      { error: "Found item listing could not be located." },
      { status: 404 }
    );
  }

  if (foundItem.status !== "available") {
    return NextResponse.json(
      {
        error: `This item is currently marked as "${foundItem.status}" and is not accepting new claims.`,
      },
      { status: 409 }
    );
  }

  let evidencePath: string | null = null;
  const evidenceEntry = formData.get("evidence");
  if (evidenceEntry instanceof File && evidenceEntry.size > 0) {
    const validated = await validateUploadedFile(
      evidenceEntry,
      "private-evidence",
      `claims/${foundItem.id}`
    );
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    try {
      await uploadValidatedFile(
        supabaseAdmin,
        PRIVATE_EVIDENCE_BUCKET,
        validated.storagePath,
        validated.buffer,
        validated.detectedMime
      );
      evidencePath = validated.storagePath;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to upload private claim evidence.",
        },
        { status: 500 }
      );
    }
  }

  const trackingId = generateTrackingId("CLM");

  const { data: claim, error: claimError } = await supabaseAdmin
    .from("claims")
    .insert({
      tracking_id: trackingId,
      found_item_id: foundItem.id,
      claimant_name: input.claimantName,
      claimant_email: input.claimantEmail,
      claimant_phone: input.claimantPhone,
      ownership_proof: input.ownershipProof,
      evidence_path: evidencePath,
      status: "pending",
    })
    .select("id, tracking_id, status, created_at")
    .single();

  if (claimError || !claim) {
    await deleteStorageFile(supabaseAdmin, PRIVATE_EVIDENCE_BUCKET, evidencePath);
    return NextResponse.json(
      { error: "Failed to submit claim." },
      { status: 500 }
    );
  }

  await logActivity(supabaseAdmin, {
    actorType: "public",
    action: "claim.submitted",
    entityType: "claim",
    entityId: claim.id,
    summary: `Submitted ownership claim ${trackingId} for "${foundItem.item_name}" (${foundItem.tracking_id})`,
    metadata: {
      claim_tracking_id: trackingId,
      found_item_id: foundItem.id,
      has_evidence: Boolean(evidencePath),
    },
  });

  return NextResponse.json(
    {
      trackingId: claim.tracking_id,
      status: claim.status,
    },
    { status: 201 }
  );
}
