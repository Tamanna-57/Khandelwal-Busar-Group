/**
 * What the admin panel accepts as an upload, and what it names it.
 * This site only needs pictures: photos, portraits and customer logos.
 */
import { randomUUID } from "node:crypto";

export const IMAGE_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export const MAX_IMAGE_BYTES = Number(process.env.MAX_IMAGE_MB || 8) * 1024 * 1024;

export const extensionList = () => Object.keys(IMAGE_TYPES).join(", ");

export function extensionOf(filename) {
  const dot = filename.lastIndexOf(".");
  return dot < 0 ? "" : filename.slice(dot).toLowerCase();
}

/**
 * The original name flattened to something URL-safe, paired with a short
 * random token so two uploads of "plant.jpg" never overwrite each other.
 * Null when the extension is not one we accept.
 */
export function safeName(original) {
  const ext = extensionOf(original);
  const contentType = IMAGE_TYPES[ext];
  if (!contentType) return null;
  const stem = original
    .slice(0, original.length - ext.length)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return {
    token: randomUUID().replace(/-/g, "").slice(0, 8),
    name: `${stem || "image"}${ext}`,
    contentType,
  };
}

/** The filename the file backend stores an upload under. */
export const flatName = (safe) => `${safe.token}-${safe.name}`;

/** A stored file name is exactly this shape; anything else is not ours to serve. */
export const isStoredName = (name) => /^[0-9a-f]{8}-[a-z0-9-]+\.[a-z0-9]+$/.test(name);
