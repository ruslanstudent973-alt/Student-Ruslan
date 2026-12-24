import { NextRequest, NextResponse } from "next/server";
import { enforceApiSecurity } from "@/lib/securityEngine";
import { compressImageBufferToWebp, isR2Configured, uploadToR2 } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB

/**
 * Customer-facing image uploader for photo reviews and live order chat attachments.
 * Accepts image-only multipart uploads, compresses to WebP, and stores on Cloudflare R2
 * (or returns a compact WebP data URI fallback when R2 is not configured locally).
 */
export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    const userId = (request.headers.get("x-user-id") || "").trim();
    const adminToken = (request.headers.get("x-admin-device-token") || "").trim();
    if (!userId && !adminToken) {
      return NextResponse.json({ error: "Rasm yuklash uchun tizimga kiring" }, { status: 401 });
    }

    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json({ error: "multipart/form-data formati kutilmoqda" }, { status: 415 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Fayl topilmadi" }, { status: 400 });
    }

    const mime = (file.type || "").toLowerCase().trim();
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      return NextResponse.json({ error: "Faqat JPG, PNG, WebP yoki AVIF rasm yuklang" }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Rasm hajmi 6 MB dan oshmasligi kerak" }, { status: 400 });
    }

    const raw = Buffer.from(await file.arrayBuffer());
    const compressed = await compressImageBufferToWebp(raw, mime, 1080, 78);

    if (isR2Configured()) {
      const uploaded = await uploadToR2({
        buffer: compressed.buffer,
        contentType: compressed.contentType,
        folder: "general",
        filename: `ugc-${Date.now()}.${compressed.ext}`,
      });
      return NextResponse.json({ success: true, url: uploaded.url });
    }

    // Fallback: compact WebP data URI for environments without R2 credentials
    const small = await compressImageBufferToWebp(raw, mime, 720, 68);
    const dataUrl = `data:${small.contentType};base64,${small.buffer.toString("base64")}`;
    return NextResponse.json({ success: true, url: dataUrl });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Rasm yuklashda xatolik" }, { status: 500 });
  }
}
