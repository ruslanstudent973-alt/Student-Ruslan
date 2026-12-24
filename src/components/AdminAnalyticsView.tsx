import React, { useEffect, useState } from 'react';
import {
  ChevronLeft, Download, Loader2, RefreshCw, TrendingUp,
  Truck, ShoppingBag, Users, BarChart3
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { readStoredAdminDeviceToken } from '../utils/authHelpers';

interface AnalyticsPayload {
  range: string;
  summary: {
    totalOrders: number;
    validOrdersCount: number;
    totalSalesRevenue: number;
    totalCargoRevenue: number;
    paidCargoRevenue: number;
    totalBundleDiscounts: number;
    totalCashbackUsed: number;
    totalBonusesDistributed: number;
    avgOrderValue: number;
    uniqueBuyers: number;
    repeatBuyers: number;
    repeatBuyerRate: number;
    totalUsers: number;
  };
  statusCounts: Record<string, number>;
  series: Array<{ day: string; sales: number; cargo: number; orders: number }>;
  topProducts: Array<{ productId: string; name: string; qty: number; revenue: number; orders: number }>;
}

const RANGE_OPTIONS = [
  { id: 'today', label: 'Bugun' },
  { id: '7d', label: '7 kun' },
  { id: '30d', label: '30 kun' },
  { id: '90d', label: '90 kun' },
  { id: 'all', label: 'Barchasi' },
] as const;

export const AdminAnalyticsView: React.FC<{
  onBack: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ onBack, notify }) => {
  const [range, setRange] = useState<string>('30d');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState<string | null>(null);

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const token = readStoredAdminDeviceToken();
      const params = new URLSearchParams({ range, status: statusFilter });
      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        headers: token ? { 'x-admin-device-token': token } : {},
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Tahlilni yuklashda xatolik');
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [range, statusFilter]);

  const handleExport = async (type: 'orders' | 'products' | 'cargo' | 'customers') => {
    setExporting(type);
    try {
      const token = readStoredAdminDeviceToken();
      const params = new URLSearchParams({ range, status: statusFilter, export: type });
      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        headers: token ? { 'x-admin-device-token': token } : {},
      });
      if (!res.ok) throw new Error("Eksport faylini tayyorlab bo'lmadi");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yuyu-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Excel/CSV hisobot yuklab olindi', 'success');
    } catch (e: any) {
      notify(e?.message || 'Eksportda xatolik', 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BarChart3 size={22} className="text-[#0F294A] dark:text-blue-400" />
            <span>Tahlil va Excel/CSV hisobotlar</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Savdo, kargo tushumi, eng ko'p sotilgan mahsulotlar va takroriy xaridorlar
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl yuyu-glass-subtle text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          <ChevronLeft size={16} />
          <span>Orqaga</span>
        </button>
      </div>

      {/* Filters & Export Bar */}
      <div className="yuyu-glass rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                range === opt.id
                  ? 'bg-[#0F294A] dark:bg-blue-600 text-white'
                  : 'bg-white/70 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none"
          >
            <option value="all">Barcha holatlar</option>
            <option value="verifying">Tekshirilmoqda</option>
            <option value="paid">To'langan</option>
            <option value="shipped">Yo'lda</option>
            <option value="delivered">Yetkazilgan</option>
            <option value="cancelled">Bekor qilingan</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'orders', label: 'Buyurtmalar CSV' },
              { id: 'products', label: 'Mahsulotlar CSV' },
              { id: 'cargo', label: 'Kargo CSV' },
              { id: 'customers', label: 'Mijozlar CSV' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport(btn.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl yuyu-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 disabled:opacity-50"
            >
              {exporting === btn.id ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="yuyu-glass rounded-2xl py-20 flex justify-center">
          <Loader2 size={24} className="animate-spin text-slate-400" />
        </div>
      ) : error ? (
        <div className="yuyu-glass rounded-2xl py-14 text-center space-y-3">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <button
            type="button"
            onClick={loadAnalytics}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl yuyu-glass-subtle text-xs font-semibold"
          >
            <RefreshCw size={14} />
            <span>Qayta urinish</span>
          </button>
        </div>
      ) : data ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="yuyu-glass rounded-2xl p-4 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <TrendingUp size={14} className="text-emerald-600" />
                <span>Savdo tushumi</span>
              </p>
              <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {data.summary.totalSalesRevenue.toLocaleString()} so'm
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                O'rtacha chek: {data.summary.avgOrderValue.toLocaleString()} so'm
              </p>
            </div>
            <div className="yuyu-glass rounded-2xl p-4 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Truck size={14} className="text-blue-600" />
                <span>Kargo tushumi</span>
              </p>
              <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {data.summary.totalCargoRevenue.toLocaleString()} so'm
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                To'langan: {data.summary.paidCargoRevenue.toLocaleString()} so'm
              </p>
            </div>
            <div className="yuyu-glass rounded-2xl p-4 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShoppingBag size={14} className="text-indigo-600" />
                <span>Buyurtmalar</span>
              </p>
              <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {data.summary.validOrdersCount} ta
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                To'plam chegirmasi: {data.summary.totalBundleDiscounts.toLocaleString()} so'm
              </p>
            </div>
            <div className="yuyu-glass rounded-2xl p-4 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Users size={14} className="text-amber-600" />
                <span>Takroriy xaridorlar</span>
              </p>
              <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                {data.summary.repeatBuyerRate}%
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {data.summary.repeatBuyers} / {data.summary.uniqueBuyers} xaridor
              </p>
            </div>
          </div>

          {/* Revenue Chart */}
          <div className="yuyu-glass rounded-2xl p-4 sm:p-5 space-y-4">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Kunlik savdo va kargo dinamikasi
            </h2>
            {data.series.length === 0 ? (
              <p className="text-sm text-slate-500 py-12 text-center">
                Tanlangan davrda buyurtmalar topilmadi.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip
                      formatter={(val: any) => `${Number(val || 0).toLocaleString()} so'm`}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      name="Savdo"
                      stroke="#0F294A"
                      fill="#2563EB"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="cargo"
                      name="Kargo"
                      stroke="#059669"
                      fill="#10B981"
                      fillOpacity={0.16}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Top Products Table */}
          <div className="yuyu-glass rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Eng ko'p sotilgan mahsulotlar
            </h2>
            {data.topProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Ma'lumot yo'q.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200/80 dark:border-slate-700/70 text-slate-500">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Mahsulot</th>
                      <th className="py-2 px-3 font-medium text-right">Dona</th>
                      <th className="py-2 px-3 font-medium text-right">Buyurtma</th>
                      <th className="py-2 pl-3 font-medium text-right">Tushum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                    {data.topProducts.map((p) => (
                      <tr key={p.productId}>
                        <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {p.qty}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {p.orders}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-[#0F294A] dark:text-blue-400">
                          {p.revenue.toLocaleString()} so'm
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
