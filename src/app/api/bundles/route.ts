import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import BundleModel from "@/models/Bundle";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ success: true, bundles: [] });
    }
    await connectToDatabase();
    const includeInactive = request.nextUrl.searchParams.get("all") === "1";
    const filter = includeInactive ? {} : { active: true };
    if (includeInactive) {
      const admin = await verifyNextAdminDevice(request);
      if (!admin) {
        return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
      }
    }
    const bundles = await BundleModel.find(filter, { _id: 0 })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const now = Date.now();
    const filtered = includeInactive
      ? bundles
      : bundles.filter((b) => !b.expiresAt || new Date(b.expiresAt).getTime() > now);
    return NextResponse.json({ success: true, bundles: filtered });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "To'plamlarni yuklashda xatolik" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;
  try {
    const admin = await verifyNextAdminDevice(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
    }
    await connectToDatabase();
    const body = await request.json();
    const title = String(body?.title || "").trim().slice(0, 140);
    const description = String(body?.description || "").trim().slice(0, 400);
    const productIds = Array.isArray(body?.productIds)
      ? Array.from(new Set(body.productIds.map((p: unknown) => String(p || "").trim()).filter(Boolean))).slice(0, 4)
      : [];
    const discountType = body?.discountType === "fixed" ? "fixed" : "percent";
    const rawVal = Number(body?.discountValue) || 0;
    const discountValue =
      discountType === "percent" ? Math.min(80, Math.max(1, Math.round(rawVal))) : Math.max(1000, Math.round(rawVal));

    if (!title || productIds.length < 2) {
      return NextResponse.json(
        { error: "To'plam nomi va kamida 2 ta mahsulot tanlanishi kerak" },
        { status: 400 }
      );
    }

    const id = String(body?.id || `BND-${Date.now().toString(36).toUpperCase()}`).trim();
    const doc = await BundleModel.findOneAndUpdate(
      { id },
      {
        $set: {
          id,
          title,
          description,
          productIds,
          discountType,
          discountValue,
          active: body?.active !== false,
          expiresAt: body?.expiresAt ? String(body.expiresAt).trim() : null,
        },
      },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean();

    return NextResponse.json({ success: true, bundle: doc });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "To'plamni saqlashda xatolik" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;
  try {
    const admin = await verifyNextAdminDevice(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
    }
    const id = (request.nextUrl.searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "To'plam ID ko'rsatilmagan" }, { status: 400 });
    }
    await connectToDatabase();
    await BundleModel.deleteOne({ id });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "To'plamni o'chirishda xatolik" }, { status: 500 });
  }
}
