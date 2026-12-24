import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import OrderMessageModel from "@/models/OrderMessage";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { subscribeOrderChat } from "@/lib/orderChatBus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isMongoConfigured()) {
    return NextResponse.json({ error: "Ma'lumotlar bazasi sozlanmagan" }, { status: 503 });
  }

  const { id: orderId } = await context.params;
  const db = await getDb();
  const order = await db.collection("orders").findOne({ id: orderId });
  if (!order) {
    return NextResponse.json({ error: "Buyurtma topilmadi" }, { status: 404 });
  }

  const adminTokenParam = (request.nextUrl.searchParams.get("adminToken") || "").trim();
  const reqWithHeader =
    adminTokenParam && !request.headers.get("x-admin-device-token")
      ? new NextRequest(request.url, {
          headers: { ...Object.fromEntries(request.headers), "x-admin-device-token": adminTokenParam },
        })
      : request;

  const adminDevice = await verifyNextAdminDevice(reqWithHeader);
  const userId = (
    request.headers.get("x-user-id") ||
    request.nextUrl.searchParams.get("userId") ||
    ""
  ).trim();

  const isOwner =
    Boolean(userId) &&
    (String(order.userId || "") === userId || String(order.telegramId || "") === userId);

  if (!adminDevice && !isOwner) {
    return NextResponse.json({ error: "Ruxsat berilmagan" }, { status: 403 });
  }

  const afterMs = Number(request.nextUrl.searchParams.get("after") || 0);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream already closed
        }
      };

      sendEvent("connected", { orderId, timestamp: Date.now() });

      // Replay missed messages since reconnect cursor
      if (Number.isFinite(afterMs) && afterMs > 0) {
        try {
          await connectToDatabase();
          const missed = await OrderMessageModel.find(
            { orderId, createdAtMs: { $gt: afterMs } },
            { _id: 0 }
          )
            .sort({ createdAtMs: 1 })
            .limit(100)
            .lean();
          for (const msg of missed) {
            sendEvent("message", { type: "message", orderId, message: msg, timestamp: msg.createdAtMs });
          }
        } catch {
          // Continue live stream even if replay fails
        }
      }

      const unsubscribe = subscribeOrderChat(orderId, (payload) => {
        sendEvent(payload.type, payload);
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20000);

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
