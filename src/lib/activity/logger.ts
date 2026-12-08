import type { SupabaseClient } from "@supabase/supabase-js";

export interface ActivityLogEntry {
  actorType: "admin" | "system" | "public";
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: "lost_report" | "found_item" | "claim" | "listing_flag";
  entityId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity(
  supabaseAdmin: SupabaseClient,
  entry: ActivityLogEntry
): Promise<void> {
  const { error } = await supabaseAdmin.from("activity_logs").insert({
    actor_type: entry.actorType,
    actor_id: entry.actorId ?? null,
    actor_email: entry.actorEmail ?? null,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    summary: entry.summary,
    metadata: entry.metadata ?? {},
  });

  if (error) {
    console.error("[activity_logs] Failed to record activity:", error.message);
  }
}
