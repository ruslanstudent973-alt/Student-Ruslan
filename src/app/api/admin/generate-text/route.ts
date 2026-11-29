import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CachedTextResult {
  name: string;
  description: string;
  category: string;
  model: string;
  createdAt: number;
}

const MAX_COMPACT_IMAGE_BYTES = 750 * 1024; // 750 KB cap (384x384 WebP/JPEG is typically 15-45 KB)
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_MEMORY_CACHE_ENTRIES = 200;

// Quota-friendly active free-tier Gemini models (strictly avoiding deprecated 2.0/1.5 models)
const LITE_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-3.1-flash-lite",
] as const;

const memoryCache = new Map<string, CachedTextResult>();

function getCandidateApiKeys(): string[] {
  const raw = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ]
    .map((k) => (k || "").trim())
    .filter(Boolean);
  return Array.from(new Set(raw));
}

function stripEmojis(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/gu,
      ""
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseCompactImageDataUrl(
  dataUrl: string
): { mimeType: string; data: string; byteSize: number } | null {
  const match = dataUrl
    .trim()
    .match(/^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const data = match[2].replace(/\s+/g, "");
  const byteSize = Math.floor((data.length * 3) / 4);
  return { mimeType, data, byteSize };
}

function parseJsonSafe(rawText: string | undefined): any | null {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/gi, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function readCache(cacheKey: string): Promise<CachedTextResult | null> {
  const inMem = memoryCache.get(cacheKey);
  if (inMem && Date.now() - inMem.createdAt < CACHE_TTL_MS) {
    return inMem;
  }

  if (isMongoConfigured()) {
    try {
      const db = await getDb();
      const doc = await db.collection("aiTextCache").findOne({ cacheKey });
      if (doc && typeof doc.name === "string" && typeof doc.description === "string") {
        const entry: CachedTextResult = {
          name: doc.name,
          description: doc.description,
          category: typeof doc.category === "string" ? doc.category : "Boshqa",
          model: typeof doc.model === "string" ? doc.model : "cache",
          createdAt: typeof doc.createdAt === "number" ? doc.createdAt : Date.now(),
        };
        memoryCache.set(cacheKey, entry);
        return entry;
      }
    } catch {
      // Cache lookup failure is non-fatal
    }
  }
  return null;
}

async function writeCache(cacheKey: string, entry: CachedTextResult): Promise<void> {
  if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(cacheKey, entry);

  if (isMongoConfigured()) {
    try {
      const db = await getDb();
      await db.collection("aiTextCache").updateOne(
        { cacheKey },
        {
          $set: {
            cacheKey,
            name: entry.name,
            description: entry.description,
            category: entry.category,
            model: entry.model,
            createdAt: entry.createdAt,
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
    } catch {
      // Non-fatal cache persistence failure
    }
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    if (isMongoConfigured()) {
      await connectToDatabase();
      const adminDevice = await verifyNextAdminDevice(request);
      if (!adminDevice) {
        return NextResponse.json(
          { error: "Admin ruxsati talab qilinadi" },
          { status: 403 }
        );
      }
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Noto'g'ri JSON so'rov tanasi" },
        { status: 400 }
      );
    }

    const rawImageDataUrl =
      typeof body.imageDataUrl === "string" ? body.imageDataUrl.trim() : "";
    if (!rawImageDataUrl) {
      return NextResponse.json(
        { error: "Iltimos, kamida bitta mahsulot rasmini yuklang" },
        { status: 400 }
      );
    }

    const parsedImage = parseCompactImageDataUrl(rawImageDataUrl);
    if (!parsedImage) {
      return NextResponse.json(
        { error: "Rasm formati noto'g'ri (WebP/JPEG/PNG kutilgan)" },
        { status: 400 }
      );
    }
    if (parsedImage.byteSize > MAX_COMPACT_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Rasm hajmi juda katta. Qayta urinib ko'ring" },
        { status: 413 }
      );
    }

    const categoryHint =
      typeof body.categoryHint === "string"
        ? stripEmojis(body.categoryHint).slice(0, 60)
        : "";
    const keywordHint =
      typeof body.keyword === "string"
        ? stripEmojis(body.keyword).slice(0, 80)
        : "";
    const skipCache = Boolean(body.skipCache);

    // Deterministic server-side cache key so repeated clicks never burn free AI quota
    const cacheKey = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          img: parsedImage.data,
          categoryHint,
          keywordHint,
        })
      )
      .digest("hex");

    if (!skipCache) {
      const cached = await readCache(cacheKey);
      if (cached) {
        return NextResponse.json({
          success: true,
          cached: true,
          source: "ai",
          model: cached.model,
          name: cached.name,
          description: cached.description,
          category: cached.category,
        });
      }
    }

    const keys = getCandidateApiKeys();
    if (keys.length === 0) {
      return NextResponse.json(
        {
          error: "GEMINI_API_KEY sozlanmagan",
          quotaExceeded: true,
        },
        { status: 503 }
      );
    }

    const hintLine = [
      categoryHint ? `Kategoriya: ${categoryHint}.` : "",
      keywordHint ? `Kalit so'z: ${keywordHint}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const compactPrompt = [
      "E-tijorat eksperti sifatida rasmdagi mahsulot uchun faqat o'zbekcha nom, 3-4 gaplik sotuvbop tavsif (material, uslub, mavsum) va kategoriya yoz.",
      hintLine,
      "Emoji ishlatma. Faqat sof JSON qaytar.",
    ]
      .filter(Boolean)
      .join(" ");

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description: "Qisqa sotuvbop o'zbekcha nom (max 6-7 so'z)",
        },
        description: {
          type: Type.STRING,
          description: "3-4 gaplik jozibali o'zbekcha tavsif (material, uslub, mavsum)",
        },
        category: {
          type: Type.STRING,
          description: "Taxminiy kategoriya (masalan: Kiyim, Oyoq kiyim, Sumka, Elektronika, Aksessuar)",
        },
      },
      required: ["name", "description", "category"],
    };

    const contents = {
      parts: [
        {
          inlineData: {
            mimeType: parsedImage.mimeType,
            data: parsedImage.data,
          },
        },
        { text: compactPrompt },
      ],
    };

    let lastStatus = 500;
    let lastError = "AI xizmati javob bermadi";
    let quotaExceeded = false;

    for (const apiKey of keys) {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      for (const modelName of LITE_MODELS) {
        try {
          const config: Record<string, unknown> = {
            responseMimeType: "application/json",
            responseSchema,
            maxOutputTokens: 220,
          };

          if (modelName === "gemini-3.1-flash-lite") {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
          } else {
            config.temperature = 0.25;
          }

          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config,
          });

          const parsed = parseJsonSafe(response.text);
          const cleanName = stripEmojis(String(parsed?.name || "")).slice(0, 140);
          const cleanDesc = stripEmojis(String(parsed?.description || "")).slice(0, 1200);
          const cleanCat =
            stripEmojis(String(parsed?.category || "")).slice(0, 60) ||
            categoryHint ||
            "Boshqa";

          if (cleanName.length >= 2 && cleanDesc.length >= 15) {
            const entry: CachedTextResult = {
              name: cleanName,
              description: cleanDesc,
              category: cleanCat,
              model: modelName,
              createdAt: Date.now(),
            };
            await writeCache(cacheKey, entry);

            return NextResponse.json({
              success: true,
              cached: false,
              source: "ai",
              model: modelName,
              name: cleanName,
              description: cleanDesc,
              category: cleanCat,
            });
          }
        } catch (err: any) {
          const msg = String(err?.message || "");
          const status = Number(err?.status || err?.code || 0);

          if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
            lastStatus = 429;
            quotaExceeded = true;
            lastError = "AI bepul limiti tugadi";
            continue;
          }

          if (
            status === 403 ||
            status === 401 ||
            /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)
          ) {
            lastStatus = 403;
            lastError = "AI kaliti yaroqsiz yoki ruxsat etilmagan";
            break;
          }

          lastStatus = status >= 400 && status < 600 ? status : 500;
          lastError = "AI bilan bog'lanishda xatolik yuz berdi";
        }
      }
    }

    return NextResponse.json(
      { error: lastError, quotaExceeded },
      { status: lastStatus }
    );
  } catch (err: any) {
    console.warn("[API /api/admin/generate-text] Error:", err?.message || err);
    return NextResponse.json(
      { error: "AI matn yaratishda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}
