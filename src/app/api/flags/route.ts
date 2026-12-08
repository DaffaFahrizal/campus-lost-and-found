import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity/logger";
import { verifyCaptchaToken } from "@/lib/security/captcha";
import {
  checkRateLimit,
  getClientIp,
  hashIp,
} from "@/lib/security/rate-limit";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { flagSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const ipHash = hashIp(ip);

  const rate = await checkRateLimit(`flag:${ipHash}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many report flags submitted. Please wait before trying again." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = flagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please select a valid reason for flagging.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const captchaResult = await verifyCaptchaToken({
    token: input.captchaToken,
    challengeToken: input.challengeToken,
    honeypot: input.website,
    remoteIp: ip,
  });

  if (!captchaResult.ok) {
    return NextResponse.json(
      { error: captchaResult.error || "Human verification failed." },
      { status: 400 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  const table = input.listingType === "lost" ? "lost_reports" : "found_items";

  const { data: target, error: targetError } = await supabaseAdmin
    .from(table)
    .select("id, tracking_id, item_name, is_hidden")
    .eq("id", input.listingId)
    .maybeSingle();

  if (targetError || !target || target.is_hidden) {
    return NextResponse.json(
      { error: "The target listing is no longer available." },
      { status: 404 }
    );
  }

  const { data: flag, error: flagError } = await supabaseAdmin
    .from("listing_flags")
    .insert({
      listing_type: input.listingType,
      listing_id: target.id,
      reason: input.reason,
      details: input.details,
      status: "open",
      reporter_ip_hash: ipHash,
    })
    .select("id, created_at")
    .single();

  if (flagError || !flag) {
    return NextResponse.json(
      { error: "Failed to record listing report." },
      { status: 500 }
    );
  }

  await logActivity(supabaseAdmin, {
    actorType: "public",
    action: "listing.flagged",
    entityType: "listing_flag",
    entityId: flag.id,
    summary: `Flagged ${input.listingType} listing "${target.item_name}" (${target.tracking_id}) for ${input.reason}`,
    metadata: {
      listing_type: input.listingType,
      listing_id: target.id,
      tracking_id: target.tracking_id,
      reason: input.reason,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      message: "Thank you. Administrators have been notified to review this listing.",
    },
    { status: 201 }
  );
}
