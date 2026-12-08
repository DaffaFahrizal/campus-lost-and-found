import { ListingsBoard } from "@/components/ListingsBoard";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicLostReport } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LostItemsPage() {
  const configured = isServiceRoleConfigured();
  let items: PublicLostReport[] = [];

  if (configured) {
    const supabaseAdmin = createServiceRoleClient();
    const { data } = await supabaseAdmin
      .from("lost_reports")
      .select(
        "id, tracking_id, item_name, category, public_description, lost_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
      )
      .eq("is_hidden", false)
      .neq("status", "archived")
      .order("published_at", { ascending: false })
      .limit(100);

    items = (data ?? []) as PublicLostReport[];
  }

  return <ListingsBoard kind="lost" initialItems={items} configured={configured} />;
}
