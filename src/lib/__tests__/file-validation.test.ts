import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_PUBLIC_IMAGE_BYTES,
  validateUploadedFile,
} from "@/lib/security/file-validation";

function makeFile(bytes: number[], name: string, type: string): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

const VALID_JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1];
const VALID_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13];
const VALID_WEBP = [
  0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
];
const VALID_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0];

describe("validateUploadedFile", () => {
  it("accepts valid JPEG, PNG, and WebP for public-image", async () => {
    const jpeg = await validateUploadedFile(
      makeFile(VALID_JPEG, "photo.jpg", "image/jpeg"),
      "public-image",
      "lost"
    );
    assert.equal(jpeg.ok, true);
    if (jpeg.ok) {
      assert.equal(jpeg.detectedMime, "image/jpeg");
      assert.equal(jpeg.storagePath.startsWith("lost/"), true);
      assert.equal(jpeg.storagePath.endsWith(".jpg"), true);
    }

    const png = await validateUploadedFile(
      makeFile(VALID_PNG, "photo.png", "image/png"),
      "public-image",
      "found"
    );
    assert.equal(png.ok, true);

    const webp = await validateUploadedFile(
      makeFile(VALID_WEBP, "photo.webp", "image/webp"),
      "public-image",
      "found"
    );
    assert.equal(webp.ok, true);
  });

  it("blocks PDF uploads on public-image but allows them on private-evidence", async () => {
    const pubPdf = await validateUploadedFile(
      makeFile(VALID_PDF, "receipt.pdf", "application/pdf"),
      "public-image",
      "lost"
    );
    assert.equal(pubPdf.ok, false);

    const privPdf = await validateUploadedFile(
      makeFile(VALID_PDF, "receipt.pdf", "application/pdf"),
      "private-evidence",
      "claims/123"
    );
    assert.equal(privPdf.ok, true);
  });

  it("rejects spoofed MIME types and SVG/HTML payloads", async () => {
    const svgPayload = Array.from(
      Buffer.from(
        "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"
      )
    );
    const svg = await validateUploadedFile(
      makeFile(svgPayload, "evil.jpg", "image/jpeg"),
      "public-image",
      "lost"
    );
    assert.equal(svg.ok, false);

    const mismatch = await validateUploadedFile(
      makeFile(VALID_PNG, "fake.jpg", "image/jpeg"),
      "public-image",
      "lost"
    );
    assert.equal(mismatch.ok, false);
  });

  it("rejects oversized public images", async () => {
    const oversized = new Uint8Array(MAX_PUBLIC_IMAGE_BYTES + 1);
    oversized.set(VALID_JPEG, 0);
    const file = new File([oversized], "huge.jpg", { type: "image/jpeg" });
    const res = await validateUploadedFile(file, "public-image", "lost");
    assert.equal(res.ok, false);
  });
});
