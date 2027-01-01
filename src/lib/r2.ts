import crypto from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const ALLOWED_R2_FOLDERS = new Set([
  "products",
  "banners",
  "categories",
  "avatars",
  "receipts",
  "resale",
  "auctions",
  "videos",
  "requests",
  "general",
]);

export const ALLOWED_R2_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/pdf": "pdf",
};

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

interface R2Config {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __yuyuR2Client: { client: S3Client; fingerprint: string } | undefined;
}

export function getR2Config(): R2Config {
  const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
  const explicitEndpoint = (process.env.R2_ENDPOINT || "").trim();
  const endpoint =
    explicitEndpoint ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucketName = (process.env.R2_BUCKET_NAME || "yuyushop").trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(
    cfg.endpoint && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucketName
  );
}

export function getR2Client(): S3Client {
  const cfg = getR2Config();
  if (!isR2Configured()) {
    throw new Error(
      "Cloudflare R2 sozlanmagan. R2_ACCOUNT_ID (yoki R2_ENDPOINT), R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY va R2_BUCKET_NAME muhit o'zgaruvchilarini kiriting."
    );
  }

  const fingerprint = `${cfg.endpoint}|${cfg.accessKeyId}|${cfg.bucketName}`;
  if (globalThis.__yuyuR2Client?.fingerprint === fingerprint) {
    return globalThis.__yuyuR2Client.client;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });

  globalThis.__yuyuR2Client = { client, fingerprint };
  return client;
}

export function sanitizeR2Folder(raw?: string): string {
  const clean = String(raw || "general")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return ALLOWED_R2_FOLDERS.has(clean) ? clean : "general";
}

export function validateR2Key(rawKey: string): string | null {
  const key = String(rawKey || "").trim().replace(/^\/+/, "");
  if (!key || key.length > 512) return null;
  if (key.includes("..") || key.includes("\\") || key.includes("\0")) return null;
  const segments = key.split("/");
  if (segments.length === 1) {
    // Safe top-level object key (e.g. from /api/upload: "1730000000000-photo.jpg")
    const file = segments[0];
    if (!file || file.startsWith(".") || !/^[a-zA-Z0-9._-]+$/.test(file)) {
      return null;
    }
    return key;
  }
  if (!ALLOWED_R2_FOLDERS.has(segments[0])) {
    return null;
  }
  if (segments.some((s) => !s || s.startsWith(".") || !/^[a-zA-Z0-9._-]+$/.test(s))) {
    return null;
  }
  return key;
}

export function buildR2ObjectKey(
  folder: string,
  contentType: string,
  originalFilename?: string
): string {
  const safeFolder = sanitizeR2Folder(folder);
  const ext = ALLOWED_R2_MIME_TYPES[contentType.toLowerCase()] || "bin";
  const baseName = String(originalFilename || "")
    .replace(/\.[^/.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);

  const uniquePart = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
  const filePart = baseName ? `${baseName}-${uniquePart}.${ext}` : `${uniquePart}.${ext}`;
  return `${safeFolder}/${filePart}`;
}

export function buildR2PublicUrl(key: string): string {
  const cfg = getR2Config();
  if (cfg.publicUrl) {
    return `${cfg.publicUrl}/${key}`;
  }
  return `/api/r2/media/${key}`;
}

export function getMaxSizeForMime(contentType: string): number {
  return contentType.toLowerCase().startsWith("video/")
    ? MAX_VIDEO_BYTES
    : MAX_IMAGE_BYTES;
}

export async function uploadToR2(params: {
  buffer: Buffer | Uint8Array;
  contentType: string;
  folder?: string;
  filename?: string;
}): Promise<{
  key: string;
  url: string;
  contentType: string;
  size: number;
}> {
  const contentType = params.contentType.toLowerCase().trim();
  if (!ALLOWED_R2_MIME_TYPES[contentType]) {
    throw new Error(`Qo'llab-quvvatlanmaydigan fayl turi: ${contentType}`);
  }

  const maxBytes = getMaxSizeForMime(contentType);
  if (params.buffer.byteLength <= 0) {
    throw new Error("Bo'sh fayl yuklab bo'lmaydi");
  }
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(
      `Fayl hajmi ruxsat etilgan limitdan katta (maksimal ${Math.round(maxBytes / (1024 * 1024))} MB)`
    );
  }

  const cfg = getR2Config();
  const client = getR2Client();
  const key = buildR2ObjectKey(params.folder || "general", contentType, params.filename);

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
      Body: params.buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return {
    key,
    url: buildR2PublicUrl(key),
    contentType,
    size: params.buffer.byteLength,
  };
}

export async function createR2PresignedUploadUrl(params: {
  contentType: string;
  folder?: string;
  filename?: string;
  expiresIn?: number;
}): Promise<{
  uploadUrl: string;
  key: string;
  publicUrl: string;
  contentType: string;
  expiresIn: number;
}> {
  const contentType = params.contentType.toLowerCase().trim();
  if (!ALLOWED_R2_MIME_TYPES[contentType]) {
    throw new Error(`Qo'llab-quvvatlanmaydigan fayl turi: ${contentType}`);
  }

  const cfg = getR2Config();
  const client = getR2Client();
  const key = buildR2ObjectKey(params.folder || "general", contentType, params.filename);
  const expiresIn = Math.min(900, Math.max(60, Number(params.expiresIn) || 300));

  const command = new PutObjectCommand({
    Bucket: cfg.bucketName,
    Key: key,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });

  return {
    uploadUrl,
    key,
    publicUrl: buildR2PublicUrl(key),
    contentType,
    expiresIn,
  };
}

export async function getObjectFromR2(rawKey: string) {
  const key = validateR2Key(rawKey);
  if (!key) {
    throw new Error("Noto'g'ri media kaliti");
  }
  const cfg = getR2Config();
  const client = getR2Client();

  return client.send(
    new GetObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
    })
  );
}

export async function deleteFromR2(rawKey: string): Promise<void> {
  const key = validateR2Key(rawKey);
  if (!key) {
    throw new Error("Noto'g'ri media kaliti");
  }
  const cfg = getR2Config();
  const client = getR2Client();

  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
    })
  );
}

export async function objectExistsInR2(rawKey: string): Promise<boolean> {
  const key = validateR2Key(rawKey);
  if (!key || !isR2Configured()) return false;
  try {
    const cfg = getR2Config();
    const client = getR2Client();
    await client.send(
      new HeadObjectCommand({
        Bucket: cfg.bucketName,
        Key: key,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export async function uploadDeterministicToR2(params: {
  key: string;
  buffer: Buffer | Uint8Array;
  contentType: string;
  skipIfExists?: boolean;
}): Promise<{
  key: string;
  url: string;
  skipped: boolean;
  size: number;
}> {
  const validKey = validateR2Key(params.key);
  if (!validKey) {
    throw new Error(`Yaroqsiz R2 kaliti: ${params.key}`);
  }
  const contentType = params.contentType.toLowerCase().trim();
  if (!ALLOWED_R2_MIME_TYPES[contentType]) {
    throw new Error(`Qo'llab-quvvatlanmaydigan fayl turi: ${contentType}`);
  }

  if (params.skipIfExists !== false && (await objectExistsInR2(validKey))) {
    return {
      key: validKey,
      url: buildR2PublicUrl(validKey),
      skipped: true,
      size: params.buffer.byteLength,
    };
  }

  const cfg = getR2Config();
  const client = getR2Client();
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: validKey,
      Body: params.buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return {
    key: validKey,
    url: buildR2PublicUrl(validKey),
    skipped: false,
    size: params.buffer.byteLength,
  };
}

/**
 * Compresses any raw image buffer (JPEG/PNG/WebP/AVIF) to lightweight WebP
 * (max width 1200px, quality ~80) using sharp. Leaves GIFs and non-images untouched.
 */
export async function compressImageBufferToWebp(
  inputBuffer: Buffer,
  mimeType: string,
  maxWidth = 1200,
  quality = 80
): Promise<{ buffer: Buffer; contentType: string; ext: string }> {
  const cleanMime = mimeType.toLowerCase().trim();
  if (!cleanMime.startsWith("image/") || cleanMime === "image/gif" || cleanMime === "image/svg+xml") {
    return {
      buffer: inputBuffer,
      contentType: cleanMime,
      ext: ALLOWED_R2_MIME_TYPES[cleanMime] || "bin",
    };
  }

  try {
    const sharpModule = (await import("sharp")).default;
    // Skip expensive re-encoding if client already sent a compact WebP within target bounds
    if (cleanMime === "image/webp" && inputBuffer.byteLength <= 220 * 1024) {
      const meta = await sharpModule(inputBuffer).metadata().catch(() => null);
      if (meta?.width && meta.width <= maxWidth) {
        return {
          buffer: inputBuffer,
          contentType: "image/webp",
          ext: "webp",
        };
      }
    }

    const webpBuffer = await sharpModule(inputBuffer)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();

    return {
      buffer: webpBuffer,
      contentType: "image/webp",
      ext: "webp",
    };
  } catch {
    return {
      buffer: inputBuffer,
      contentType: cleanMime,
      ext: ALLOWED_R2_MIME_TYPES[cleanMime] || "jpg",
    };
  }
}

/**
 * Automatically converts any incoming Base64 Data URI (`data:image/...;base64,...`)
 * into a clean, WebP-compressed Cloudflare R2 public URL when R2 is configured,
 * ensuring no raw Base64 strings are ever persisted into MongoDB documents.
 */
export async function ensureR2UrlFromDataUri(
  rawUrl: string,
  folder = "products",
  slugHint = "media"
): Promise<string> {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed.startsWith("data:") || !isR2Configured()) {
    return trimmed;
  }

  const match = /^data:([a-z0-9/+.-]+);base64,(.+)$/is.exec(trimmed);
  if (!match) return trimmed;

  const mimeType = match[1].toLowerCase().trim();
  if (!ALLOWED_R2_MIME_TYPES[mimeType]) return trimmed;

  const rawBuffer = Buffer.from(match[2], "base64");
  if (rawBuffer.byteLength <= 0) return trimmed;

  const compressed = await compressImageBufferToWebp(rawBuffer, mimeType, 1200, 80);

  const safeFolder = sanitizeR2Folder(folder);
  const safeSlug = String(slugHint || "media")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  const hash = crypto.createHash("sha256").update(rawBuffer).digest("hex").slice(0, 16);
  const key = `${safeFolder}/${safeSlug || "item"}-${hash}.${compressed.ext}`;

  const res = await uploadDeterministicToR2({
    key,
    buffer: compressed.buffer,
    contentType: compressed.contentType,
    skipIfExists: true,
  });
  return res.url;
}

