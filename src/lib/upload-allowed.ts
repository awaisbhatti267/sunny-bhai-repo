/** Shared upload MIME / extension rules for employee docs & /api/upload. */

/** Raster images safe for inline display (no SVG — XSS risk if rendered). */
export const SAFE_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/heic",
  "image/heif",
  "image/tiff",
  "image/x-icon",
] as const;

/** General image MIMEs (documents may still allow SVG; avatars must not). */
export const IMAGE_MIME_TYPES = [
  ...SAFE_IMAGE_MIME_TYPES,
  "image/svg+xml",
] as const;

export const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword", // .doc
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.ms-word",
  "application/vnd.oasis.opendocument.text", // .odt
] as const;

/** Avatar / CNIC — raster images only (SVG blocked for XSS). */
export const AVATAR_ALLOWED_MIMES = [...SAFE_IMAGE_MIME_TYPES];

const SAFE_IMAGE_EXTS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "heic",
  "heif",
  "tif",
  "tiff",
  "ico",
]);

/** Documents bucket — images + PDF + Word */
export const DOCUMENTS_ALLOWED_MIMES = [
  ...IMAGE_MIME_TYPES,
  ...DOCUMENT_MIME_TYPES,
];

const IMAGE_EXTS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "svg",
  "heic",
  "heif",
  "tif",
  "tiff",
  "ico",
]);

const DOC_EXTS = new Set(["pdf", "doc", "docx", "odt"]);

export function fileExt(name: string): string {
  return name.split(".").pop()?.toLowerCase() || "";
}

export function isAllowedDocumentFile(file: {
  type: string;
  name: string;
}): boolean {
  const mime = (file.type || "").toLowerCase();
  const ext = fileExt(file.name);

  if (mime.startsWith("image/")) return true;
  if ((DOCUMENTS_ALLOWED_MIMES as readonly string[]).includes(mime)) {
    return true;
  }
  // Browsers sometimes send empty MIME — fall back to extension
  if (!mime || mime === "application/octet-stream") {
    return IMAGE_EXTS.has(ext) || DOC_EXTS.has(ext);
  }
  return false;
}

export function isAllowedImageFile(file: {
  type: string;
  name: string;
}): boolean {
  const mime = (file.type || "").toLowerCase();
  const ext = fileExt(file.name);
  if (mime.startsWith("image/")) return true;
  if ((IMAGE_MIME_TYPES as readonly string[]).includes(mime)) return true;
  if (!mime || mime === "application/octet-stream") {
    return IMAGE_EXTS.has(ext);
  }
  return false;
}

/** Avatars / CNIC: raster only — never SVG. */
export function isAllowedAvatarFile(file: {
  type: string;
  name: string;
}): boolean {
  const mime = (file.type || "").toLowerCase();
  const ext = fileExt(file.name);
  if (mime === "image/svg+xml" || ext === "svg") return false;
  if ((AVATAR_ALLOWED_MIMES as readonly string[]).includes(mime)) return true;
  if (!mime || mime === "application/octet-stream") {
    return SAFE_IMAGE_EXTS.has(ext);
  }
  // Reject generic image/* that is not in the allow-list (blocks svg)
  return false;
}

export const DOCUMENTS_ACCEPT =
  "image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const DOCUMENTS_UPLOAD_HINT =
  "PDF, Word (.doc/.docx), or any image";
