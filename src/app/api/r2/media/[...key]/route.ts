import { NextRequest, NextResponse } from "next/server";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import {
  deleteFromR2,
  getObjectFromR2,
  isR2Configured,
  validateR2Key,
} from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CachedR2Entry {
  bytes: Uint8Array;
  contentType: string;
  etag: string;
}

const R2_CACHE_MAX_ENTRIES = 120;
const R2_CACHE_MAX_BYTES = 32 * 1024 * 1024;
const r2MemoryCache = new Map<string, CachedR2Entry>();
let r2MemoryCacheBytes = 0;
const r2InFlightMap = new Map<string, Promise<CachedR2Entry | null>>();

function getCachedR2(cacheKey: string): CachedR2Entry | undefined {
  const existing = r2MemoryCache.get(cacheKey);
  if (!existing) return undefined;
  r2MemoryCache.delete(cacheKey);
  r2MemoryCache.set(cacheKey, existing);
  return existing;
}

function setCachedR2(cacheKey: string, entry: CachedR2Entry): void {
  if (entry.bytes.byteLength > 4 * 1024 * 1024) return;
  const prev = r2MemoryCache.get(cacheKey);
  if (prev) {
    r2MemoryCacheBytes -= prev.bytes.byteLength;
    r2MemoryCache.delete(cacheKey);
  }
  while (
    r2MemoryCache.size >= R2_CACHE_MAX_ENTRIES ||
    r2MemoryCacheBytes + entry.bytes.byteLength > R2_CACHE_MAX_BYTES
  ) {
    const oldestKey = r2MemoryCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = r2MemoryCache.get(oldestKey);
    if (oldest) r2MemoryCacheBytes -= oldest.bytes.byteLength;
    r2MemoryCache.delete(oldestKey);
  }
  r2MemoryCache.set(cacheKey, entry);
  r2MemoryCacheBytes += entry.bytes.byteLength;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 sozlanmagan" },
        { status: 503 }
      );
    }

    const { key: keySegments } = await context.params;
    const key = validateR2Key(Array.isArray(keySegments) ? keySegments.join("/") : "");
    if (!key) {
      return NextResponse.json({ error: "Noto'g'ri fayl kaliti" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const rawW = Number(searchParams.get("w") || 0);
    const rawQ = Number(searchParams.get("q") || 0);
    const targetW =
      Number.isFinite(rawW) && rawW > 0
        ? Math.min(1600, Math.max(80, Math.round(rawW)))
        : 0;
    const targetQ =
      Number.isFinite(rawQ) && rawQ > 0
        ? Math.min(92, Math.max(40, Math.round(rawQ)))
        : 78;

    const variantSuffix = targetW > 0 ? `-w${targetW}-q${targetQ}` : "";
    const cacheKey = `${key}${variantSuffix}`;
    const clientEtag = request.headers.get("if-none-match");

    const memCached = getCachedR2(cacheKey);
    if (memCached) {
      if (clientEtag && clientEtag === memCached.etag) {
        return new NextResponse(null, {
          status: 304,
          headers: {
            ETag: memCached.etag,
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      }
      return new NextResponse(Buffer.from(memCached.bytes), {
        status: 200,
        headers: {
          "Content-Type": memCached.contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
          ETag: memCached.etag,
        },
      });
    }

    let pending = r2InFlightMap.get(cacheKey);
    if (!pending) {
      pending = (async (): Promise<CachedR2Entry | null> => {
        try {
          const object = await getObjectFromR2(key);
          if (!object.Body) return null;

          const baseEtag = object.ETag ? object.ETag.replace(/^"|"$/g, "") : key;
          const finalEtag = `"${baseEtag}${variantSuffix}"`;
          const rawBytes = await object.Body.transformToByteArray();
          const contentType = (object.ContentType || "application/octet-stream").toLowerCase();
          let finalBytes: Uint8Array = new Uint8Array(rawBytes);
          let finalContentType = contentType;

          const isResizableImage =
            contentType.startsWith("image/") &&
            contentType !== "image/gif" &&
            contentType !== "image/svg+xml";

          if (isResizableImage && targetW > 0) {
            try {
              const sharpModule = (await import("sharp")).default;
              const resized = await sharpModule(Buffer.from(rawBytes))
                .rotate()
                .resize({ width: targetW, withoutEnlargement: true })
                .webp({ quality: targetQ })
                .toBuffer();
              finalBytes = new Uint8Array(resized);
              finalContentType = "image/webp";
            } catch {
              // Fallback to original bytes if sharp fails
            }
          }

          const entry: CachedR2Entry = {
            bytes: finalBytes,
            contentType: finalContentType,
            etag: finalEtag,
          };
          setCachedR2(cacheKey, entry);
          return entry;
        } finally {
          r2InFlightMap.delete(cacheKey);
        }
      })();
      r2InFlightMap.set(cacheKey, pending);
    }

    const entry = await pending;
    if (!entry) {
      return NextResponse.json({ error: "Fayl topilmadi" }, { status: 404 });
    }

    if (clientEtag && clientEtag === entry.etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: entry.etag,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    return new NextResponse(Buffer.from(entry.bytes), {
      status: 200,
      headers: {
        "Content-Type": entry.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        ETag: entry.etag,
      },
    });
  } catch (err: any) {
    const code = err?.$metadata?.httpStatusCode;
    if (code === 404 || err?.name === "NoSuchKey") {
      return NextResponse.json({ error: "Fayl topilmadi" }, { status: 404 });
    }
    return NextResponse.json(
      { error: err?.message || "Faylni o'qishda xatolik" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const adminDevice = await verifyNextAdminDevice(request);
    if (!adminDevice) {
      return NextResponse.json(
        { error: "Faylni o'chirish uchun admin ruxsati talab qilinadi" },
        { status: 403 }
      );
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 sozlanmagan" },
        { status: 503 }
      );
    }

    const { key: keySegments } = await context.params;
    const key = validateR2Key(Array.isArray(keySegments) ? keySegments.join("/") : "");
    if (!key) {
      return NextResponse.json({ error: "Noto'g'ri fayl kaliti" }, { status: 400 });
    }

    await deleteFromR2(key);
    return NextResponse.json({ success: true, deletedKey: key });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Faylni o'chirishda xatolik" },
      { status: 500 }
    );
  }
}
