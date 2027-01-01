import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";
import UserModel from "@/models/User";
import { isWithinUzbekistan, type SavedAddress } from "@/lib/distanceDelivery";
import { lookupApproxDistanceKm } from "@/lib/uzbekistanRegions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function buildUserQuery(userId: string) {
  const clean = userId.trim();
  return {
    $or: [{ telegramId: clean }, { phoneNumber: clean }],
  };
}

function sanitizeAddressInput(raw: any): SavedAddress | null {
  if (!raw || typeof raw !== "object") return null;

  const region = String(raw.region || "").trim().slice(0, 100);
  const district = String(raw.district || "").trim().slice(0, 100);
  const landmark = String(raw.landmark || "").trim().slice(0, 200);
  const rawFormatted = String(raw.formattedAddress || "").trim().slice(0, 300);

  const rawSource = raw.source === "map" ? "map" : "manual";
  const hasLat = raw.lat !== undefined && raw.lat !== null && raw.lat !== "";
  const hasLng = raw.lng !== undefined && raw.lng !== null && raw.lng !== "";
  const latNum = hasLat ? Number(raw.lat) : NaN;
  const lngNum = hasLng ? Number(raw.lng) : NaN;
  const hasValidUzCoords = isWithinUzbekistan(latNum, lngNum);

  if (rawSource === "map" && !hasValidUzCoords) {
    return null;
  }

  const formattedAddress =
    rawFormatted ||
    [region, district].filter(Boolean).join(", ");
  if (!formattedAddress) return null;

  if (rawSource === "manual" && !region && !rawFormatted) {
    return null;
  }

  const label = String(raw.label || "Uy").trim().slice(0, 40) || "Uy";
  const providedDist = Number(raw.distanceFromNavoiyKm);
  const approxFallback = lookupApproxDistanceKm(region, district);
  const distanceFromNavoiyKm =
    Number.isFinite(providedDist) && providedDist > 0
      ? providedDist
      : rawSource === "manual" && approxFallback > 0
      ? approxFallback
      : Math.max(0, Number.isFinite(providedDist) ? providedDist : 0);

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim().slice(0, 80)
      : `addr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const result: SavedAddress = {
    id,
    label,
    formattedAddress,
    region,
    district,
    landmark,
    source: rawSource,
    distanceFromNavoiyKm: Number(distanceFromNavoiyKm.toFixed(1)),
    isDefault: Boolean(raw.isDefault),
    updatedAt: new Date().toISOString(),
  };

  if (hasValidUzCoords) {
    result.lat = Number(latNum.toFixed(6));
    result.lng = Number(lngNum.toFixed(6));
  }

  return result;
}

export async function GET(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "MONGODB_URI sozlanmagan" }, { status: 503 });
    }
    const { searchParams } = new URL(request.url);
    const userId = (searchParams.get("userId") || "").trim();
    const forAdmin = searchParams.get("admin") === "1";

    if (!userId) {
      return NextResponse.json({ error: "userId talab qilinadi" }, { status: 400 });
    }

    if (forAdmin) {
      const admin = await verifyNextAdminDevice(request);
      if (!admin) {
        return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
      }
    }

    await connectToDatabase();
    const userDoc = await UserModel.findOne(buildUserQuery(userId))
      .select("savedAddresses -_id")
      .lean();

    return NextResponse.json({
      success: true,
      addresses: Array.isArray(userDoc?.savedAddresses) ? userDoc.savedAddresses : [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Manzillarni olishda xatolik" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "MONGODB_URI sozlanmagan" }, { status: 503 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Noto'g'ri JSON so'rov" }, { status: 400 });
    }

    const userId = String(body.userId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId talab qilinadi" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await UserModel.findOne(buildUserQuery(userId));
    if (!user) {
      return NextResponse.json({ error: "Foydalanuvchi topilmadi" }, { status: 404 });
    }

    const currentList: SavedAddress[] = Array.isArray(user.savedAddresses)
      ? user.savedAddresses.map((a: any) => ({ ...a }))
      : [];

    if (body.action === "set_default") {
      const targetId = String(body.addressId || "").trim();
      const updated = currentList.map((a) => ({
        ...a,
        isDefault: a.id === targetId,
      }));
      user.savedAddresses = updated;
      await user.save();
      return NextResponse.json({ success: true, addresses: updated });
    }

    if (body.action === "delete") {
      const targetId = String(body.addressId || "").trim();
      const filtered = currentList.filter((a) => a.id !== targetId);
      if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
        filtered[0].isDefault = true;
      }
      user.savedAddresses = filtered;
      await user.save();
      return NextResponse.json({ success: true, addresses: filtered });
    }

    const sanitized = sanitizeAddressInput(body.address);
    if (!sanitized) {
      return NextResponse.json(
        { error: "Manzil ma'lumotlari noto'g'ri (O'zbekiston hududida bo'lishi kerak)" },
        { status: 400 }
      );
    }

    const existingIdx = currentList.findIndex((a) => a.id === sanitized.id);
    let nextList: SavedAddress[];
    if (existingIdx >= 0) {
      nextList = currentList.map((a, idx) => (idx === existingIdx ? sanitized : a));
    } else {
      if (currentList.length >= 10) {
        return NextResponse.json(
          { error: "Maksimal 10 ta manzil saqlash mumkin" },
          { status: 400 }
        );
      }
      nextList = [...currentList, sanitized];
    }

    if (sanitized.isDefault || nextList.length === 1) {
      nextList = nextList.map((a) => ({
        ...a,
        isDefault: a.id === sanitized.id,
      }));
    } else if (!nextList.some((a) => a.isDefault)) {
      nextList[0].isDefault = true;
    }

    user.savedAddresses = nextList;
    await user.save();

    return NextResponse.json({
      success: true,
      addresses: nextList,
      savedAddress: sanitized,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Manzilni saqlashda xatolik" },
      { status: 500 }
    );
  }
}
