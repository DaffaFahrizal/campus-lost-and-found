import { z } from "zod";
import {
  CLAIM_STATUSES,
  FLAG_REASONS,
  FLAG_STATUSES,
  FOUND_STATUSES,
  ITEM_CATEGORIES,
  LOST_STATUSES,
} from "@/types/database";

export function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

const cleanString = (min: number, max: number, label: string) =>
  z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(min, `${label} must be at least ${min} characters.`)
        .max(max, `${label} must be at most ${max} characters.`)
    );

const optionalCleanString = (max: number, label: string) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((val) => {
      if (!val) return null;
      const cleaned = sanitizeText(val);
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine((val) => val === null || val.length <= max, {
      message: `${label} must be at most ${max} characters.`,
    });

const pastOrTodayDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    // Allow up to +1 day buffer for timezone differences across users
    const maxAllowed = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return parsed <= maxAllowed;
  }, "Date cannot be in the future.");

export const lostReportSchema = z.object({
  itemName: cleanString(2, 120, "Item name"),
  category: z.enum(ITEM_CATEGORIES, {
    errorMap: () => ({ message: "Please select a valid category." }),
  }),
  publicDescription: cleanString(10, 1500, "Public description"),
  lostDate: pastOrTodayDateSchema,
  location: cleanString(2, 160, "Location"),
  reporterName: cleanString(2, 100, "Your name"),
  reporterEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(160),
  reporterPhone: optionalCleanString(32, "Phone number"),
  secretDetails: optionalCleanString(1000, "Secret identifying characteristics"),
  sensitiveSerialNumber: optionalCleanString(120, "Serial number"),
  privacyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message:
        "You must acknowledge the privacy warning before publishing your report.",
    }),
  }),
});

export const foundItemSchema = z.object({
  itemName: cleanString(2, 120, "Item name"),
  category: z.enum(ITEM_CATEGORIES, {
    errorMap: () => ({ message: "Please select a valid category." }),
  }),
  publicDescription: cleanString(10, 1500, "Public description"),
  foundDate: pastOrTodayDateSchema,
  location: cleanString(2, 160, "Location"),
  finderName: cleanString(2, 100, "Your name"),
  finderEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(160),
  finderPhone: optionalCleanString(32, "Phone number"),
  dropoffLocation: optionalCleanString(160, "Drop-off location"),
  secretDetails: optionalCleanString(1000, "Secret identifying characteristics"),
  sensitiveSerialNumber: optionalCleanString(120, "Serial number"),
  privacyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message:
        "You must acknowledge the privacy warning before publishing your report.",
    }),
  }),
});

export const claimSchema = z.object({
  foundItemId: z.string().uuid("Invalid found item identifier."),
  claimantName: cleanString(2, 100, "Your name"),
  claimantEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(160),
  claimantPhone: optionalCleanString(32, "Phone number"),
  ownershipProof: cleanString(15, 2000, "Ownership proof"),
});

export const flagSchema = z.object({
  listingType: z.enum(["lost", "found"]),
  listingId: z.string().uuid("Invalid listing identifier."),
  reason: z.enum(FLAG_REASONS, {
    errorMap: () => ({ message: "Please select a valid report reason." }),
  }),
  details: optionalCleanString(800, "Additional details"),
  captchaToken: z.string().optional().default(""),
  challengeToken: z.string().optional().default(""),
  website: z.string().optional().default(""),
});

export const adminEditLostSchema = z.object({
  item_name: cleanString(2, 120, "Item name").optional(),
  category: z.enum(ITEM_CATEGORIES).optional(),
  public_description: cleanString(10, 1500, "Public description").optional(),
  lost_date: pastOrTodayDateSchema.optional(),
  location: cleanString(2, 160, "Location").optional(),
  status: z.enum(LOST_STATUSES).optional(),
  is_hidden: z.boolean().optional(),
  admin_notes: optionalCleanString(2000, "Admin notes"),
});

export const adminEditFoundSchema = z.object({
  item_name: cleanString(2, 120, "Item name").optional(),
  category: z.enum(ITEM_CATEGORIES).optional(),
  public_description: cleanString(10, 1500, "Public description").optional(),
  found_date: pastOrTodayDateSchema.optional(),
  location: cleanString(2, 160, "Location").optional(),
  status: z.enum(FOUND_STATUSES).optional(),
  is_hidden: z.boolean().optional(),
  admin_notes: optionalCleanString(2000, "Admin notes"),
});

export const adminClaimUpdateSchema = z.object({
  status: z.enum(CLAIM_STATUSES),
  admin_notes: optionalCleanString(2000, "Admin notes"),
});

export const adminFlagUpdateSchema = z.object({
  status: z.enum(FLAG_STATUSES),
  admin_notes: optionalCleanString(2000, "Admin notes"),
  listingAction: z.enum(["none", "hide", "unhide", "archive", "delete"]).optional(),
});
