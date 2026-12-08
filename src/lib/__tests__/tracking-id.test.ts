import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectTrackingPrefix,
  generateTrackingId,
} from "@/lib/security/tracking-id";

describe("tracking-id", () => {
  it("generates prefixed non-guessable tracking IDs", () => {
    const lostId = generateTrackingId("LST");
    const foundId = generateTrackingId("FND");
    const claimId = generateTrackingId("CLM");

    assert.match(lostId, /^LST-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/);
    assert.match(foundId, /^FND-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/);
    assert.match(claimId, /^CLM-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{16}$/);

    assert.equal(detectTrackingPrefix(lostId), "LST");
    assert.equal(detectTrackingPrefix(foundId.toLowerCase()), "FND");
    assert.equal(detectTrackingPrefix(claimId), "CLM");
  });

  it("produces unique IDs and rejects invalid formats", () => {
    const set = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      set.add(generateTrackingId("LST"));
    }
    assert.equal(set.size, 200);
    assert.equal(detectTrackingPrefix("BAD-12345678"), null);
    assert.equal(detectTrackingPrefix("LST-000"), null);
  });
});
