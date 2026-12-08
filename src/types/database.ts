export const ITEM_CATEGORIES = [
  "electronics",
  "ids_cards",
  "keys",
  "bags_wallets",
  "clothing",
  "books_stationery",
  "accessories",
  "other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  electronics: "Electronics",
  ids_cards: "IDs & Cards",
  keys: "Keys",
  bags_wallets: "Bags & Wallets",
  clothing: "Clothing",
  books_stationery: "Books & Stationery",
  accessories: "Accessories",
  other: "Other",
};

export const LOST_STATUSES = ["active", "resolved", "archived"] as const;
export type LostStatus = (typeof LOST_STATUSES)[number];

export const FOUND_STATUSES = [
  "available",
  "claimed",
  "returned",
  "archived",
] as const;
export type FoundStatus = (typeof FOUND_STATUSES)[number];

export const CLAIM_STATUSES = [
  "pending",
  "under_review",
  "approved",
  "rejected",
  "completed",
] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const FLAG_REASONS = [
  "suspicious",
  "misleading",
  "duplicate",
  "inappropriate",
  "sensitive_info",
  "other",
] as const;
export type FlagReason = (typeof FLAG_REASONS)[number];

export const FLAG_REASON_LABELS: Record<FlagReason, string> = {
  suspicious: "Suspicious or scam content",
  misleading: "Misleading or inaccurate information",
  duplicate: "Duplicate listing",
  inappropriate: "Inappropriate or offensive content",
  sensitive_info: "Contains personal or sensitive info",
  other: "Other issue",
};

export const FLAG_STATUSES = [
  "open",
  "reviewed",
  "dismissed",
  "action_taken",
] as const;
export type FlagStatus = (typeof FLAG_STATUSES)[number];

export interface PublicLostReport {
  id: string;
  tracking_id: string;
  item_name: string;
  category: ItemCategory;
  public_description: string;
  lost_date: string;
  location: string;
  image_path: string | null;
  image_url: string | null;
  status: LostStatus;
  is_hidden: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface LostReportPrivate {
  report_id: string;
  reporter_name: string;
  reporter_email: string;
  reporter_phone: string | null;
  secret_details: string | null;
  sensitive_serial_number: string | null;
  admin_notes: string | null;
  content_fingerprint: string;
  submitter_ip_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminLostReport extends PublicLostReport {
  private_details: LostReportPrivate | null;
}

export interface PublicFoundItem {
  id: string;
  tracking_id: string;
  item_name: string;
  category: ItemCategory;
  public_description: string;
  found_date: string;
  location: string;
  image_path: string | null;
  image_url: string | null;
  status: FoundStatus;
  is_hidden: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface FoundItemPrivate {
  item_id: string;
  finder_name: string;
  finder_email: string;
  finder_phone: string | null;
  dropoff_location: string | null;
  secret_details: string | null;
  sensitive_serial_number: string | null;
  admin_notes: string | null;
  content_fingerprint: string;
  submitter_ip_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminFoundItem extends PublicFoundItem {
  private_details: FoundItemPrivate | null;
}

export interface AdminClaim {
  id: string;
  tracking_id: string;
  found_item_id: string;
  claimant_name: string;
  claimant_email: string;
  claimant_phone: string | null;
  ownership_proof: string;
  evidence_path: string | null;
  status: ClaimStatus;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  returned_at: string | null;
  created_at: string;
  updated_at: string;
  found_item?: Pick<
    PublicFoundItem,
    "id" | "tracking_id" | "item_name" | "status" | "location" | "found_date" | "image_url"
  > | null;
}

export interface AdminListingFlag {
  id: string;
  listing_type: "lost" | "found";
  listing_id: string;
  reason: FlagReason;
  details: string | null;
  status: FlagStatus;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  listing_summary?: {
    id: string;
    tracking_id: string;
    item_name: string;
    status: string;
    is_hidden: boolean;
  } | null;
}

export interface ActivityLog {
  id: string;
  actor_type: "admin" | "system" | "public";
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: "lost_report" | "found_item" | "claim" | "listing_flag";
  entity_id: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TrackingResponse {
  kind: "lost" | "found" | "claim";
  tracking_id: string;
  status: string;
  is_hidden: boolean;
  item_name: string;
  category: ItemCategory | null;
  location: string | null;
  event_date: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  public_listing_id: string | null;
  public_listing_url: string | null;
  public_description: string | null;
  image_url: string | null;
  returned_at: string | null;
}
