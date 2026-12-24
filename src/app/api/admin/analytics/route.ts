import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import BonusLedgerModel from "@/models/BonusLedger";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { buildSafeCsv } from "@/lib/csvExport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseDateBounds(request: NextRequest) {
  const preset = request.nextUrl.searchParams.get("range") || "30d";
  const fromParam = request.nextUrl.searchParams.get("from");
  const toParam = request.nextUrl.searchParams.get("to");
  const now = Date.now();

  let startMs = now - 30 * 86400000;
  let endMs = now + 86400000;

  if (preset === "today") {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    startMs = d.getTime();
  } else if (preset === "7d") {
    startMs = now - 7 * 86400000;
  } else if (preset === "90d") {
    startMs = now - 90 * 86400000;
  } else if (preset === "all") {
    startMs = 0;
  } else if (preset === "custom" && fromParam) {
    const parsedFrom = Date.parse(fromParam);
    if (!Number.isNaN(parsedFrom)) startMs = parsedFrom;
    if (toParam) {
      const parsedTo = Date.parse(toParam);
      if (!Number.isNaN(parsedTo)) endMs = parsedTo + 86400000;
    }
  }

  return { startMs, endMs, preset };
}

export async function GET(request: NextRequest) {
  try {
    const admin = await verifyNextAdminDevice(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin ruxsati talab qilinadi" }, { status: 403 });
    }
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "Ma'lumotlar bazasi sozlanmagan" }, { status: 503 });
    }

    await connectToDatabase();
    const db = await getDb();
    const { startMs, endMs, preset } = parseDateBounds(request);
    const statusFilter = (request.nextUrl.searchParams.get("status") || "all").trim();
    const exportType = (request.nextUrl.searchParams.get("export") || "").trim();

    const orderQuery: Record<string, any> = {
      timestamp: { $gte: startMs, $lte: endMs },
    };
    if (statusFilter && statusFilter !== "all") {
      orderQuery.status = statusFilter;
    }

    const [orders, users, bonusEntries] = await Promise.all([
      db.collection("orders").find(orderQuery, { projection: { _id: 0 } }).sort({ timestamp: -1 }).toArray(),
      db.collection("users").find({}, { projection: { _id: 0, password: 0 } }).toArray(),
      BonusLedgerModel.find(
        { type: "daily_checkin", createdAtMs: { $gte: startMs, $lte: endMs } },
        { _id: 0 }
      ).lean(),
    ]);

    const validOrders = orders.filter((o) => o.status !== "cancelled");
    const totalSalesRevenue = validOrders.reduce((s, o) => s + (Number(o.price) || 0), 0);
    const totalCargoRevenue = validOrders.reduce((s, o) => s + (Number(o.cargoFeeUzs) || 0), 0);
    const paidCargoRevenue = validOrders
      .filter((o) => o.cargoPaymentStatus === "paid")
      .reduce((s, o) => s + (Number(o.cargoFeeUzs) || 0), 0);
    const totalBundleDiscounts = validOrders.reduce((s, o) => s + (Number(o.bundleDiscount) || 0), 0);
    const totalCashbackUsed = validOrders.reduce((s, o) => s + (Number(o.cashbackUsed) || 0), 0);
    const totalBonusesDistributed = bonusEntries.reduce((s, b) => s + (Number(b.amount) || 0), 0);

    const avgOrderValue =
      validOrders.length > 0 ? Math.round(totalSalesRevenue / validOrders.length) : 0;

    // Status distribution
    const statusCounts: Record<string, number> = {
      pending: 0,
      verifying: 0,
      paid: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      const st = String(o.status || "pending");
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }

    // Repeat buyer rate
    const buyerOrderCounts = new Map<string, number>();
    const buyerTotals = new Map<string, { name: string; count: number; spent: number; cargo: number; lastDate: string }>();
    for (const o of validOrders) {
      const uid = String(o.userId || o.telegramId || "unknown");
      buyerOrderCounts.set(uid, (buyerOrderCounts.get(uid) || 0) + 1);
      const prev = buyerTotals.get(uid) || {
        name: String(o.username || "Mijoz"),
        count: 0,
        spent: 0,
        cargo: 0,
        lastDate: String(o.date || ""),
      };
      prev.count += 1;
      prev.spent += Number(o.price) || 0;
      prev.cargo += Number(o.cargoFeeUzs) || 0;
      if (!prev.lastDate && o.date) prev.lastDate = String(o.date);
      buyerTotals.set(uid, prev);
    }
    const uniqueBuyers = buyerOrderCounts.size;
    const repeatBuyers = Array.from(buyerOrderCounts.values()).filter((c) => c >= 2).length;
    const repeatBuyerRate =
      uniqueBuyers > 0 ? Number(((repeatBuyers / uniqueBuyers) * 100).toFixed(1)) : 0;

    // Top products breakdown (supports multi-item orders)
    const productStats = new Map<
      string,
      { productId: string; name: string; qty: number; revenue: number; orders: number }
    >();
    for (const o of validOrders) {
      const items =
        Array.isArray(o.items) && o.items.length > 0
          ? o.items
          : [
              {
                productId: o.productId,
                productName: o.productName,
                quantity: 1,
                price: o.price,
              },
            ];
      for (const item of items) {
        const pid = String(item.productId || item.productName || "unknown");
        const prev = productStats.get(pid) || {
          productId: pid,
          name: String(item.productName || "Mahsulot"),
          qty: 0,
          revenue: 0,
          orders: 0,
        };
        const q = Math.max(1, Number(item.quantity) || 1);
        prev.qty += q;
        prev.revenue += Number(item.price) || 0;
        prev.orders += 1;
        productStats.set(pid, prev);
      }
    }
    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 20);

    // Daily time-series for Recharts
    const dayMap = new Map<string, { day: string; sales: number; cargo: number; orders: number }>();
    for (const o of validOrders) {
      const day = new Date(Number(o.timestamp) || Date.now()).toISOString().slice(0, 10);
      const prev = dayMap.get(day) || { day, sales: 0, cargo: 0, orders: 0 };
      prev.sales += Number(o.price) || 0;
      prev.cargo += Number(o.cargoFeeUzs) || 0;
      prev.orders += 1;
      dayMap.set(day, prev);
    }
    const series = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));

    // Safe UTF-8 BOM CSV exports
    if (exportType) {
      let csv = "";
      let filename = `yuyu-${exportType}-${new Date().toISOString().slice(0, 10)}.csv`;

      if (exportType === "orders") {
        csv = buildSafeCsv(
          [
            "Buyurtma ID",
            "Sana",
            "Mijoz",
            "Holati",
            "Mahsulotlar",
            "O'lcham",
            "Savdo summasi (so'm)",
            "To'plam chegirmasi (so'm)",
            "Ishlatilgan bonus (so'm)",
            "Kargo haqi (so'm)",
            "Kargo holati",
            "Trek raqam",
            "Manzil",
          ],
          orders.map((o) => [
            o.id,
            o.date || new Date(o.timestamp || Date.now()).toLocaleDateString("uz-UZ"),
            o.username,
            o.status,
            Array.isArray(o.items) && o.items.length > 0
              ? o.items.map((it: any) => `${it.productName} x${it.quantity || 1}`).join(" | ")
              : o.productName,
            o.selectedSize || o.size || "Standard",
            Number(o.price) || 0,
            Number(o.bundleDiscount) || 0,
            Number(o.cashbackUsed) || 0,
            Number(o.cargoFeeUzs) || 0,
            o.cargoPaymentStatus || "pending_weighing",
            o.trackingCode || o.trackNumber || "",
            o.address || "",
          ])
        );
      } else if (exportType === "products") {
        csv = buildSafeCsv(
          ["Mahsulot ID", "Nomi", "Sotilgan dona", "Buyurtmalar soni", "Tushum (so'm)"],
          Array.from(productStats.values())
            .sort((a, b) => b.revenue - a.revenue)
            .map((p) => [p.productId, p.name, p.qty, p.orders, p.revenue])
        );
      } else if (exportType === "cargo") {
        csv = buildSafeCsv(
          [
            "Buyurtma ID",
            "Mijoz",
            "Trek raqam",
            "Usul",
            "Vazn (kg)",
            "Tarif (so'm/kg)",
            "Kargo summa (so'm)",
            "To'lov holati",
            "Bosqich",
          ],
          orders.map((o) => [
            o.id,
            o.username,
            o.trackingCode || o.trackNumber || "",
            o.cargoMethod || "avto",
            Number(o.cargoWeightKg) || 0,
            Number(o.cargoRatePerKg) || 0,
            Number(o.cargoFeeUzs) || 0,
            o.cargoPaymentStatus || "pending_weighing",
            Number(o.cargoStatus) || 1,
          ])
        );
      } else if (exportType === "customers") {
        const userMap = new Map(
          users.map((u) => [String(u.telegramId || u.phoneNumber || ""), u])
        );
        csv = buildSafeCsv(
          [
            "Foydalanuvchi ID",
            "Ism",
            "Telefon",
            "VIP daraja",
            "Buyurtmalar soni",
            "Jami xarid (so'm)",
            "Kargo (so'm)",
            "Bonus balansi (so'm)",
            "Oxirgi buyurtma",
          ],
          Array.from(buyerTotals.entries()).map(([uid, stats]) => {
            const u = userMap.get(uid);
            return [
              uid,
              u?.username || stats.name,
              u?.phoneNumber || "",
              u?.vipTier || "NONE",
              stats.count,
              stats.spent,
              stats.cargo,
              Number(u?.cashbackBalance) || 0,
              stats.lastDate,
            ];
          })
        );
      } else {
        return NextResponse.json({ error: "Noto'g'ri eksport turi" }, { status: 400 });
      }

      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({
      success: true,
      range: preset,
      summary: {
        totalOrders: orders.length,
        validOrdersCount: validOrders.length,
        totalSalesRevenue,
        totalCargoRevenue,
        paidCargoRevenue,
        totalBundleDiscounts,
        totalCashbackUsed,
        totalBonusesDistributed,
        avgOrderValue,
        uniqueBuyers,
        repeatBuyers,
        repeatBuyerRate,
        totalUsers: users.length,
      },
      statusCounts,
      series,
      topProducts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Tahlilni yuklashda xatolik" }, { status: 500 });
  }
}
