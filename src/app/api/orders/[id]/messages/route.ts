import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import OrderMessageModel from "@/models/OrderMessage";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";
import { publishOrderChatEvent } from "@/lib/orderChatBus";
import { sendWebPushToUsers } from "@/lib/webPush";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeChatImage(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const val = raw.trim();
  if (!val || val.length > 2_500_000) return "";
  if (
    val.startsWith("https://") ||
    val.startsWith("http://") ||
    val.startsWith("/api/") ||
    val.startsWith("data:image/")
  ) {
    return val;
  }
  return "";
}

async function authorizeOrderChat(request: NextRequest, orderId: string) {
  const db = await getDb();
  const order = await db.collection("orders").findOne({ id: orderId });
  if (!order) {
    return { error: NextResponse.json({ error: "Buyurtma topilmadi" }, { status: 404 }) };
  }

  const adminDevice = await verifyNextAdminDevice(request);
  if (adminDevice) {
    return { order, role: "admin" as const, actorId: String(adminDevice.id || "admin"), db };
  }

  const userId = (
    request.headers.get("x-user-id") ||
    request.nextUrl.searchParams.get("userId") ||
    ""
  ).trim();

  if (!userId) {
    return { error: NextResponse.json({ error: "Tizimga kirish talab qilinadi" }, { status: 401 }) };
  }

  const matchesOwner =
    String(order.userId || "") === userId ||
    String(order.telegramId || "") === userId;

  if (!matchesOwner) {
    return {
      error: NextResponse.json({ error: "Bu buyurtma chatiga ruxsat yo'q" }, { status: 403 }),
    };
  }

  return { order, role: "customer" as const, actorId: userId, db };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ success: true, messages: [] });
    }
    const { id: orderId } = await context.params;
    const auth = await authorizeOrderChat(request, orderId);
    if ("error" in auth && auth.error) return auth.error;

    await connectToDatabase();
    const afterMs = Number(request.nextUrl.searchParams.get("after") || 0);
    const query: Record<string, any> = { orderId };
    if (Number.isFinite(afterMs) && afterMs > 0) {
      query.createdAtMs = { $gt: afterMs };
    }

    const messages = await OrderMessageModel.find(query, { _id: 0 })
      .sort({ createdAtMs: 1 })
      .limit(200)
      .lean();

    // Mark incoming messages as read for the viewing party
    if (auth.role === "admin") {
      await OrderMessageModel.updateMany(
        { orderId, senderRole: "customer", readByAdmin: false },
        { $set: { readByAdmin: true } }
      );
      publishOrderChatEvent({
        type: "read",
        orderId,
        readBy: "admin",
        timestamp: Date.now(),
      });
    } else {
      await OrderMessageModel.updateMany(
        { orderId, senderRole: "admin", readByCustomer: false },
        { $set: { readByCustomer: true } }
      );
      publishOrderChatEvent({
        type: "read",
        orderId,
        readBy: "customer",
        timestamp: Date.now(),
      });
    }

    return NextResponse.json({ success: true, messages, role: auth.role });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xabarlarni yuklashda xatolik" }, { status: 500 });
  }
}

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
    const { id: orderId } = await context.params;
    const auth = await authorizeOrderChat(request, orderId);
    if ("error" in auth && auth.error) return auth.error;

    await connectToDatabase();
    const body = await request.json();
    const text = String(body?.text || "").trim().slice(0, 2000);
    const imageUrl = sanitizeChatImage(body?.imageUrl);
    const clientMessageId = String(body?.clientMessageId || "").trim().slice(0, 120);
    const senderName = String(
      auth.role === "admin"
        ? body?.senderName || "YUYU Admin"
        : body?.senderName || auth.order?.username || "Mijoz"
    )
      .trim()
      .slice(0, 120);

    if (!text && !imageUrl) {
      return NextResponse.json({ error: "Xabar matni yoki rasm kiriting" }, { status: 400 });
    }

    // Idempotent duplicate check using clientMessageId
    if (clientMessageId) {
      const existing = await OrderMessageModel.findOne(
        { orderId, clientMessageId },
        { _id: 0 }
      ).lean();
      if (existing) {
        return NextResponse.json({ success: true, message: existing, deduplicated: true });
      }
    }

    const now = Date.now();
    const messageDoc = {
      id: `MSG-${now}-${Math.random().toString(36).slice(2, 7)}`,
      orderId,
      clientMessageId: clientMessageId || "",
      senderRole: auth.role,
      senderId: auth.actorId,
      senderName,
      text,
      imageUrl,
      readByAdmin: auth.role === "admin",
      readByCustomer: auth.role === "customer",
      createdAtMs: now,
    };

    await OrderMessageModel.create(messageDoc);

    // Real-time SSE broadcast
    publishOrderChatEvent({
      type: "message",
      orderId,
      message: messageDoc,
      timestamp: now,
    });

    // Best-effort Web Push notification to the counterparty
    if (auth.role === "admin") {
      const targetIds = [String(auth.order.userId || ""), String(auth.order.telegramId || "")].filter(Boolean);
      if (targetIds.length > 0) {
        sendWebPushToUsers(targetIds, {
          title: `Buyurtma #${orderId} bo'yicha javob`,
          body: text || "Admin rasm yubordi",
          url: `/?orderChat=${encodeURIComponent(orderId)}`,
          tag: `order-chat-${orderId}`,
        }).catch(() => {});
      }
    }

    return NextResponse.json({ success: true, message: messageDoc });
  } catch (err: any) {
    if (err?.code === 11000) {
      const body = await request.clone().json().catch(() => ({}));
      const { id: orderId } = await context.params;
      const existing = await OrderMessageModel.findOne(
        { orderId, clientMessageId: String(body?.clientMessageId || "") },
        { _id: 0 }
      ).lean();
      if (existing) {
        return NextResponse.json({ success: true, message: existing, deduplicated: true });
      }
    }
    return NextResponse.json({ error: err?.message || "Xabar yuborishda xatolik" }, { status: 500 });
  }
}
