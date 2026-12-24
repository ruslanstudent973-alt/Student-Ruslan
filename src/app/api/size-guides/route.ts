import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import SizeGuideModel from "@/models/SizeGuide";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ success: true, sizeGuides: [] });
    }
    await connectToDatabase();
    const category = (request.nextUrl.searchParams.get("category") || "").trim();
    if (category) {
      const guide = await SizeGuideModel.findOne(
        { category: { $regex: new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") } },
        { _id: 0 }
      ).lean();
      return NextResponse.json({ success: true, sizeGuide: guide || null });
    }
    const sizeGuides = await SizeGuideModel.find({}, { _id: 0 }).sort({ category: 1 }).lean();
    return NextResponse.json({ success: true, sizeGuides });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "O'lcham jadvallarini yuklashda xatolik" }, { status: 500 });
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
    const category = String(body?.category || "").trim().slice(0, 100);
    const title = String(body?.title || `${category} o'lcham jadvali`).trim().slice(0, 140);
    const columns = Array.isArray(body?.columns)
      ? body.columns.map((c: unknown) => String(c || "").trim()).filter(Boolean).slice(0, 10)
      : [];
    const rows = Array.isArray(body?.rows)
      ? body.rows
          .filter((r: unknown) => Array.isArray(r))
          .map((r: unknown[]) => r.map((cell) => String(cell ?? "").trim()).slice(0, columns.length || 10))
          .filter((r: string[]) => r.some(Boolean))
          .slice(0, 40)
      : [];
    const note = String(body?.note || "").trim().slice(0, 600);

    if (!category || columns.length < 2 || rows.length < 1) {
      return NextResponse.json(
        { error: "Toifa, kamida 2 ta ustun va 1 ta qator bo'lishi kerak" },
        { status: 400 }
      );
    }

    const id = String(body?.id || `SG-${Date.now().toString(36).toUpperCase()}`).trim();
    const doc = await SizeGuideModel.findOneAndUpdate(
      { category },
      { $set: { id, category, title, columns, rows, note } },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean();

    return NextResponse.json({ success: true, sizeGuide: doc });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "O'lcham jadvalini saqlashda xatolik" }, { status: 500 });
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
      return NextResponse.json({ error: "ID ko'rsatilmagan" }, { status: 400 });
    }
    await connectToDatabase();
    await SizeGuideModel.deleteOne({ id });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "O'chirishda xatolik" }, { status: 500 });
  }
}
