import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adminEditFoundSchema,
  adminEditLostSchema,
  claimSchema,
  flagSchema,
  foundItemSchema,
  lostReportSchema,
} from "@/lib/validation/schemas";

describe("validation schemas", () => {
  const today = new Date().toISOString().slice(0, 10);

  it("validates lostReportSchema and requires privacyAcknowledged", () => {
    const valid = lostReportSchema.safeParse({
      itemName: "Silver Laptop",
      category: "electronics",
      publicDescription: "14 inch silver laptop in dark sleeve",
      lostDate: today,
      location: "Engineering Hall Room 201",
      reporterName: "Alice Student",
      reporterEmail: "alice@campus.edu",
      privacyAcknowledged: true,
    });
    assert.equal(valid.success, true);

    const missingAck = lostReportSchema.safeParse({
      itemName: "Silver Laptop",
      category: "electronics",
      publicDescription: "14 inch silver laptop in dark sleeve",
      lostDate: today,
      location: "Engineering Hall Room 201",
      reporterName: "Alice Student",
      reporterEmail: "alice@campus.edu",
      privacyAcknowledged: false,
    });
    assert.equal(missingAck.success, false);
  });

  it("rejects future dates on foundItemSchema", () => {
    const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const res = foundItemSchema.safeParse({
      itemName: "Black Umbrella",
      category: "other",
      publicDescription: "Compact black umbrella left near entrance",
      foundDate: future,
      location: "Library Entrance",
      finderName: "Bob",
      finderEmail: "bob@campus.edu",
      privacyAcknowledged: true,
    });
    assert.equal(res.success, false);
  });

  it("rejects obsolete publication approval statuses on admin edit schemas", () => {
    assert.equal(
      adminEditLostSchema.safeParse({ status: "pending_review" }).success,
      false
    );
    assert.equal(
      adminEditLostSchema.safeParse({ status: "approved" }).success,
      false
    );
    assert.equal(
      adminEditLostSchema.safeParse({ status: "active" }).success,
      true
    );

    assert.equal(
      adminEditFoundSchema.safeParse({ status: "pending" }).success,
      false
    );
    assert.equal(
      adminEditFoundSchema.safeParse({ status: "rejected" }).success,
      false
    );
    assert.equal(
      adminEditFoundSchema.safeParse({ status: "available" }).success,
      true
    );
  });

  it("validates claimSchema and flagSchema", () => {
    const claimRes = claimSchema.safeParse({
      foundItemId: "11111111-1111-4111-8111-111111111111",
      claimantName: "Chris",
      claimantEmail: "chris@campus.edu",
      ownershipProof: "Has a blue sticker on the bottom corner and initials CW.",
    });
    assert.equal(claimRes.success, true);

    const flagRes = flagSchema.safeParse({
      listingType: "found",
      listingId: "11111111-1111-4111-8111-111111111111",
      reason: "sensitive_info",
      details: "Photo accidentally shows student ID barcode",
    });
    assert.equal(flagRes.success, true);
  });
});
