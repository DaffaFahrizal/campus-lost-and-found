import { customAlphabet } from "nanoid";

// Excludes visually ambiguous characters (0/O, 1/I/L) while retaining ~82 bits of entropy.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const ID_LENGTH = 16;
const generateNano = customAlphabet(ALPHABET, ID_LENGTH);

export type TrackingPrefix = "LST" | "FND" | "CLM";

export function generateTrackingId(prefix: TrackingPrefix): string {
  return `${prefix}-${generateNano()}`;
}

export function detectTrackingPrefix(trackingId: string): TrackingPrefix | null {
  const normalized = trackingId.trim().toUpperCase();
  if (/^LST-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8,32}$/.test(normalized)) {
    return "LST";
  }
  if (/^FND-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8,32}$/.test(normalized)) {
    return "FND";
  }
  if (/^CLM-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8,32}$/.test(normalized)) {
    return "CLM";
  }
  return null;
}
