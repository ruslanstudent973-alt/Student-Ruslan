import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { enforceApiSecurity } from "@/lib/securityEngine";
import StoreConfigModel from "@/models/StoreConfig";
import { resolveDistanceTariff } from "@/lib/distanceDelivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    let storeConfigDoc: Record<string, any> | null = null;
    if (isMongoConfigured()) {
      await connectToDatabase();
      storeConfigDoc = await StoreConfigModel.findOne({ id: "default" })
        .select(
          "navoiyHubLat navoiyHubLng navoiyHubLabel freeDeliveryRadiusKm distanceRatePerKmUzs -_id"
        )
        .lean();
    }

    const tariff = resolveDistanceTariff(storeConfigDoc);
    const apiKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ""
    ).trim();

    return NextResponse.json({
      success: true,
      apiKey,
      configured: Boolean(apiKey),
      ...tariff,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Xarita sozlamalarini olishda xatolik" },
      { status: 500 }
    );
  }
}
