import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import connectToDatabase, { isMongoConfigured } from "@/lib/mongodb";
import { verifyNextAdminDevice } from "@/lib/adminAuth";
import { enforceApiSecurity } from "@/lib/securityEngine";
import OrderModel from "@/models/Order";
import StoreConfigModel from "@/models/StoreConfig";
import { sendWebPushToUsers } from "@/lib/webPush";
import {
  calculateDistanceDeliveryFee,
  getCombinedOrderDueUzs,
  resolveDistanceTariff,
} from "@/lib/distanceDelivery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ORDER_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const TRACKING_CODE_PATTERN = /^[a-zA-Z0-9._\-\s/#]{0,80}$/;
const TELEGRAM_CHAT_ID_PATTERN = /^-?\d{5,20}$/;
const SAFE_URL_PATTERN = /^(https:\/\/|\/api\/|data:image\/)/i;

function isValidOrderId(raw: string): boolean {
  return ORDER_ID_PATTERN.test(raw);
}

function buildOrderLookupQuery(orderId: string): Record<string, unknown> {
  if (mongoose.Types.ObjectId.isValid(orderId) && /^[a-fA-F0-9]{24}$/.test(orderId)) {
    return {
      $or: [{ id: orderId }, { _id: new mongoose.Types.ObjectId(orderId) }],
    };
  }
  return { id: orderId };
}

async function resolveCustomerTelegramId(order: any): Promise<string | null> {
  const candidates: string[] = [];
  if (typeof order?.telegramId === "string" && order.telegramId.trim()) {
    candidates.push(order.telegramId.trim());
  }
  if (typeof order?.userId === "string" && order.userId.trim()) {
    candidates.push(order.userId.trim());
  }

  for (const candidate of candidates) {
    if (TELEGRAM_CHAT_ID_PATTERN.test(candidate)) {
      return candidate;
    }
  }

  if (order?.userId && mongoose.connection.db) {
    const userDoc = await mongoose.connection.db.collection("users").findOne(
      {
        $or: [{ telegramId: String(order.userId) }, { phoneNumber: String(order.userId) }],
      },
      { projection: { telegramId: 1 } }
    );
    const dbTgId = typeof userDoc?.telegramId === "string" ? userDoc.telegramId.trim() : "";
    if (TELEGRAM_CHAT_ID_PATTERN.test(dbTgId)) {
      return dbTgId;
    }
  }

  return null;
}

async function sendTelegramMessageSafe(chatId: string, text: string): Promise<boolean> {
  const botToken = (
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.TELEGRAM_TOKEN ||
    ""
  ).trim();
  if (!botToken || !TELEGRAM_CHAT_ID_PATTERN.test(chatId)) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: false,
        }),
        signal: controller.signal,
      }
    );
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function handleCargoPaymentAction(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;

  try {
    const { id: rawId } = await context.params;
    const orderId = (rawId || "").trim();
    if (!isValidOrderId(orderId)) {
      return NextResponse.json({ error: "Noto'g'ri buyurtma identifikatori" }, { status: 400 });
    }

    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "MONGODB_URI sozlanmagan" }, { status: 503 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Noto'g'ri so'rov formati" }, { status: 400 });
    }

    await connectToDatabase();
    const order = await OrderModel.findOne(buildOrderLookupQuery(orderId));
    if (!order) {
      return NextResponse.json({ error: "Buyurtma topilmadi" }, { status: 404 });
    }

    const action = String(body.action || "").trim();

    if (action === "weigh") {
      const adminDevice = await verifyNextAdminDevice(request);
      if (!adminDevice) {
        return NextResponse.json(
          { error: "Faqat ruxsat etilgan admin kargo o'lchovini kirita oladi" },
          { status: 403 }
        );
      }

      const trackingCode = String(body.trackingCode || order.trackingCode || "").trim();
      if (!TRACKING_CODE_PATTERN.test(trackingCode)) {
        return NextResponse.json({ error: "Trek-kod noto'g'ri formatda" }, { status: 400 });
      }

      const cargoWeightKg = Math.max(0, Number(body.cargoWeightKg) || 0);
      const cargoRatePerKg = Math.max(0, Number(body.cargoRatePerKg) || 76800);
      const cargoMethod = body.cargoMethod === "avia" ? "avia" : "avto";
      const cargoFeeUzs = Math.round(cargoWeightKg * cargoRatePerKg);

      const storeConfigDoc = await StoreConfigModel.findOne({ id: "default" })
        .select(
          "navoiyHubLat navoiyHubLng navoiyHubLabel freeDeliveryRadiusKm distanceRatePerKmUzs -_id"
        )
        .lean();
      const tariff = resolveDistanceTariff(storeConfigDoc);

      const hasExplicitSnapshot = Object.prototype.hasOwnProperty.call(
        body,
        "deliveryAddressSnapshot"
      );
      const incomingSnapshot =
        body.deliveryAddressSnapshot && typeof body.deliveryAddressSnapshot === "object"
          ? body.deliveryAddressSnapshot
          : null;
      const snapshot = hasExplicitSnapshot
        ? incomingSnapshot
        : order.deliveryAddressSnapshot || null;

      const rawAdminDist =
        body.distanceFromNavoiyKm !== undefined &&
        body.distanceFromNavoiyKm !== null &&
        body.distanceFromNavoiyKm !== ""
          ? Number(body.distanceFromNavoiyKm)
          : NaN;
      const hasAdminDistOverride = Number.isFinite(rawAdminDist) && rawAdminDist >= 0;

      let distanceKm = 0;
      if (hasAdminDistOverride) {
        distanceKm = Math.max(0, rawAdminDist);
      } else if (snapshot && Number.isFinite(Number(snapshot.distanceFromNavoiyKm))) {
        distanceKm = Math.max(0, Number(snapshot.distanceFromNavoiyKm));
      } else if (hasExplicitSnapshot && incomingSnapshot === null) {
        distanceKm = 0;
      } else if (Number.isFinite(Number(order.distanceFromNavoiyKm))) {
        distanceKm = Math.max(0, Number(order.distanceFromNavoiyKm));
      }

      const shouldChargeDistance = Boolean(snapshot) || (hasAdminDistOverride && distanceKm > 0);
      const distanceFee = shouldChargeDistance
        ? calculateDistanceDeliveryFee(distanceKm, tariff)
        : {
            distanceKm,
            freeRadiusKm: tariff.freeDeliveryRadiusKm,
            billableKm: 0,
            perKmRateUzs: tariff.distanceRatePerKmUzs,
            feeUzs: 0,
            isFreeZone: true,
          };

      const totalCombinedUzs = Math.round(cargoFeeUzs + distanceFee.feeUzs);

      order.trackingCode = trackingCode;
      order.trackNumber = trackingCode;
      order.cargoWeightKg = cargoWeightKg;
      order.cargoRatePerKg = cargoRatePerKg;
      order.cargoMethod = cargoMethod;
      order.cargoFeeUzs = cargoFeeUzs;
      if (hasExplicitSnapshot) {
        const nextSnapshot =
          incomingSnapshot && hasAdminDistOverride
            ? { ...incomingSnapshot, distanceFromNavoiyKm: distanceFee.distanceKm }
            : incomingSnapshot;
        order.deliveryAddressSnapshot = nextSnapshot;
        order.markModified("deliveryAddressSnapshot");
      } else if (hasAdminDistOverride && order.deliveryAddressSnapshot) {
        order.deliveryAddressSnapshot = {
          ...order.deliveryAddressSnapshot,
          distanceFromNavoiyKm: distanceFee.distanceKm,
        };
        order.markModified("deliveryAddressSnapshot");
      }
      order.distanceFromNavoiyKm = distanceFee.distanceKm;
      order.freeRadiusAppliedKm = distanceFee.freeRadiusKm;
      order.billableDistanceKm = distanceFee.billableKm;
      order.distanceRatePerKmUzs = distanceFee.perKmRateUzs;
      order.distanceDeliveryFeeUzs = distanceFee.feeUzs;
      order.totalCargoDeliveryFeeUzs = totalCombinedUzs;
      order.cargoPaymentStatus = "unpaid";
      order.warehouseHoldStatus = "holding_tashkent";
      await order.save();

      const customerTgId = await resolveCustomerTelegramId(order);
      const customerUserId = String(order.userId || "").trim();
      const pushTargets = Array.from(new Set([customerUserId, customerTgId || ""].filter(Boolean)));

      const distLine = snapshot
        ? distanceFee.isFreeZone
          ? `Navoiydan masofa: ${distanceFee.distanceKm} km (bepul zona ≤${distanceFee.freeRadiusKm} km — 0 so'm).`
          : `Navoiydan uyigacha yetkazish: ${distanceFee.distanceKm} km (${distanceFee.billableKm} km × ${distanceFee.perKmRateUzs.toLocaleString()} so'm) = ${distanceFee.feeUzs.toLocaleString()} so'm.`
        : "";
      const msgText = `Buyurtmangiz (#${order.id}) Xitoy omborida tortildi. Trek: ${trackingCode}. Vazni: ${cargoWeightKg} kg. Kargo: ${cargoFeeUzs.toLocaleString()} so'm.${distLine ? " " + distLine : ""} Jami to'lov: ${totalCombinedUzs.toLocaleString()} so'm. To'lov qilinguncha buyurtma Toshkent omborida saqlanadi.`;

      if (customerTgId) {
        await sendTelegramMessageSafe(customerTgId, msgText);
      }
      await sendWebPushToUsers(pushTargets, {
        title: "Kargo va yetkazish to'lovi kutilmoqda",
        body: msgText,
        url: "/?view=orders",
        tag: `yuyu-cargo-unpaid-${order.id}`,
      });

      return NextResponse.json({ success: true, order: order.toObject() });
    }

    if (action === "submit_receipt") {
      const receiptUrl = String(body.cargoReceiptUrl || "").trim();
      if (!SAFE_URL_PATTERN.test(receiptUrl)) {
        return NextResponse.json({ error: "Chek rasmi manzili yaroqsiz" }, { status: 400 });
      }

      const clientUserId = String(body.userId || "").trim();
      const orderUserId = String(order.userId || "").trim();
      const orderTgId = String(order.telegramId || "").trim();
      if (clientUserId && orderUserId && clientUserId !== orderUserId && clientUserId !== orderTgId) {
        return NextResponse.json({ error: "Bu buyurtma sizga tegishli emas" }, { status: 403 });
      }

      order.cargoReceiptUrl = receiptUrl;
      order.cargoPaymentStatus = "verifying";
      order.warehouseHoldStatus = "holding_tashkent";
      await order.save();

      const dueTotal = getCombinedOrderDueUzs(order);
      const adminChatId = (process.env.TELEGRAM_ADMIN_CHAT_ID || process.env.TELEGRAM_CHAT_ID || "").trim();
      if (adminChatId) {
        await sendTelegramMessageSafe(
          adminChatId,
          `Mijoz ${order.username || "Mijoz"} buyurtma (#${order.id}) uchun birlashgan kargo/yetkazish chekini yukladi. Kargo: ${(order.cargoFeeUzs || 0).toLocaleString()} so'm, Yetkazish: ${(order.distanceDeliveryFeeUzs || 0).toLocaleString()} so'm. Jami: ${dueTotal.toLocaleString()} so'm.`
        );
      }

      return NextResponse.json({ success: true, order: order.toObject() });
    }

    if (action === "approve") {
      const adminDevice = await verifyNextAdminDevice(request);
      if (!adminDevice) {
        return NextResponse.json(
          { error: "Faqat ruxsat etilgan admin kargo to'lovini tasdiqlashi mumkin" },
          { status: 403 }
        );
      }

      order.cargoPaymentStatus = "paid";
      order.warehouseHoldStatus = "ready_dispatch_navoiy";
      await order.save();

      const customerTgId = await resolveCustomerTelegramId(order);
      const customerUserId = String(order.userId || "").trim();
      const pushTargets = Array.from(new Set([customerUserId, customerTgId || ""].filter(Boolean)));

      const successMsg = `Buyurtmangiz (#${order.id}) uchun birlashgan kargo va yetkazish to'lovi tasdiqlandi! Buyurtma Navoiydan chiqarishga tayyorlandi.`;
      if (customerTgId) {
        await sendTelegramMessageSafe(customerTgId, successMsg);
      }
      await sendWebPushToUsers(pushTargets, {
        title: "To'lov tasdiqlandi",
        body: successMsg,
        url: "/?view=orders",
        tag: `yuyu-cargo-paid-${order.id}`,
      });

      return NextResponse.json({ success: true, order: order.toObject() });
    }

    if (action === "dispatch_navoiy") {
      const adminDevice = await verifyNextAdminDevice(request);
      if (!adminDevice) {
        return NextResponse.json(
          { error: "Faqat ruxsat etilgan admin Navoiydan chiqarishi mumkin" },
          { status: 403 }
        );
      }
      if (order.cargoPaymentStatus !== "paid") {
        return NextResponse.json(
          { error: "Avval birlashgan kargo va yetkazish to'lovi tasdiqlanishi kerak" },
          { status: 400 }
        );
      }

      const now = new Date();
      order.warehouseHoldStatus = "dispatched_navoiy";
      order.dispatchedFromNavoiyAt = now;
      order.cargoStatus = 4;
      const existingTs =
        order.statusTimestamps && typeof order.statusTimestamps === "object"
          ? order.statusTimestamps
          : {};
      order.statusTimestamps = {
        ...existingTs,
        step4: now,
      };
      await order.save();

      const customerTgId = await resolveCustomerTelegramId(order);
      const customerUserId = String(order.userId || "").trim();
      const pushTargets = Array.from(new Set([customerUserId, customerTgId || ""].filter(Boolean)));

      const addrNote = order.deliveryAddressSnapshot?.formattedAddress
        ? ` Manzil: ${order.deliveryAddressSnapshot.formattedAddress}.`
        : "";
      const dispatchMsg = `Buyurtmangiz (#${order.id}) Navoiydan chiqarilib yuborildi!${addrNote}`;
      if (customerTgId) {
        await sendTelegramMessageSafe(customerTgId, dispatchMsg);
      }
      await sendWebPushToUsers(pushTargets, {
        title: "Navoiydan chiqarilib yuborildi",
        body: dispatchMsg,
        url: "/?view=orders",
        tag: `yuyu-navoiy-dispatch-${order.id}`,
      });

      return NextResponse.json({ success: true, order: order.toObject() });
    }

    return NextResponse.json({ error: "Noto'g'ri amal (action)" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Kargo to'lovi amalda xatolik yuz berdi" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleCargoPaymentAction(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleCargoPaymentAction(request, context);
}
