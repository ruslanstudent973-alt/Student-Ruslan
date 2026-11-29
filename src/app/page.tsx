import App from "../App";
import { getDb, isMongoConfigured } from "@/lib/mongodb";
import type { Banner, Product } from "../types";

export const revalidate = 60;

async function fetchInitialHomepageCatalog(): Promise<{
  initialProducts: Product[];
  initialBanners: Banner[];
  initialCategories: Array<{ slug: string; name: string; imageUrl?: string; sortOrder?: number }>;
  initialStoreConfig: Record<string, any> | null;
}> {
  if (!isMongoConfigured()) {
    return {
      initialProducts: [],
      initialBanners: [],
      initialCategories: [],
      initialStoreConfig: null,
    };
  }

  try {
    const fetchPromise = (async () => {
      const db = await getDb();
      const [rawProducts, rawBanners, rawCategories, rawStoreConfig] = await Promise.all([
        db
          .collection("products")
          .find({}, { projection: { _id: 0, reviews: 0 } })
          .sort({ createdAt: -1 })
          .limit(24)
          .toArray(),
        db
          .collection("banners")
          .find({}, { projection: { _id: 0 } })
          .limit(8)
          .toArray(),
        db
          .collection("categories")
          .find({ isActive: { $ne: false } }, { projection: { _id: 0, __v: 0 } })
          .sort({ sortOrder: 1, name: 1 })
          .limit(32)
          .toArray(),
        db
          .collection("storeConfigs")
          .findOne({ id: "default" }, { projection: { _id: 0, __v: 0 } }),
      ]);

      const initialProducts: Product[] = rawProducts.map((doc: any) => {
        const resolvedId = String(doc.id || "");
        const numericPrice =
          typeof doc.pinduoduoPrice === "number"
            ? doc.pinduoduoPrice
            : typeof doc.price === "number"
            ? doc.price
            : 0;
        const safeImages = Array.isArray(doc.images)
          ? doc.images
              .map((img: unknown, idx: number) => {
                if (typeof img !== "string") return "";
                const trimmed = img.trim();
                if (trimmed.startsWith("data:") && trimmed.length > 2048) {
                  return `/api/media/product/${encodeURIComponent(resolvedId)}/${idx}`;
                }
                return trimmed;
              })
              .filter(Boolean)
          : [];
        const colorVariants = Array.isArray(doc.colorVariants)
          ? doc.colorVariants
              .filter((cv: any) => cv && typeof cv.name === "string" && typeof cv.imageUrl === "string")
              .map((cv: any) => {
                const rawUrl = cv.imageUrl.trim();
                return {
                  name: cv.name.trim(),
                  imageUrl:
                    rawUrl.startsWith("data:") && rawUrl.length > 2048
                      ? safeImages[0] || `/api/media/product/${encodeURIComponent(resolvedId)}/0`
                      : rawUrl,
                };
              })
          : [];
        const mergedImages = [...safeImages];
        for (const cv of colorVariants) {
          if (cv.imageUrl && !mergedImages.includes(cv.imageUrl)) {
            mergedImages.push(cv.imageUrl);
          }
        }
        const tags = Array.isArray(doc.tags)
          ? doc.tags.filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
          : [];
        const videosArr = Array.isArray(doc.videos)
          ? doc.videos.filter((v: unknown): v is string => typeof v === "string" && !v.startsWith("data:"))
          : [];
        return {
          id: resolvedId,
          name: String(doc.name || ""),
          price: numericPrice,
          pinduoduoPrice: numericPrice,
          ...(typeof doc.oldPrice === "number" ? { oldPrice: doc.oldPrice } : {}),
          ...(typeof doc.vipPrice === "number" ? { vipPrice: doc.vipPrice } : {}),
          isVipOnly: Boolean(doc.isVipOnly),
          description: String(doc.description || ""),
          category: String(doc.category || "Boshqa"),
          images: mergedImages,
          video: typeof doc.video === "string" && !doc.video.startsWith("data:") ? doc.video : videosArr[0] || "",
          videos: videosArr,
          colorVariants,
          tags,
          sizes: Array.isArray(doc.sizes) ? doc.sizes.map(String) : ["Standard"],
          rating: typeof doc.rating === "number" ? doc.rating : 5,
          salesCount: typeof doc.salesCount === "number" ? doc.salesCount : 0,
          seller: {
            name: String(doc.seller?.name || "YUYU Shop"),
            avatar: typeof doc.seller?.avatar === "string" && !doc.seller.avatar.startsWith("data:") ? doc.seller.avatar : "",
            rating: typeof doc.seller?.rating === "number" ? doc.seller.rating : 5,
            description: String(doc.seller?.description || "Rasmiy do'kon"),
          },
          isOriginal: Boolean(doc.isOriginal),
          isCheapPrice: Boolean(doc.isCheapPrice),
          isFlashSale: Boolean(doc.isFlashSale),
          ...(typeof doc.flashSaleEnd === "number" ? { flashSaleEnd: doc.flashSaleEnd } : {}),
        };
      });

      const initialBanners: Banner[] = rawBanners.map((b: any) => {
        const rawImg = typeof b.image === "string" ? b.image.trim() : "";
        return {
          id: String(b.id || ""),
          title: String(b.title || ""),
          subtitle: String(b.subtitle || ""),
          link: String(b.link || "catalog"),
          image:
            rawImg.startsWith("data:") && rawImg.length > 2048 && b.id
              ? `/api/media/banner/${encodeURIComponent(String(b.id))}`
              : rawImg,
        };
      });

      const initialCategories = rawCategories
        .filter((c: any) => c && typeof c.name === "string" && c.name.trim())
        .map((c: any) => ({
          slug: String(c.slug || ""),
          name: String(c.name || "").trim(),
          imageUrl: typeof c.imageUrl === "string" ? c.imageUrl : "",
          sortOrder: typeof c.sortOrder === "number" ? c.sortOrder : 0,
        }));

      return {
        initialProducts,
        initialBanners,
        initialCategories,
        initialStoreConfig: rawStoreConfig || null,
      };
    })();

    const timeoutPromise = new Promise<{
      initialProducts: Product[];
      initialBanners: Banner[];
      initialCategories: Array<{ slug: string; name: string; imageUrl?: string; sortOrder?: number }>;
      initialStoreConfig: Record<string, any> | null;
    }>((resolve) =>
      setTimeout(
        () =>
          resolve({
            initialProducts: [],
            initialBanners: [],
            initialCategories: [],
            initialStoreConfig: null,
          }),
        2000
      )
    );

    return await Promise.race([fetchPromise, timeoutPromise]);
  } catch {
    return {
      initialProducts: [],
      initialBanners: [],
      initialCategories: [],
      initialStoreConfig: null,
    };
  }
}

export default async function HomePage() {
  const { initialProducts, initialBanners, initialCategories, initialStoreConfig } =
    await fetchInitialHomepageCatalog();
  return (
    <App
      initialProducts={initialProducts}
      initialBanners={initialBanners}
      initialCategories={initialCategories}
      initialStoreConfig={initialStoreConfig}
    />
  );
}
