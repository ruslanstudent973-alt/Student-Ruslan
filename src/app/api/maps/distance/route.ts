import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { enforceApiSecurity } from "@/lib/securityEngine";
import StoreConfigModel from "@/models/StoreConfig";
import {
  calculateDistanceDeliveryFee,
  isWithinUzbekistan,
  resolveDistanceTariff,
} from "@/lib/distanceDelivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CachedRouteEntry {
  distanceKm: number;
  durationSeconds: number;
  durationText: string;
  cachedAt: number;
}

const ROUTE_CACHE_TTL_MS = 1000 * 60 * 30;
const routeCache: Record<string, CachedRouteEntry> = {};

function formatDurationUz(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const totalMin = Math.round(seconds / 60);
  if (totalMin < 60) return `${totalMin} daq`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h} soat ${m} daq` : `${h} soat`;
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Noto'g'ri so'rov formati" }, { status: 400 });
    }

    const destLat = Number(body.lat);
    const destLng = Number(body.lng);

    if (!isWithinUzbekistan(destLat, destLng)) {
      return NextResponse.json(
        { error: "Iltimos, O'zbekiston hududidagi nuqtani belgilang" },
        { status: 400 }
      );
    }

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
    const cacheKey = `${tariff.navoiyHubLat.toFixed(4)},${tariff.navoiyHubLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}`;

    const cached = routeCache[cacheKey];
    if (cached && Date.now() - cached.cachedAt < ROUTE_CACHE_TTL_MS) {
      const fee = calculateDistanceDeliveryFee(cached.distanceKm, tariff);
      return NextResponse.json({
        success: true,
        ...fee,
        durationText: cached.durationText,
        hubLabel: tariff.navoiyHubLabel,
        source: "routes_api_cache",
      });
    }

    const apiKey = (
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      ""
    ).trim();

    if (!apiKey) {
      return NextResponse.json(
        { error: "Google Maps API kaliti sozlanmagan" },
        { status: 503 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let routeRes: Response;
    try {
      // Server-side proxy to Google Routes API (avoids browser CORS CF1)
      // Doc: https://developers.google.com/maps/documentation/routes/compute_route_directions?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      routeRes = await fetch(
        "https://routes.googleapis.com/directions/v2:computeRoutes",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
            "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
          },
          body: JSON.stringify({
            origin: {
              location: {
                latLng: {
                  latitude: tariff.navoiyHubLat,
                  longitude: tariff.navoiyHubLng,
                },
              },
            },
            destination: {
              location: {
                latLng: {
                  latitude: destLat,
                  longitude: destLng,
                },
              },
            },
            travelMode: "DRIVE",
            routingPreference: "TRAFFIC_UNAWARE",
            languageCode: "uz",
            units: "METRIC",
          }),
          signal: controller.signal,
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    const payload = await routeRes.json().catch(() => null);

    if (
      routeRes.status === 429 ||
      payload?.error?.status === "RESOURCE_EXHAUSTED"
    ) {
      return NextResponse.json(
        {
          error: "Google Maps kvotasi tugadi. Keyinroq qayta urinib ko'ring.",
          quotaExceeded: true,
        },
        { status: 429 }
      );
    }

    if (!routeRes.ok) {
      return NextResponse.json(
        {
          error:
            payload?.error?.message ||
            "Yo'l masofasini hisoblashda xatolik yuz berdi",
        },
        { status: routeRes.status >= 400 && routeRes.status < 600 ? routeRes.status : 502 }
      );
    }

    const firstRoute = payload?.routes?.[0];
    const distanceMeters = Number(firstRoute?.distanceMeters);
    if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
      return NextResponse.json(
        { error: "Bu nuqtaga avtomobil yo'li masofasi topilmadi" },
        { status: 404 }
      );
    }

    const distanceKm = Number((distanceMeters / 1000).toFixed(1));
    const rawDuration = typeof firstRoute?.duration === "string" ? firstRoute.duration : "0s";
    const durationSeconds = parseInt(rawDuration.replace("s", ""), 10) || 0;
    const durationText = formatDurationUz(durationSeconds);

    routeCache[cacheKey] = {
      distanceKm,
      durationSeconds,
      durationText,
      cachedAt: Date.now(),
    };

    const fee = calculateDistanceDeliveryFee(distanceKm, tariff);
    return NextResponse.json({
      success: true,
      ...fee,
      durationText,
      hubLabel: tariff.navoiyHubLabel,
      source: "routes_api",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Masofani hisoblashda xatolik" },
      { status: 500 }
    );
  }
}
