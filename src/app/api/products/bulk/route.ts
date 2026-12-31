import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";
import ProductModel, { type IProductDocument } from "@/models/Product";

export const runtime = "nodejs";

const MAX_BULK_ITEMS = 50;

function isSafeMediaUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const val = raw.trim();
  if (!val || val.length > 15_000_000) return false;
  return (
    val.startsWith("https://") ||
    val.startsWith("http://") ||
    val.startsWith("/api/") ||
    val.startsWith("/images/") ||
    val.startsWith("data:image/")
  );
}

function serializeProduct(doc: any) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  const resolvedId = rest.id || (_id ? String(_id) : "");
  const numericPrice =
    typeof rest.pinduoduoPrice === "number"
      ? rest.pinduoduoPrice
      : typeof rest.price === "number"
      ? rest.price
      : 0;
  const safeImages = Array.isArray(rest.images)
    ? rest.images
        .map((img: unknown, idx: number) => {
          if (typeof img !== "string") return "";
          const trimmed = img.trim();
          if (trimmed.startsWith("data:") && trimmed.length > 2048) {
            return `/api/media/product/${resolvedId}/${idx}`;
          }
          return trimmed;
        })
        .filter(Boolean)
    : [];

  return {
    ...rest,
    id: resolvedId,
    price: numericPrice,
    pinduoduoPrice: numericPrice,
    images: safeImages,
    colorVariants: [],
    tags: Array.isArray(rest.tags) ? rest.tags : [],
    sizes:
      Array.isArray(rest.sizes) && rest.sizes.length > 0
        ? rest.sizes
        : ["Standard"],
  };
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    const adminDevice = await verifyNextAdminDevice(request);
    if (!adminDevice) {
      return NextResponse.json(
        { error: "Ommaviy mahsulot qo'shish uchun admin ruxsati talab qilinadi" },
        { status: 403 }
      );
    }

    if (!isMongoConfigured()) {
      return NextResponse.json(
        { error: "MONGODB_URI muhit o'zgaruvchisi sozlanmagan" },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const items = Array.isArray(body?.items) ? body.items : null;
    if (!items || items.length === 0) {
      return NextResponse.json(
        { error: "Saqlash uchun kamida bitta mahsulot yuborilishi kerak" },
        { status: 400 }
      );
    }

    if (items.length > MAX_BULK_ITEMS) {
      return NextResponse.json(
        { error: `Bir vaqtda maksimum ${MAX_BULK_ITEMS} ta mahsulot qo'shish mumkin` },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const { ensureR2UrlFromDataUri } = await import("@/lib/r2");

    const createdProducts: any[] = [];
    const errors: Array<{ index: number; name: string; error: string }> = [];
    const baseTs = Date.now();

    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errors.push({
          index: i,
          name: `#${i + 1}`,
          error: "Noto'g'ri ma'lumot formati",
        });
        continue;
      }

      const name = typeof raw.name === "string" ? raw.name.trim() : "";
      if (name.length < 2 || name.length > 220) {
        errors.push({
          index: i,
          name: name || `#${i + 1}`,
          error: "Nomi kamida 2 ta belgidan iborat bo'lishi kerak",
        });
        continue;
      }

      const rawPrice =
        raw.pinduoduoPrice !== undefined ? raw.pinduoduoPrice : raw.price;
      const price = Number(rawPrice);
      if (!Number.isFinite(price) || price < 0) {
        errors.push({
          index: i,
          name,
          error: "Narxi to'g'ri musbat son bo'lishi kerak",
        });
        continue;
      }

      const rawImages = Array.isArray(raw.images) ? raw.images : [];
      const images = Array.from(
        new Set<string>(
          rawImages.filter(isSafeMediaUrl).map((u: string) => u.trim())
        )
      ).slice(0, 30);

      if (images.length === 0) {
        errors.push({
          index: i,
          name,
          error: "Kamida bitta to'g'ri rasm talab qilinadi",
        });
        continue;
      }

      const category =
        typeof raw.category === "string" && raw.category.trim()
          ? raw.category.trim().slice(0, 100)
          : "Boshqa";

      const description =
        typeof raw.description === "string" && raw.description.trim()
          ? raw.description.trim().slice(0, 4000)
          : `${name} — YUYU Shop sifatli mahsuloti.`;

      const sizes = Array.isArray(raw.sizes)
        ? raw.sizes
            .filter(
              (s: unknown): s is string =>
                typeof s === "string" && s.trim().length > 0
            )
            .map((s: string) => s.trim().slice(0, 40))
            .slice(0, 30)
        : ["Standard"];

      const tags = Array.isArray(raw.tags)
        ? Array.from(
            new Set<string>(
              raw.tags
                .filter(
                  (t: unknown): t is string =>
                    typeof t === "string" && t.trim().length > 0
                )
                .map((t: string) => t.trim().toLowerCase().slice(0, 50))
            )
          ).slice(0, 30)
        : [];

      const oldPrice =
        raw.oldPrice !== undefined && raw.oldPrice !== null && raw.oldPrice !== ""
          ? Number(raw.oldPrice)
          : undefined;
      const vipPrice =
        raw.vipPrice !== undefined && raw.vipPrice !== null && raw.vipPrice !== ""
          ? Math.round(Number(raw.vipPrice))
          : undefined;

      const productId = `${baseTs}-${i}-${Math.random().toString(36).slice(2, 6)}`;

      try {
        const r2Images = await Promise.all(
          images.map((img, idx) =>
            ensureR2UrlFromDataUri(img, "products", `${productId}-${idx}`)
          )
        );

        const payload: Partial<IProductDocument> = {
          id: productId,
          name,
          price,
          pinduoduoPrice: price,
          description,
          category,
          images: r2Images,
          colorVariants: [],
          tags,
          sizes: sizes.length > 0 ? sizes : ["Standard"],
          rating: 5,
          salesCount: 0,
          seller: {
            name: "YUYU Shop",
            avatar: "",
            rating: 5,
            description: "Rasmiy do'kon",
          },
          isOriginal: Boolean(raw.isOriginal),
          isCheapPrice: Boolean(raw.isCheapPrice),
          isVipOnly: Boolean(raw.isVipOnly),
          isFlashSale: false,
          ...(oldPrice !== undefined && Number.isFinite(oldPrice) && oldPrice >= 0
            ? { oldPrice }
            : {}),
          ...(vipPrice !== undefined && Number.isFinite(vipPrice) && vipPrice >= 0
            ? { vipPrice }
            : {}),
        };

        const saved = await ProductModel.findOneAndUpdate(
          { id: productId },
          { $set: payload },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        ).lean();

        const serialized = serializeProduct(saved);
        if (serialized) createdProducts.push(serialized);
      } catch (itemErr: any) {
        errors.push({
          index: i,
          name,
          error: itemErr?.message || "Saqlashda xatolik yuz berdi",
        });
      }
    }

    return NextResponse.json(
      {
        savedCount: createdProducts.length,
        errorCount: errors.length,
        products: createdProducts,
        errors,
      },
      { status: createdProducts.length > 0 ? 200 : 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Ommaviy saqlashda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}
