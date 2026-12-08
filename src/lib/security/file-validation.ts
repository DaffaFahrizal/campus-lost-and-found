import { nanoid } from "nanoid";

export type UploadBucketKind = "public-image" | "private-evidence";

export const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PRIVATE_EVIDENCE_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export type ValidatedUploadResult =
  | {
      ok: true;
      buffer: Buffer;
      detectedMime: AllowedMimeType;
      extension: "jpg" | "png" | "webp" | "pdf";
      storagePath: string;
      sizeBytes: number;
    }
  | {
      ok: false;
      error: string;
    };

function detectMagicMime(bytes: Uint8Array): {
  mime: AllowedMimeType;
  ext: "jpg" | "png" | "webp" | "pdf";
} | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }

  // PDF: "%PDF-" (25 50 44 46 2D)
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return { mime: "application/pdf", ext: "pdf" };
  }

  return null;
}

function containsDangerousMarkup(bytes: Uint8Array): boolean {
  // Inspect leading header bytes for disguised SVG/HTML/script payloads
  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 512)))
    .toString("utf8")
    .trimStart()
    .toLowerCase();

  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<script")
  );
}

export async function validateUploadedFile(
  file: File,
  kind: UploadBucketKind,
  folderPrefix: string
): Promise<ValidatedUploadResult> {
  const maxBytes =
    kind === "public-image"
      ? MAX_PUBLIC_IMAGE_BYTES
      : MAX_PRIVATE_EVIDENCE_BYTES;

  if (!file || file.size === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `File exceeds the maximum allowed size of ${maxMb} MB.`,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);

  if (containsDangerousMarkup(bytes)) {
    return {
      ok: false,
      error: "SVG, HTML, and script payloads are not permitted.",
    };
  }

  const detected = detectMagicMime(bytes);
  if (!detected) {
    return {
      ok: false,
      error:
        kind === "public-image"
          ? "Invalid file signature. Only JPEG, PNG, and WebP photographs are allowed."
          : "Invalid file signature. Only JPEG, PNG, WebP, or PDF files are allowed.",
    };
  }

  if (kind === "public-image" && detected.mime === "application/pdf") {
    return {
      ok: false,
      error: "PDF files cannot be uploaded as public item photographs.",
    };
  }

  // Verify declared MIME type if present (reject obvious spoofing)
  const declaredType = (file.type || "").toLowerCase();
  if (declaredType && declaredType !== "application/octet-stream") {
    const normalizedDeclared =
      declaredType === "image/jpg" ? "image/jpeg" : declaredType;
    if (normalizedDeclared !== detected.mime) {
      return {
        ok: false,
        error: "File content does not match its declared MIME type.",
      };
    }
  }

  const sanitizedPrefix = folderPrefix.replace(/[^a-zA-Z0-9/_-]/g, "");
  const storagePath = `${sanitizedPrefix}/${nanoid(20)}.${detected.ext}`;

  return {
    ok: true,
    buffer: Buffer.from(arrayBuffer),
    detectedMime: detected.mime,
    extension: detected.ext,
    storagePath,
    sizeBytes: bytes.length,
  };
}
