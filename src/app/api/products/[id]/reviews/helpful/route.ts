import { NextRequest, NextResponse } from "next/server";
import { getDb, isMongoConfigured } from "@/lib/mongodb";
import { enforceApiSecurity } from "@/lib/securityEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "Ma'lumotlar bazasi sozlanmagan" }, { status: 503 });
    }
    const { id } = await context.params;
    const body = await request.json();
    const reviewId = String(body?.reviewId || "").trim();
    const userId = String(body?.userId || request.headers.get("x-user-id") || "").trim();
    if (!reviewId || !userId) {
      return NextResponse.json({ error: "Sharh ID va foydalanuvchi ID kerak" }, { status: 400 });
    }

    const db = await getDb();
    const prodCol = db.collection("products");
    const product = await prodCol.findOne({ id });
    if (!product) {
      return NextResponse.json({ error: "Mahsulot topilmadi" }, { status: 404 });
    }

    const reviews = Array.isArray(product.reviews) ? [...product.reviews] : [];
    const idx = reviews.findIndex((r: any) => r?.id === reviewId);
    if (idx === -1) {
      return NextResponse.json({ error: "Sharh topilmadi" }, { status: 404 });
    }

    const currentHelpful: string[] = Array.isArray(reviews[idx].helpfulUserIds)
      ? reviews[idx].helpfulUserIds.map(String)
      : [];
    const exists = currentHelpful.includes(userId);
    const updatedHelpful = exists
      ? currentHelpful.filter((u) => u !== userId)
      : [...currentHelpful, userId];

    reviews[idx] = { ...reviews[idx], helpfulUserIds: updatedHelpful };
    await prodCol.updateOne({ id }, { $set: { reviews } });

    return NextResponse.json({
      success: true,
      reviewId,
      helpfulUserIds: updatedHelpful,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xatolik yuz berdi" }, { status: 500 });
  }
}
