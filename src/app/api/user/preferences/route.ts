import { NextRequest, NextResponse } from "next/server";
import { getDb, isMongoConfigured } from "@/lib/mongodb";
import { enforceApiSecurity } from "@/lib/securityEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const userId = (request.headers.get("x-user-id") || request.nextUrl.searchParams.get("userId") || "").trim();
    if (!userId || !isMongoConfigured()) {
      return NextResponse.json({ success: true, recentlyViewed: [], compareIds: [] });
    }
    const db = await getDb();
    const user = await db.collection("users").findOne(
      { $or: [{ telegramId: userId }, { phoneNumber: userId }] },
      { projection: { recentlyViewed: 1, compareIds: 1 } }
    );
    return NextResponse.json({
      success: true,
      recentlyViewed: Array.isArray(user?.recentlyViewed) ? user.recentlyViewed.slice(0, 20) : [],
      compareIds: Array.isArray(user?.compareIds) ? user.compareIds.slice(0, 4) : [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xatolik" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;
  try {
    const body = await request.json();
    const userId = String(body?.userId || request.headers.get("x-user-id") || "").trim();
    if (!userId || !isMongoConfigured()) {
      return NextResponse.json({ success: true });
    }
    const updates: Record<string, any> = {};
    if (Array.isArray(body?.recentlyViewed)) {
      updates.recentlyViewed = Array.from(
        new Set(body.recentlyViewed.map((x: unknown) => String(x || "").trim()).filter(Boolean))
      ).slice(0, 20);
    }
    if (Array.isArray(body?.compareIds)) {
      updates.compareIds = Array.from(
        new Set(body.compareIds.map((x: unknown) => String(x || "").trim()).filter(Boolean))
      ).slice(0, 4);
    }
    if (Object.keys(updates).length > 0) {
      const db = await getDb();
      await db.collection("users").updateOne(
        { $or: [{ telegramId: userId }, { phoneNumber: userId }] },
        { $set: updates }
      );
    }
    return NextResponse.json({ success: true, ...updates });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xatolik" }, { status: 500 });
  }
}
