import React, { useEffect, useState } from 'react';
import { Gift, Check, Loader2, Flame } from 'lucide-react';
import { DailyBonusStatus, User } from '../types';

export const DailyBonusCard: React.FC<{
  currentUser: User | null;
  onBalanceUpdated?: (newBalance: number) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ currentUser, onBalanceUpdated, notify }) => {
  const [status, setStatus] = useState<DailyBonusStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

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
  }, [currentUser?.telegramId]);

  const handleClaim = async () => {
    if (!currentUser?.telegramId || claiming) return;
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
        onBalanceUpdated?.(data.status.cashbackBalance);
      }
      if (!res.ok || data?.alreadyClaimed) {
        notify(data?.error || 'Bugungi bonus allaqachon olingan', 'info');
        return;
      }
      notify(`+${Number(data.claimedAmount).toLocaleString()} so'm kunlik bonus qo'shildi!`, 'success');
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
            <Gift size={18} className="text-[#0F294A] dark:text-blue-400" />
            <span>Kunlik bonuslar</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Har kuni kirib ketma-ketlik bonusi oling va xaridlarda ishlating
          </p>
        </div>
        {status && (
          <div className="text-right">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
              <Flame size={13} className="text-amber-500" />
              <span className="tabular-nums">{status.currentStreak} kun ketma-ket</span>
            </p>
            <p className="font-mono tabular-nums text-sm font-bold text-[#0F294A] dark:text-blue-400">
              {status.cashbackBalance.toLocaleString()} so'm
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-6 flex justify-center">
          <Loader2 size={18} className="animate-spin text-slate-400" />
        </div>
      ) : status ? (
        <>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {status.schedule.map((item) => {
              const completed =
                item.day <= status.currentStreak && (status.claimedToday || item.day < status.nextRewardDay);
              const isTodayTarget = !status.claimedToday && item.day === status.nextRewardDay;
              return (
                <div
                  key={item.day}
                  className={`rounded-xl p-2 text-center border transition-colors ${
                    completed
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                      : isTodayTarget
                      ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-500'
                      : 'bg-white/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
                  }`}
                >
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{item.label}</p>
                  <div className="my-1 flex justify-center">
                    {completed ? (
                      <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Gift
                        size={14}
                        className={isTodayTarget ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}
                      />
                    )}
                  </div>
                  <p className="text-[10px] font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                    {(item.amount / 1000).toFixed(item.amount % 1000 === 0 ? 0 : 1)}k
                  </p>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={status.claimedToday || claiming}
            onClick={handleClaim}
            className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
              status.claimedToday
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                : 'bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white'
            }`}
          >
            {claiming ? (
              <Loader2 size={16} className="animate-spin" />
            ) : status.claimedToday ? (
              <>
                <Check size={16} />
                <span>Bugungi bonus olindi — ertaga qaytib keling</span>
              </>
            ) : (
              <>
                <Gift size={16} />
                <span>Bonusni olish (+{status.nextRewardAmount.toLocaleString()} so'm)</span>
              </>
            )}
          </button>
        </>
      ) : null}
    </section>
  );
};
