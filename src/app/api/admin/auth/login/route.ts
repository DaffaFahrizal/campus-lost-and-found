import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit, getClientIp, hashIp } from "@/lib/security/rate-limit";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  createServiceRoleClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Supabase authentication is not configured." },
      { status: 503 }
    );
  }

  const ipHash = hashIp(getClientIp(request));
  const rate = await checkRateLimit(`admin:login:${ipHash}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide a valid email and password." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: "Invalid administrator credentials." },
      { status: 401 }
    );
  }

  const supabaseAdmin = createServiceRoleClient();
  const { data: adminRow } = await supabaseAdmin
    .from("admin_users")
    .select("user_id, email, full_name, role")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (!adminRow) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "This account does not have administrator privileges." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    admin: {
      userId: adminRow.user_id,
      email: adminRow.email,
      fullName: adminRow.full_name,
      role: adminRow.role,
    },
  });
}
