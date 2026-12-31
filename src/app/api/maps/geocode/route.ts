import { NextRequest, NextResponse } from "next/server";
import { enforceApiSecurity } from "@/lib/securityEngine";
import { isWithinUzbekistan } from "@/lib/distanceDelivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function extractComponent(components: any[] | undefined, types: string[]): string {
  if (!Array.isArray(components)) return "";
  for (const t of types) {
    const match = components.find((c) => Array.isArray(c?.types) && c.types.includes(t));
    if (match?.long_name) return String(match.long_name);
  }
  return "";
}

export async function GET(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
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

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") || "").trim();
    const rawLat = searchParams.get("lat");
    const rawLng = searchParams.get("lng");

    let url = "";
    if (query) {
      if (query.length < 2 || query.length > 180) {
        return NextResponse.json({ error: "Qidiruv matni 2–180 belgi bo'lishi kerak" }, { status: 400 });
      }
      // Server-side proxy to Google Geocoding REST API (replaces legacy JS Geocoder, avoids CF1 CORS)
      // Doc: https://developers.google.com/maps/documentation/geocoding/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&components=country:UZ&language=uz&region=uz&key=${encodeURIComponent(apiKey)}`;
    } else if (rawLat !== null && rawLng !== null) {
      const lat = Number(rawLat);
      const lng = Number(rawLng);
      if (!isWithinUzbekistan(lat, lng)) {
        return NextResponse.json(
          { error: "Iltimos, O'zbekiston hududidagi nuqtani belgilang" },
          { status: 400 }
        );
      }
      url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=uz&region=uz&key=${encodeURIComponent(apiKey)}`;
    } else {
      return NextResponse.json({ error: "q yoki lat/lng parametrlari kerak" }, { status: 400 });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let res: Response;
    try {
      res = await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }

    const data = await res.json().catch(() => null);

    if (
      res.status === 429 ||
      data?.status === "OVER_QUERY_LIMIT" ||
      data?.error?.status === "RESOURCE_EXHAUSTED"
    ) {
      return NextResponse.json(
        {
          error: "Google Maps kvotasi tugadi. Keyinroq qayta urinib ko'ring.",
          quotaExceeded: true,
        },
        { status: 429 }
      );
    }

    if (!res.ok || (data?.status && data.status !== "OK" && data.status !== "ZERO_RESULTS")) {
      return NextResponse.json(
        { error: data?.error_message || "Manzilni aniqlashda xatolik yuz berdi" },
        { status: 502 }
      );
    }

    const results = Array.isArray(data?.results)
      ? data.results.slice(0, 6).map((item: any) => ({
          formattedAddress: String(item?.formatted_address || ""),
          region: extractComponent(item?.address_components, ["administrative_area_level_1"]),
          district: extractComponent(item?.address_components, [
            "administrative_area_level_2",
            "locality",
            "sublocality_level_1",
          ]),
          lat: Number(item?.geometry?.location?.lat),
          lng: Number(item?.geometry?.location?.lng),
        }))
      : [];

    return NextResponse.json({
      success: true,
      results,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Manzilni qidirishda xatolik" },
      { status: 500 }
    );
  }
}
