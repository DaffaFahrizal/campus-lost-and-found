import { NextResponse } from "next/server";
import { getClientCaptchaConfig } from "@/lib/security/captcha";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getClientCaptchaConfig();
  return NextResponse.json(config, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
