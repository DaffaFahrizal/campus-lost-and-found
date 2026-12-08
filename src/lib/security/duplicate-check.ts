import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface DuplicateFingerprintInput {
  itemName: string;
  category: string;
  location: string;
  date: string;
}

function normalizePart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function computeContentFingerprint(
  input: DuplicateFingerprintInput
): string {
  const canonical = [
    normalizePart(input.itemName),
    normalizePart(input.category),
    normalizePart(input.location),
    normalizePart(input.date),
  ].join("|");

  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export async function hasRecentDuplicate(
  supabaseAdmin: SupabaseClient,
  type: "lost" | "found",
  fingerprint: string
): Promise<boolean> {
  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  if (type === "lost") {
    const { data, error } = await supabaseAdmin
      .from("lost_report_private")
      .select("report_id, lost_reports!inner(status, is_hidden)")
      .eq("content_fingerprint", fingerprint)
      .gte("created_at", cutoffIso)
      .neq("lost_reports.status", "archived")
      .limit(1);

    if (error) {
      return false;
    }
    return (data?.length ?? 0) > 0;
  }

  const { data, error } = await supabaseAdmin
    .from("found_item_private")
    .select("item_id, found_items!inner(status, is_hidden)")
    .eq("content_fingerprint", fingerprint)
    .gte("created_at", cutoffIso)
    .neq("found_items.status", "archived")
    .limit(1);

  if (error) {
    return false;
  }
  return (data?.length ?? 0) > 0;
}
