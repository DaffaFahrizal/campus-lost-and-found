import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { verifyCaptchaToken } from "@/lib/security/captcha";
import {
  computeContentFingerprint,
  hasRecentDuplicate,
} from "@/lib/security/duplicate-check";
import { validateUploadedFile } from "@/lib/security/file-validation";
import {
  checkRateLimit,
  getClientIp,
  hashIp,
} from "@/lib/security/rate-limit";
import { generateTrackingId } from "@/lib/security/tracking-id";
import {
  deleteStorageFile,
  PUBLIC_IMAGES_BUCKET,
  uploadValidatedFile,
} from "@/lib/storage/upload";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { foundItemSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet. Please set Supabase environment variables." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const ipHash = hashIp(ip);

  const rate = await checkRateLimit(`report:found:${ipHash}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many found item submissions from your connection. Please wait a few minutes and try again.",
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

  const parsed = foundItemSchema.safeParse({
    itemName: formData.get("itemName"),
    category: formData.get("category"),
    publicDescription: formData.get("publicDescription"),
    foundDate: formData.get("foundDate"),
    location: formData.get("location"),
    finderName: formData.get("finderName"),
    finderEmail: formData.get("finderEmail"),
    finderPhone: formData.get("finderPhone")?.toString() || undefined,
    dropoffLocation: formData.get("dropoffLocation")?.toString() || undefined,
    secretDetails: formData.get("secretDetails")?.toString() || undefined,
    sensitiveSerialNumber:
      formData.get("sensitiveSerialNumber")?.toString() || undefined,
    privacyAcknowledged: formData.get("privacyAcknowledged") === "true",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please verify all required fields.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabaseAdmin = createServiceRoleClient();

  const fingerprint = computeContentFingerprint({
    itemName: input.itemName,
    category: input.category,
    location: input.location,
    date: input.foundDate,
  });

  const duplicate = await hasRecentDuplicate(
    supabaseAdmin,
    "found",
    fingerprint
  );
  if (duplicate) {
    return NextResponse.json(
      {
        error:
          "A matching found item listing for this item, location, and date was already published recently.",
      },
      { status: 409 }
    );
  }

  let imagePath: string | null = null;
  let imageUrl: string | null = null;

  const photoEntry = formData.get("photo");
  if (photoEntry instanceof File && photoEntry.size > 0) {
    const validated = await validateUploadedFile(
      photoEntry,
      "public-image",
      "found"
    );
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    try {
      const uploaded = await uploadValidatedFile(
        supabaseAdmin,
        PUBLIC_IMAGES_BUCKET,
        validated.storagePath,
        validated.buffer,
        validated.detectedMime
      );
      imagePath = validated.storagePath;
      imageUrl = uploaded.publicUrl;
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to store uploaded photograph.",
        },
        { status: 500 }
      );
    }
  }

  const trackingId = generateTrackingId("FND");
  const nowIso = new Date().toISOString();

  // Instant Publication: insert immediately with status='available', is_hidden=false, published_at=now
  const { data: publicListing, error: publicError } = await supabaseAdmin
    .from("found_items")
    .insert({
      tracking_id: trackingId,
      item_name: input.itemName,
      category: input.category,
      public_description: input.publicDescription,
      found_date: input.foundDate,
      location: input.location,
      image_path: imagePath,
      image_url: imageUrl,
      status: "available",
      is_hidden: false,
      published_at: nowIso,
    })
    .select(
      "id, tracking_id, item_name, category, public_description, found_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
    )
    .single();

  if (publicError || !publicListing) {
    await deleteStorageFile(supabaseAdmin, PUBLIC_IMAGES_BUCKET, imagePath);
    return NextResponse.json(
      { error: "Failed to publish found item report." },
      { status: 500 }
    );
  }

  const { error: privateError } = await supabaseAdmin
    .from("found_item_private")
    .insert({
      item_id: publicListing.id,
      finder_name: input.finderName,
      finder_email: input.finderEmail,
      finder_phone: input.finderPhone,
      dropoff_location: input.dropoffLocation,
      secret_details: input.secretDetails,
      sensitive_serial_number: input.sensitiveSerialNumber,
      content_fingerprint: fingerprint,
      submitter_ip_hash: ipHash,
    });

  if (privateError) {
    await supabaseAdmin.from("found_items").delete().eq("id", publicListing.id);
    await deleteStorageFile(supabaseAdmin, PUBLIC_IMAGES_BUCKET, imagePath);
    return NextResponse.json(
      { error: "Failed to save private finder details." },
      { status: 500 }
    );
  }

  await logActivity(supabaseAdmin, {
    actorType: "public",
    action: "found_item.published",
    entityType: "found_item",
    entityId: publicListing.id,
    summary: `Instantly published found item "${input.itemName}" (${trackingId})`,
    metadata: {
      tracking_id: trackingId,
      category: input.category,
      has_photo: Boolean(imagePath),
    },
  });

  return NextResponse.json(
    {
      trackingId,
      listing: publicListing,
    },
    { status: 201 }
  );
}
