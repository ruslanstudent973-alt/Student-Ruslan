import fs from "node:fs/promises";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import connectToDatabase, { getDb, isMongoConfigured } from "../src/lib/mongodb";
import {
  compressImageBufferToWebp,
  ensureR2UrlFromDataUri,
  isR2Configured,
  uploadDeterministicToR2,
} from "../src/lib/r2";
import ProductModel from "../src/models/Product";
import BannerModel from "../src/models/Banner";
import CategoryModel from "../src/models/Category";
import StoreConfigModel from "../src/models/StoreConfig";
import {
  CARD_NUMBER,
  CARD_OWNER,
  CARGO_RATE_USD,
  CURRENCY_RATE,
  DELIVERY_RATES,
  INITIAL_PRODUCTS,
  MARKUP_RATE,
  PICKUP_ADDRESS,
  REFERRAL_REWARD,
  USD_RATE,
} from "../src/constants";

dotenv.config({ override: true });

interface LocalAssetMigrationSpec {
  localRelativePath: string;
  r2Key: string;
  legacyPaths: string[];
}

const LOCAL_ASSETS_TO_MIGRATE: LocalAssetMigrationSpec[] = [
  {
    localRelativePath: "public/images/yuyu_hero_storefront_1795089979705.jpg",
    r2Key: "banners/yuyu-hero-storefront.webp",
    legacyPaths: [
      "/images/yuyu_hero_storefront_1795089979705.jpg",
      "/src/assets/images/yuyu_hero_storefront_1795089979705.jpg",
    ],
  },
  {
    localRelativePath: "public/images/yuyu_auth_showcase_1795089980088.jpg",
    r2Key: "banners/yuyu-auth-showcase.webp",
    legacyPaths: [
      "/images/yuyu_auth_showcase_1795089980088.jpg",
      "/src/assets/images/yuyu_auth_showcase_1795089980088.jpg",
    ],
  },
  {
    localRelativePath: "public/images/auction_headphones_pearl_1795274187706.jpg",
    r2Key: "products/auction-headphones-pearl.webp",
    legacyPaths: [
      "/images/auction_headphones_pearl_1795274187706.jpg",
      "/src/assets/images/auction_headphones_pearl_1795274187706.jpg",
    ],
  },
  {
    localRelativePath: "public/images/auction_watch_titanium_1795274187033.jpg",
    r2Key: "products/auction-watch-titanium.webp",
    legacyPaths: [
      "/images/auction_watch_titanium_1795274187033.jpg",
      "/src/assets/images/auction_watch_titanium_1795274187033.jpg",
    ],
  },
];

function toCategorySlug(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/['ʻʼ`]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "boshqa"
  );
}

async function runMigration() {
  console.log("=== [YuYu Shop] Asset & Database Migration Started ===");

  if (!isMongoConfigured()) {
    throw new Error("MONGODB_URI is not configured in .env");
  }
  const r2Ready = isR2Configured();
  console.log(`- MongoDB Configured: YES`);
  console.log(`- Cloudflare R2 Configured: ${r2Ready ? "YES" : "NO (will use R2 proxy path)"}`);

  await connectToDatabase();
  const db = await getDb();

  // 1. Compress local content images to WebP (max 1200px, quality 80) and upload to Cloudflare R2
  const legacyPathToR2Url = new Map<string, string>();
  const r2KeyToPublicUrl = new Map<string, string>();

  console.log("\n[1/4] Migrating local /public/images/* content files to Cloudflare R2 (WebP 1200px @ q80)...");
  for (const spec of LOCAL_ASSETS_TO_MIGRATE) {
    const absPath = path.resolve(process.cwd(), spec.localRelativePath);
    try {
      const rawBuf = await fs.readFile(absPath);
      const compressed = await compressImageBufferToWebp(rawBuf, "image/jpeg", 1200, 80);

      // Write optimized WebP alongside local public/images for zero-break fallback
      const webpFileName = path.basename(spec.r2Key);
      const localWebpPath = path.resolve(process.cwd(), "public/images", webpFileName);
      await fs.writeFile(localWebpPath, compressed.buffer);
      const localWebpPublicUrl = `/images/${webpFileName}`;

      if (r2Ready) {
        const res = await uploadDeterministicToR2({
          key: spec.r2Key,
          buffer: compressed.buffer,
          contentType: compressed.contentType,
          skipIfExists: true,
        });
        r2KeyToPublicUrl.set(spec.r2Key, res.url);
        for (const legacy of spec.legacyPaths) {
          legacyPathToR2Url.set(legacy, res.url);
        }
        legacyPathToR2Url.set(localWebpPublicUrl, res.url);
        console.log(
          `  ✓ ${spec.localRelativePath} -> ${res.url} (${Math.round(compressed.buffer.byteLength / 1024)} KB WebP, ${res.skipped ? "already in R2" : "uploaded"})`
        );
      } else {
        r2KeyToPublicUrl.set(spec.r2Key, localWebpPublicUrl);
        for (const legacy of spec.legacyPaths) {
          legacyPathToR2Url.set(legacy, localWebpPublicUrl);
        }
        console.log(
          `  ✓ Compressed ${spec.localRelativePath} -> ${localWebpPublicUrl} (${Math.round(compressed.buffer.byteLength / 1024)} KB WebP; ready for R2 upload once R2_* env vars are set)`
        );
      }
    } catch (err: any) {
      console.warn(`  ! Skipped local file ${spec.localRelativePath}: ${err?.message || err}`);
    }
  }

  const resolveCleanImageUrl = async (
    rawUrl: unknown,
    folder: "products" | "banners" | "categories" | "auctions",
    slugHint: string
  ): Promise<string> => {
    if (typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (legacyPathToR2Url.has(trimmed)) {
      return legacyPathToR2Url.get(trimmed)!;
    }
    if (trimmed.startsWith("data:")) {
      return ensureR2UrlFromDataUri(trimmed, folder, slugHint);
    }
    return trimmed;
  };

  // 2. Scan existing MongoDB products, banners, auctions & users for Base64 strings or local paths
  console.log("\n[2/4] Auditing & migrating MongoDB products (converting any Base64/local images to R2 WebP)...");
  const existingProducts = await db.collection("products").find({}).toArray();
  let migratedProductsCount = 0;

  if (existingProducts.length === 0) {
    console.log("  No products found in MongoDB — seeding INITIAL_PRODUCTS...");
    for (const prod of INITIAL_PRODUCTS) {
      await ProductModel.findOneAndUpdate(
        { id: prod.id },
        {
          $set: {
            ...prod,
            price: prod.pinduoduoPrice,
            pinduoduoPrice: prod.pinduoduoPrice,
          },
        },
        { upsert: true, returnDocument: "after" }
      );
      migratedProductsCount++;
    }
  } else {
    for (const doc of existingProducts) {
      const prodId = String(doc.id || doc._id);
      let changed = false;

      const cleanImages: string[] = [];
      if (Array.isArray(doc.images)) {
        for (let i = 0; i < doc.images.length; i++) {
          const orig = String(doc.images[i] || "").trim();
          if (!orig) continue;
          const clean = await resolveCleanImageUrl(orig, "products", `${prodId}-${i}`);
          if (clean !== orig) changed = true;
          cleanImages.push(clean);
        }
      }

      const cleanVariants: Array<{ name: string; imageUrl: string }> = [];
      if (Array.isArray(doc.colorVariants)) {
        for (let i = 0; i < doc.colorVariants.length; i++) {
          const cv = doc.colorVariants[i];
          if (!cv || typeof cv !== "object") continue;
          const name = String(cv.name || "").trim();
          const origUrl = String(cv.imageUrl || "").trim();
          if (!name || !origUrl) continue;
          const cleanUrl = await resolveCleanImageUrl(origUrl, "products", `${prodId}-color-${i}`);
          if (cleanUrl !== origUrl) changed = true;
          cleanVariants.push({ name, imageUrl: cleanUrl });
        }
      }

      if (changed) {
        await db.collection("products").updateOne(
          { _id: doc._id },
          {
            $set: {
              images: cleanImages,
              colorVariants: cleanVariants,
            },
          }
        );
        migratedProductsCount++;
      }
    }
  }
  console.log(`  ✓ Audited ${existingProducts.length} products (${migratedProductsCount} updated/seeded).`);

  // 3. Migrate Banners & Categories into MongoDB with R2 URLs
  console.log("\n[3/4] Migrating Banners & Categories collections...");
  const heroR2Url =
    r2KeyToPublicUrl.get("banners/yuyu-hero-storefront.webp") ||
    "https://images.unsplash.com/photo-1441986300917-64674bd600d8?q=80&w=1000&auto=format&fit=crop";
  const authR2Url =
    r2KeyToPublicUrl.get("banners/yuyu-auth-showcase.webp") || heroR2Url;
  const headphonesR2Url =
    r2KeyToPublicUrl.get("products/auction-headphones-pearl.webp") || heroR2Url;
  const watchR2Url =
    r2KeyToPublicUrl.get("products/auction-watch-titanium.webp") || heroR2Url;

  const existingBanners = await db.collection("banners").find({}).toArray();
  if (existingBanners.length === 0) {
    await BannerModel.findOneAndUpdate(
      { id: "b1" },
      {
        $set: {
          id: "b1",
          title: "Xitoydan saralangan mahsulotlar — to'g'ridan-to'g'ri sizga",
          subtitle: "1688, Taobao va Pinduoduo platformalaridan ishonchli yetkazib berish va qulay narxlar.",
          image: heroR2Url,
          link: "catalog",
          order: 0,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    console.log(`  ✓ Seeded default hero banner 'b1' with URL: ${heroR2Url}`);
  } else {
    for (let i = 0; i < existingBanners.length; i++) {
      const b = existingBanners[i];
      const bId = String(b.id || `b-${i + 1}`);
      const origImg = String(b.image || "").trim();
      const cleanImg = origImg
        ? await resolveCleanImageUrl(origImg, "banners", bId)
        : heroR2Url;

      await BannerModel.findOneAndUpdate(
        { id: bId },
        {
          $set: {
            id: bId,
            title: String(b.title || "Yangi Mavsum To'plami"),
            subtitle: String(b.subtitle || "50% gacha chegirmalar"),
            image: cleanImg,
            link: String(b.link || "catalog"),
            order: typeof b.order === "number" ? b.order : i,
            isActive: b.isActive !== false,
          },
        },
        { upsert: true, returnDocument: "after" }
      );
    }
    console.log(`  ✓ Upserted ${existingBanners.length} banner(s) in MongoDB with clean URLs.`);
  }

  // Extract unique categories from products + standard categories and upsert into categories collection
  const allProductsNow = await db
    .collection("products")
    .find({}, { projection: { category: 1, images: 1 } })
    .toArray();
  const categoryMap = new Map<string, { name: string; imageUrl: string }>();

  for (const p of allProductsNow) {
    const rawCat = String(p.category || "").trim();
    if (!rawCat) continue;
    const slug = toCategorySlug(rawCat);
    const firstImg = Array.isArray(p.images) && typeof p.images[0] === "string" ? p.images[0] : "";
    if (!categoryMap.has(slug)) {
      categoryMap.set(slug, {
        name: rawCat,
        imageUrl: firstImg && !firstImg.startsWith("data:") ? firstImg : "",
      });
    }
  }

  const defaultCategories = ["Kiyim", "Elektronika", "Oyoq kiyim", "Gadjeytlar", "Aksessuarlar"];
  for (const defName of defaultCategories) {
    const slug = toCategorySlug(defName);
    if (!categoryMap.has(slug)) {
      categoryMap.set(slug, { name: defName, imageUrl: heroR2Url });
    }
  }

  let catOrder = 0;
  for (const [slug, info] of categoryMap.entries()) {
    const cleanCatImg = info.imageUrl
      ? await resolveCleanImageUrl(info.imageUrl, "categories", slug)
      : "";
    await CategoryModel.findOneAndUpdate(
      { slug },
      {
        $set: {
          slug,
          name: info.name,
          imageUrl: cleanCatImg,
          sortOrder: catOrder++,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
  }
  console.log(`  ✓ Upserted ${categoryMap.size} categories in MongoDB 'categories' collection.`);

  // Also update any auctions in MongoDB that still reference local /images/ paths or Base64
  const existingAuctions = await db.collection("auctions").find({}).toArray();
  let updatedAuctions = 0;
  for (const auc of existingAuctions) {
    const origUrl = String(auc.imageUrl || "").trim();
    if (!origUrl) continue;
    const cleanUrl = await resolveCleanImageUrl(origUrl, "auctions", String(auc.id || "auction"));
    if (cleanUrl !== origUrl) {
      await db.collection("auctions").updateOne(
        { _id: auc._id },
        { $set: { imageUrl: cleanUrl } }
      );
      updatedAuctions++;
    }
  }
  if (updatedAuctions > 0) {
    console.log(`  ✓ Updated ${updatedAuctions} auction(s) to use WebP URLs.`);
  }

  // 4. Upsert StoreConfig (delivery rates, payment card, pickup address, R2 hero/auth/auction URLs)
  console.log("\n[4/4] Upserting StoreConfig ('storeConfigs' collection)...");
  await StoreConfigModel.findOneAndUpdate(
    { id: "default" },
    {
      $set: {
        id: "default",
        markupRate: MARKUP_RATE,
        currencyRate: CURRENCY_RATE,
        usdRate: USD_RATE,
        cargoRateUsd: CARGO_RATE_USD,
        referralReward: REFERRAL_REWARD,
        cardNumber: CARD_NUMBER,
        cardOwner: CARD_OWNER,
        pickupAddress: PICKUP_ADDRESS,
        heroImageUrl: heroR2Url,
        authShowcaseImageUrl: authR2Url,
        deliveryRates: DELIVERY_RATES,
        auctionPresetImages: [
          { label: "Pearl Quloqchin", url: headphonesR2Url },
          { label: "Titanium Smart Soat", url: watchR2Url },
        ],
      },
    },
    { upsert: true, returnDocument: "after" }
  );
  console.log("  ✓ Upserted StoreConfig ('default') with 11 regional delivery rates and R2 asset URLs.");

  console.log("\n=== Migration Completed Successfully ===");
  await mongoose.disconnect();
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
