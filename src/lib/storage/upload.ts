import type { SupabaseClient } from "@supabase/supabase-js";

export const PUBLIC_IMAGES_BUCKET = "public-item-images";
export const PRIVATE_EVIDENCE_BUCKET = "private-evidence";

export async function uploadValidatedFile(
  supabaseAdmin: SupabaseClient,
  bucket: typeof PUBLIC_IMAGES_BUCKET | typeof PRIVATE_EVIDENCE_BUCKET,
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<{ publicUrl: string | null }> {
  const { error } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  if (bucket === PUBLIC_IMAGES_BUCKET) {
    const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(storagePath);
    return { publicUrl: data.publicUrl };
  }

  return { publicUrl: null };
}

export async function deleteStorageFile(
  supabaseAdmin: SupabaseClient,
  bucket: typeof PUBLIC_IMAGES_BUCKET | typeof PRIVATE_EVIDENCE_BUCKET,
  storagePath: string | null | undefined
): Promise<void> {
  if (!storagePath) return;
  const { error } = await supabaseAdmin.storage.from(bucket).remove([storagePath]);
  if (error) {
    console.error(`[storage] Failed to remove ${bucket}/${storagePath}:`, error.message);
  }
}

export async function createEvidenceSignedUrl(
  supabaseAdmin: SupabaseClient,
  storagePath: string,
  expiresInSeconds = 60
): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from(PRIVATE_EVIDENCE_BUCKET)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Failed to generate signed evidence URL.");
  }

  return data.signedUrl;
}
