import { ListingsBoard } from "@/components/ListingsBoard";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicFoundItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FoundItemsPage() {
  const configured = isServiceRoleConfigured();
  let items: PublicFoundItem[] = [];

  if (configured) {
    const supabaseAdmin = createServiceRoleClient();
    const { data } = await supabaseAdmin
      .from("found_items")
      .select(
        "id, tracking_id, item_name, category, public_description, found_date, location, image_path, image_url, status, is_hidden, published_at, created_at, updated_at"
      )
      .eq("is_hidden", false)
      .neq("status", "archived")
      .order("published_at", { ascending: false })
      .limit(100);

    items = (data ?? []) as PublicFoundItem[];
  }

  return (
    <ListingsBoard kind="found" initialItems={items} configured={configured} />
  );
}
