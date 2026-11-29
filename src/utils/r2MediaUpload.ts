'use client';

import { readStoredAdminDeviceToken } from './authHelpers';

export type R2UploadFolder =
  | 'products'
  | 'banners'
  | 'avatars'
  | 'receipts'
  | 'resale'
  | 'auctions'
  | 'videos'
  | 'requests'
  | 'general';

// Keep direct serverless uploads safely below Vercel's 4.5 MB request body ceiling
const PRESIGN_THRESHOLD_BYTES = 3.8 * 1024 * 1024;

let r2StatusCache: { configured: boolean; checkedAt: number } | null = null;
const R2_STATUS_TTL_MS = 60_000;

async function isR2AvailableOnServer(): Promise<boolean> {
  const now = Date.now();
  if (r2StatusCache && now - r2StatusCache.checkedAt < R2_STATUS_TTL_MS) {
    return r2StatusCache.configured;
  }
  try {
    const res = await fetch('/api/r2/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return false;
    const data = await res.json();
    const configured = Boolean(data?.configured);
    r2StatusCache = { configured, checkedAt: now };
    return configured;
  } catch {
    return false;
  }
}

export function readFileAsDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

export async function compressImageToBlobAndDataUrl(
  file: File,
  maxDim = 1000,
  quality = 0.78
): Promise<{ blob: Blob; dataUrl: string; mimeType: string }> {
  const originalDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || !file.type.startsWith('image/') || file.type === 'image/gif') {
    return { blob: file, dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () =>
      resolve({ blob: file, dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: file, dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Prefer modern WebP encoding (~75-78% quality, <150 KB at 1000px) with automatic JPEG fallback
        let targetMime = 'image/webp';
        let compressedDataUrl = canvas.toDataURL(targetMime, quality);
        if (!compressedDataUrl.startsWith('data:image/webp')) {
          targetMime = 'image/jpeg';
          compressedDataUrl = canvas.toDataURL(targetMime, quality);
        }

        if (compressedDataUrl.length >= originalDataUrl.length && file.size <= 150 * 1024) {
          resolve({ blob: file, dataUrl: originalDataUrl, mimeType: file.type || targetMime });
          return;
        }
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size > 0) {
              resolve({ blob, dataUrl: compressedDataUrl, mimeType: targetMime });
            } else {
              resolve({ blob: file, dataUrl: compressedDataUrl, mimeType: targetMime });
            }
          },
          targetMime,
          quality
        );
      } catch {
        resolve({ blob: file, dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
      }
    };
    img.src = originalDataUrl;
  });
}

/**
 * Smart media uploader for Next.js + Vercel + Cloudflare R2:
 * 1. Automatically resizes images to max 1000px and converts to WebP (quality ~0.78) so uploads stay under 150 KB.
 * 2. If Cloudflare R2 is configured on the server:
 *    - Files <= 3.8 MB upload via POST /api/r2/upload (FormData)
 *    - Larger files (e.g. videos) upload directly to R2 via POST /api/r2/presign + PUT
 * 3. If Cloudflare R2 is not configured yet (or unavailable), seamlessly falls back
 *    to a compressed Data URL so existing flows never break.
 */
export async function uploadMediaSmart(
  file: File,
  options: {
    folder: R2UploadFolder;
    maxDim?: number;
    quality?: number;
  }
): Promise<string> {
  const isImage = file.type.startsWith('image/');
  let uploadBlob: Blob = file;
  let uploadMime = file.type || (isImage ? 'image/webp' : 'application/octet-stream');
  let fallbackDataUrl: string | null = null;

  if (isImage) {
    const compressed = await compressImageToBlobAndDataUrl(
      file,
      options.maxDim ?? 1000,
      options.quality ?? 0.78
    );
    uploadBlob = compressed.blob;
    uploadMime = compressed.mimeType;
    fallbackDataUrl = compressed.dataUrl;
  }

  const r2Ready = await isR2AvailableOnServer();
  if (r2Ready) {
    const adminToken = readStoredAdminDeviceToken();
    const authHeaders: Record<string, string> = { Accept: 'application/json' };
    if (adminToken) {
      authHeaders['x-admin-device-token'] = adminToken;
    }

    try {
      if (uploadBlob.size > PRESIGN_THRESHOLD_BYTES) {
        const presignRes = await fetch('/api/r2/presign', {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            folder: options.folder,
            contentType: uploadMime,
            filename: file.name,
          }),
        });
        if (presignRes.ok) {
          const presignData = await presignRes.json();
          if (presignData?.uploadUrl && presignData?.publicUrl) {
            const putRes = await fetch(presignData.uploadUrl, {
              method: 'PUT',
              headers: { 'Content-Type': uploadMime },
              body: uploadBlob,
            });
            if (putRes.ok) {
              return String(presignData.publicUrl);
            }
          }
        }
      } else {
        const formData = new FormData();
        formData.append('folder', options.folder);
        formData.append('file', uploadBlob, file.name || 'upload');

        const uploadRes = await fetch('/api/r2/upload', {
          method: 'POST',
          headers: authHeaders,
          body: formData,
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData?.url) {
            return String(uploadData.url);
          }
        }
      }
    } catch {
      // Fall through cleanly to local compressed Data URL fallback
    }
  }

  if (fallbackDataUrl) {
    return fallbackDataUrl;
  }
  return readFileAsDataUrl(uploadBlob);
}

async function computeLightweightHash(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .slice(0, 12)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fall back to deterministic hash below
    }
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function prepareCompactImageForAi(
  source: File | string,
  maxDim = 384,
  quality = 0.55
): Promise<{ dataUrl: string; hash: string }> {
  const { img, cleanup } = await new Promise<{ img: HTMLImageElement; cleanup: () => void }>(
    (resolve, reject) => {
      const image = new Image();
      let objectUrl: string | null = null;
      const cleanupFn = () => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
      };
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve({ img: image, cleanup: cleanupFn });
      image.onerror = () => {
        cleanupFn();
        reject(new Error("Rasmni o'qib bo'lmadi"));
      };
      if (typeof source === 'string') {
        image.src = source;
      } else {
        objectUrl = URL.createObjectURL(source);
        image.src = objectUrl;
      }
    }
  );

  try {
    const naturalW = img.naturalWidth || img.width || maxDim;
    const naturalH = img.naturalHeight || img.height || maxDim;
    const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
    const targetW = Math.max(1, Math.round(naturalW * scale));
    const targetH = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context unavailable');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    const hash = await computeLightweightHash(dataUrl);
    return { dataUrl, hash };
  } finally {
    cleanup();
  }
}

