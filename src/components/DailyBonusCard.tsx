import React, { useEffect, useState } from 'react';
import { Gift, Check, Loader2, Flame, Crown, Lock, Sparkles } from 'lucide-react';
import { DailyBonusStatus, User } from '../types';
import { getEffectiveVipStatus } from '../utils/vip';

export const DailyBonusCard: React.FC<{
  currentUser: User | null;
  onPointsUpdated?: (newPoints: number) => void;
  onOpenVipModal?: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ currentUser, onPointsUpdated, onOpenVipModal, notify }) => {
  const [status, setStatus] = useState<DailyBonusStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const localVip = getEffectiveVipStatus(currentUser);
  const effectiveTier = status?.vipTier || localVip.tier;
  const isDiamond = effectiveTier === 'DIAMOND';
  const isAnyVip = effectiveTier !== 'NONE';
  const pointsBalance = status?.discountPoints ?? Math.max(0, Math.round(Number(currentUser?.discountPoints) || 0));
  const pointValueUzs = status?.pointValueUzs || 100;

  const load = async () => {
    if (!currentUser?.telegramId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/bonus/daily', {
        headers: { 'x-user-id': currentUser.telegramId },
      });
      const data = await res.json();
      if (res.ok && data?.status) {
        setStatus(data.status);
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [currentUser?.telegramId, localVip.tier]);

  const handleClaim = async () => {
    if (!currentUser?.telegramId || claiming) return;
    if (!isDiamond) {
      notify('Kunlik skidka bonusi faqat DIAMOND VIP mijozlar uchun beriladi', 'info');
      onOpenVipModal?.();
      return;
    }
    setClaiming(true);
    try {
      const res = await fetch('/api/bonus/daily', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.telegramId,
        },
        body: JSON.stringify({ userId: currentUser.telegramId }),
      });
      const data = await res.json();
      if (data?.status) {
        setStatus(data.status);
        onPointsUpdated?.(data.status.discountPoints);
      }
      if (!res.ok || data?.alreadyClaimed) {
        notify(data?.error || 'Bugungi skidka bonusi allaqachon olingan', 'info');
        return;
      }
      notify(
        `+${Number(data.claimedAmount).toLocaleString()} Skidka ball qo'shildi! (${(Number(data.claimedAmount) * pointValueUzs).toLocaleString()} so'm chegirma qiymati)`,
        'success'
      );
    } catch (e: any) {
      notify(e?.message || 'Bonus olishda xatolik', 'error');
    } finally {
      setClaiming(false);
    }
  };

  if (!currentUser) return null;

  return (
    <section className="yuyu-glass rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles size={18} className="text-cyan-500 dark:text-cyan-400" />
            <span>Kunlik Skidka Ballari</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pul emas — maxsus chegirma valyutasi (1 ball = {pointValueUzs} so'm skidka). Barcha VIP obunalarda ishlatiladi.
          </p>
        </div>

        <div className="text-right">
          {isDiamond && status && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
              <Flame size={13} className="text-amber-500" />
              <span className="tabular-nums">{status.currentStreak} kun ketma-ket</span>
            </p>
          )}
          <p className="font-mono tabular-nums text-sm font-bold text-cyan-700 dark:text-cyan-300">
            {pointsBalance.toLocaleString()} ball
          </p>
          {pointsBalance > 0 && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
              ≈ {(pointsBalance * pointValueUzs).toLocaleString()} so'm skidka
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-6 flex justify-center">
          <Loader2 size={18} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {(status?.schedule || []).map((item) => {
              const completed =
                isDiamond &&
                status &&
                item.day <= status.currentStreak &&
                (status.claimedToday || item.day < status.nextRewardDay);
              const isTodayTarget =
                isDiamond && status && !status.claimedToday && item.day === status.nextRewardDay;
              return (
                <div
                  key={item.day}
                  className={`rounded-xl p-2 text-center border transition-colors ${
                    completed
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                      : isTodayTarget
                      ? 'bg-cyan-50/90 dark:bg-cyan-950/40 border-cyan-500'
                      : 'bg-white/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60 opacity-85'
                  }`}
                >
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{item.label}</p>
                  <div className="my-1 flex justify-center">
                    {completed ? (
                      <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                    ) : isDiamond ? (
                      <Gift
                        size={14}
                        className={isTodayTarget ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400'}
                      />
                    ) : (
                      <Lock size={13} className="text-slate-400" />
                    )}
                  </div>
                  <p className="text-[10px] font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    +{item.amount}
                  </p>
                </div>
              );
            })}
          </div>

          {!isDiamond ? (
            <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-cyan-400/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
              <div className="space-y-0.5">
                <p className="text-xs font-bold flex items-center gap-1.5 text-cyan-300">
                  <Crown size={14} />
                  <span>Kunlik bonus faqat DIAMOND VIP uchun</span>
                </p>
                <p className="text-[11px] text-slate-300">
                  {isAnyVip
                    ? `Sizning maqomingiz: ${effectiveTier} VIP. Mavjud skidka ballaringizni xaridda chegirma sifatida ishlatishingiz mumkin.`
                    : "Oddiy mijozlarga skidka ballari berilmaydi va ishlatilmaydi. VIP maqomiga o'ting."}
                </p>
              </div>
              {onOpenVipModal && (
                <button
                  type="button"
                  onClick={onOpenVipModal}
                  className="min-h-[38px] px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  VIP haqida
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={status?.claimedToday || claiming}
              onClick={handleClaim}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                status?.claimedToday
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                  : 'bg-[#0F294A] hover:bg-[#163A66] dark:bg-cyan-600 dark:hover:bg-cyan-500 text-white'
              }`}
            >
              {claiming ? (
                <Loader2 size={16} className="animate-spin" />
              ) : status?.claimedToday ? (
                <>
                  <Check size={16} />
                  <span>Bugungi skidka ballari olindi — ertaga qaytib keling</span>
                </>
              ) : (
                <>
                  <Gift size={16} />
                  <span>+{status?.nextRewardAmount || 10} Skidka ball olish</span>
                </>
              )}
            </button>
          )}
        </>
      )}
    </section>
  );
};
