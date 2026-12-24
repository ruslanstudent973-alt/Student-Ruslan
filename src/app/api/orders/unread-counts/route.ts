import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import OrderMessageModel from "@/models/OrderMessage";
import { verifyNextAdminDevice } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ success: true, counts: {}, totalUnread: 0, threads: [] });
    }
    await connectToDatabase();
    const db = await getDb();
    const adminDevice = await verifyNextAdminDevice(request);
    const scope = request.nextUrl.searchParams.get("scope") || "customer";

    if (scope === "admin") {
      if (!adminDevice) {
        return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
      }
      const unreadAgg = await OrderMessageModel.aggregate([
        { $match: { senderRole: "customer", readByAdmin: false } },
        { $group: { _id: "$orderId", count: { $sum: 1 } } },
      ]);
      const counts: Record<string, number> = {};
      let totalUnread = 0;
      for (const row of unreadAgg) {
        counts[String(row._id)] = Number(row.count) || 0;
        totalUnread += Number(row.count) || 0;
      }

      // Build latest thread summary list for Admin Inbox
      const latestAgg = await OrderMessageModel.aggregate([
        { $sort: { createdAtMs: -1 } },
        {
          $group: {
            _id: "$orderId",
            lastMessage: { $first: "$text" },
            lastImageUrl: { $first: "$imageUrl" },
            lastSenderRole: { $first: "$senderRole" },
            lastSenderName: { $first: "$senderName" },
            lastAtMs: { $first: "$createdAtMs" },
            messagesCount: { $sum: 1 },
          },
        },
        { $sort: { lastAtMs: -1 } },
        { $limit: 100 },
      ]);

      const orderIds = latestAgg.map((t) => String(t._id));
      const orders = await db
        .collection("orders")
        .find(
          { id: { $in: orderIds } },
          {
            projection: {
              _id: 0,
              id: 1,
              username: 1,
              productName: 1,
              selectedImage: 1,
              selectedColorImage: 1,
              price: 1,
              status: 1,
              date: 1,
            },
          }
        )
        .toArray();
      const orderMap = new Map(orders.map((o) => [String(o.id), o]));

      const threads = latestAgg.map((t) => {
        const orderId = String(t._id);
        return {
          orderId,
          order: orderMap.get(orderId) || null,
          lastMessage: t.lastMessage || (t.lastImageUrl ? "Rasm yuborildi" : ""),
          lastSenderRole: t.lastSenderRole,
          lastSenderName: t.lastSenderName,
          lastAtMs: t.lastAtMs,
          messagesCount: t.messagesCount,
          unreadCount: counts[orderId] || 0,
        };
      });

      return NextResponse.json({ success: true, counts, totalUnread, threads });
    }

    // Customer scope
    const userId = (
      request.headers.get("x-user-id") ||
      request.nextUrl.searchParams.get("userId") ||
      ""
    ).trim();
    if (!userId) {
      return NextResponse.json({ success: true, counts: {}, totalUnread: 0 });
    }
    const myOrders = await db
      .collection("orders")
      .find({ $or: [{ userId }, { telegramId: userId }] }, { projection: { id: 1 } })
      .toArray();
    const myOrderIds = myOrders.map((o) => String(o.id));
    if (myOrderIds.length === 0) {
      return NextResponse.json({ success: true, counts: {}, totalUnread: 0 });
    }

    const unreadAgg = await OrderMessageModel.aggregate([
      {
        $match: {
          orderId: { $in: myOrderIds },
          senderRole: "admin",
          readByCustomer: false,
        },
      },
      { $group: { _id: "$orderId", count: { $sum: 1 } } },
    ]);
    const counts: Record<string, number> = {};
    let totalUnread = 0;
    for (const row of unreadAgg) {
      counts[String(row._id)] = Number(row.count) || 0;
      totalUnread += Number(row.count) || 0;
    }

    return NextResponse.json({ success: true, counts, totalUnread });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Xatolik" }, { status: 500 });
  }
}
