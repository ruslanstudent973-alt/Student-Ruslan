import { NextRequest, NextResponse } from "next/server";
import connectToDatabase, { getDb, isMongoConfigured } from "@/lib/mongodb";
import BonusLedgerModel from "@/models/BonusLedger";
import { enforceApiSecurity } from "@/lib/securityEngine";
import {
  DAILY_BONUS_SCHEDULE,
  getPreviousDayKey,
  getTashkentDayKey,
} from "@/lib/csvExport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function computeStreakState(userId: string) {
  const dayKey = getTashkentDayKey();
  const prevDayKey = getPreviousDayKey(dayKey);

  const recentCheckins = await BonusLedgerModel.find(
    { userId, type: "daily_checkin" },
    { _id: 0 }
  )
    .sort({ createdAtMs: -1 })
    .limit(14)
    .lean();

  const latest = recentCheckins[0] || null;
  const claimedToday = Boolean(latest && latest.dayKey === dayKey);

  let currentStreak = 0;
  if (latest) {
    if (latest.dayKey === dayKey || latest.dayKey === prevDayKey) {
      currentStreak = Math.min(7, Math.max(1, Number(latest.streakDay) || 1));
    }
  }

  const nextRewardDay = claimedToday
    ? currentStreak >= 7
      ? 1
      : currentStreak + 1
    : latest && latest.dayKey === prevDayKey
    ? currentStreak >= 7
      ? 1
      : currentStreak + 1
    : 1;

  const nextScheduleItem =
    DAILY_BONUS_SCHEDULE.find((s) => s.day === nextRewardDay) || DAILY_BONUS_SCHEDULE[0];

  const history = await BonusLedgerModel.find({ userId }, { _id: 0 })
    .sort({ createdAtMs: -1 })
    .limit(15)
    .lean();

  const db = await getDb();
  const user = await db.collection("users").findOne(
    { $or: [{ telegramId: userId }, { phoneNumber: userId }] },
    { projection: { cashbackBalance: 1 } }
  );

  return {
    dayKey,
    claimedToday,
    currentStreak,
    nextRewardDay,
    nextRewardAmount: nextScheduleItem.amount,
    cashbackBalance: Math.max(0, Number(user?.cashbackBalance) || 0),
    schedule: [...DAILY_BONUS_SCHEDULE],
    history,
  };
}

export async function GET(request: NextRequest) {
  try {
    const userId = (
      request.headers.get("x-user-id") ||
      request.nextUrl.searchParams.get("userId") ||
      ""
    ).trim();
    if (!userId || !isMongoConfigured()) {
      return NextResponse.json({
        success: true,
        status: {
          dayKey: getTashkentDayKey(),
          claimedToday: false,
          currentStreak: 0,
          nextRewardDay: 1,
          nextRewardAmount: DAILY_BONUS_SCHEDULE[0].amount,
          cashbackBalance: 0,
          schedule: [...DAILY_BONUS_SCHEDULE],
          history: [],
        },
      });
    }
    await connectToDatabase();
    const status = await computeStreakState(userId);
    return NextResponse.json({ success: true, status });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Bonus holatini yuklashda xatolik" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const blocked = await enforceApiSecurity(request);
  if (blocked) return blocked;
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: "Ma'lumotlar bazasi sozlanmagan" }, { status: 503 });
    }
    const body = await request.json().catch(() => ({}));
    const userId = String(body?.userId || request.headers.get("x-user-id") || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "Bonus olish uchun tizimga kiring" }, { status: 401 });
    }

    await connectToDatabase();
    const db = await getDb();
    const user = await db.collection("users").findOne({
      $or: [{ telegramId: userId }, { phoneNumber: userId }],
    });
    if (!user) {
      return NextResponse.json({ error: "Foydalanuvchi topilmadi" }, { status: 404 });
    }

    const current = await computeStreakState(userId);
    if (current.claimedToday) {
      return NextResponse.json({
        success: false,
        alreadyClaimed: true,
        error: "Bugungi bonus allaqachon olingan. Ertaga qaytib keling!",
        status: current,
      });
    }

    const now = Date.now();
    const entry = {
      id: `BNS-${now}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      dayKey: current.dayKey,
      streakDay: current.nextRewardDay,
      amount: current.nextRewardAmount,
      type: "daily_checkin" as const,
      note: `${current.nextRewardDay}-kunlik kirish bonusi`,
      createdAtMs: now,
    };

    try {
      await BonusLedgerModel.create(entry);
    } catch (e: any) {
      if (e?.code === 11000) {
        const refreshed = await computeStreakState(userId);
        return NextResponse.json({
          success: false,
          alreadyClaimed: true,
          error: "Bugungi bonus allaqachon olingan.",
          status: refreshed,
        });
      }
      throw e;
    }

    await db.collection("users").updateOne(
      { _id: user._id },
      { $inc: { cashbackBalance: entry.amount } }
    );

    const updatedStatus = await computeStreakState(userId);
    return NextResponse.json({
      success: true,
      claimedAmount: entry.amount,
      streakDay: entry.streakDay,
      status: updatedStatus,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Bonus olishda xatolik" }, { status: 500 });
  }
}
