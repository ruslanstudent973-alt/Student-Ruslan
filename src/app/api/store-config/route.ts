import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";
import StoreConfigModel from "@/models/StoreConfig";
import CategoryModel from "@/models/Category";
import BannerModel from "@/models/Banner";
import { ensureR2UrlFromDataUri } from "@/lib/r2";

export const runtime = "nodejs";
export const revalidate = 60;

export async function GET(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    if (!isMongoConfigured()) {
      return NextResponse.json(
        { error: "MONGODB_URI sozlanmagan" },
        { status: 503 }
      );
    }

    await connectToDatabase();

    const [storeConfig, categories, banners] = await Promise.all([
      StoreConfigModel.findOne({ id: "default" })
        .select("-_id -__v")
        .lean(),
      CategoryModel.find({ isActive: true })
        .select("slug name imageUrl sortOrder -_id")
        .sort({ sortOrder: 1 })
        .lean(),
      BannerModel.find({ isActive: { $ne: false } })
        .select("id title subtitle image link order -_id")
        .sort({ order: 1 })
        .lean(),
    ]);

    return NextResponse.json(
      {
        success: true,
        storeConfig: storeConfig || null,
        categories: categories || [],
        banners: banners || [],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Do'kon sozlamalarini olishda xatolik" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    const adminDevice = await verifyNextAdminDevice(request);
    if (!adminDevice) {
      return NextResponse.json(
        { error: "Sozlamalarni o'zgartirish uchun admin ruxsati talab qilinadi" },
        { status: 403 }
      );
    }

    if (!isMongoConfigured()) {
      return NextResponse.json(
        { error: "MONGODB_URI sozlanmagan" },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Noto'g'ri JSON so'rov" }, { status: 400 });
    }

    await connectToDatabase();

    const updateFields: Record<string, unknown> = {};
    if (typeof body.cardNumber === "string" && body.cardNumber.trim()) {
      updateFields.cardNumber = body.cardNumber.trim();
    }
    if (typeof body.cardOwner === "string" && body.cardOwner.trim()) {
      updateFields.cardOwner = body.cardOwner.trim();
    }
    if (typeof body.pickupAddress === "string" && body.pickupAddress.trim()) {
      updateFields.pickupAddress = body.pickupAddress.trim();
    }
    if (typeof body.heroImageUrl === "string" && body.heroImageUrl.trim()) {
      updateFields.heroImageUrl = await ensureR2UrlFromDataUri(
        body.heroImageUrl.trim(),
        "banners",
        "yuyu-hero-storefront"
      );
    }
    if (typeof body.authShowcaseImageUrl === "string" && body.authShowcaseImageUrl.trim()) {
      updateFields.authShowcaseImageUrl = await ensureR2UrlFromDataUri(
        body.authShowcaseImageUrl.trim(),
        "banners",
        "yuyu-auth-showcase"
      );
    }
    if (Array.isArray(body.deliveryRates)) {
      updateFields.deliveryRates = body.deliveryRates
        .filter((r: any) => r && typeof r.region === "string" && Number.isFinite(Number(r.price)))
        .map((r: any) => ({
          region: String(r.region).trim(),
          price: Math.max(0, Number(r.price)),
        }));
    }
    if (Number.isFinite(Number(body.navoiyHubLat))) {
      const lat = Number(body.navoiyHubLat);
      if (lat >= 37 && lat <= 46) updateFields.navoiyHubLat = lat;
    }
    if (Number.isFinite(Number(body.navoiyHubLng))) {
      const lng = Number(body.navoiyHubLng);
      if (lng >= 55 && lng <= 74) updateFields.navoiyHubLng = lng;
    }
    if (typeof body.navoiyHubLabel === "string" && body.navoiyHubLabel.trim()) {
      updateFields.navoiyHubLabel = body.navoiyHubLabel.trim().slice(0, 120);
    }
    if (body.freeDeliveryRadiusKm !== undefined && Number.isFinite(Number(body.freeDeliveryRadiusKm))) {
      updateFields.freeDeliveryRadiusKm = Math.min(200, Math.max(0, Number(body.freeDeliveryRadiusKm)));
    }
    if (body.distanceRatePerKmUzs !== undefined && Number.isFinite(Number(body.distanceRatePerKmUzs))) {
      updateFields.distanceRatePerKmUzs = Math.min(100000, Math.max(0, Math.round(Number(body.distanceRatePerKmUzs))));
    }

    const saved = await StoreConfigModel.findOneAndUpdate(
      { id: "default" },
      { $set: updateFields },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .select("-_id -__v")
      .lean();

    return NextResponse.json({
      success: true,
      storeConfig: saved,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Sozlamalarni saqlashda xatolik" },
      { status: 500 }
    );
  }
}
