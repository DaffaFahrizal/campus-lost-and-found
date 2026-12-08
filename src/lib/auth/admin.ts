import { NextResponse } from "next/server";
import {
  createServiceRoleClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/supabase/config";

export interface AuthenticatedAdmin {
  userId: string;
  email: string;
  fullName: string | null;
  role: "admin" | "super_admin";
}

export async function getAuthenticatedAdmin(): Promise<AuthenticatedAdmin | null> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return null;
    }

    const adminClient = createServiceRoleClient();
    const { data: adminRow, error: adminError } = await adminClient
      .from("admin_users")
      .select("user_id, email, full_name, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError || !adminRow) {
      return null;
    }

    return {
      userId: adminRow.user_id,
      email: adminRow.email,
      fullName: adminRow.full_name,
      role: adminRow.role === "super_admin" ? "super_admin" : "admin",
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<
  | { ok: true; admin: AuthenticatedAdmin }
  | { ok: false; response: NextResponse }
> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Supabase authentication is not configured." },
        { status: 503 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const adminClient = createServiceRoleClient();
  const { data: adminRow, error: adminError } = await adminClient
    .from("admin_users")
    .select("user_id, email, full_name, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: administrator privileges required" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    admin: {
      userId: adminRow.user_id,
      email: adminRow.email,
      fullName: adminRow.full_name,
      role: adminRow.role === "super_admin" ? "super_admin" : "admin",
    },
  };
}
