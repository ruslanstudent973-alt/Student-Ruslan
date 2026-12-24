import React, { useState } from 'react';
import { X, Ruler, ChevronLeft, Plus, Trash2, Loader2, Save } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SizeGuide } from '../types';
import { readStoredAdminDeviceToken } from '../utils/authHelpers';

const DEFAULT_FALLBACK_GUIDES: Record<string, SizeGuide> = {
  kiyim: {
    id: 'default-apparel',
    category: 'Kiyimlar',
    title: "Umumiy kiyim o'lcham jadvali (SM)",
    columns: ["O'lcham", "Ko'krak (sm)", "Bel (sm)", "Bo'y (sm)"],
    rows: [
      ['S', '88–92', '70–74', '160–168'],
      ['M', '92–98', '75–80', '166–174'],
      ['L', '98–104', '81–86', '172–180'],
      ['XL', '104–110', '87–92', '176–185'],
      ['XXL', '110–116', '93–98', '180–190'],
    ],
    note: "Xitoy o'lchamlari ba'zan 1 razmer kichik keladi. Ikki o'lcham o'rtasida ikkilansangiz, kattaroq o'lchamni tanlashni tavsiya qilamiz.",
  },
  oyoq: {
    id: 'default-shoes',
    category: 'Oyoq kiyimlar',
    title: "Oyoq kiyim o'lcham jadvali (SM)",
    columns: ["EU / Razmer", "Oyoq uzunligi (sm)"],
    rows: [
      ['38', '24.0'],
      ['39', '24.5'],
      ['40', '25.0'],
      ['41', '25.5–26.0'],
      ['42', '26.5'],
      ['43', '27.0'],
      ['44', '27.5–28.0'],
    ],
    note: "Qog'oz ustiga oyog'ingizni qo'yib, tovondan bosh barmoq uchigacha bo'lgan masofani o'lchang.",
  },
};

export const SizeGuideModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  category: string;
  sizeGuides: SizeGuide[];
}> = ({ isOpen, onClose, category, sizeGuides }) => {
  const catLower = (category || '').toLowerCase();
  const matched =
    sizeGuides.find((g) => g.category.toLowerCase() === catLower) ||
    sizeGuides.find((g) => catLower.includes(g.category.toLowerCase())) ||
    (catLower.includes('oyoq') || catLower.includes('kros') || catLower.includes('tufli')
      ? DEFAULT_FALLBACK_GUIDES.oyoq
      : DEFAULT_FALLBACK_GUIDES.kiyim);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg yuyu-glass-strong rounded-2xl p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Ruler size={18} className="text-[#0F294A] dark:text-blue-400" />
                  <span>{matched.title}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Toifa: {category || matched.category}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl yuyu-glass-subtle text-slate-500 hover:text-slate-900 dark:hover:text-white"
                aria-label="Yopish"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-700/70">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200">
                  <tr>
                    {matched.columns.map((col, idx) => (
                      <th key={idx} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60">
                  {matched.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="bg-white/60 dark:bg-slate-900/40 hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                    >
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 whitespace-nowrap ${
                            cIdx === 0
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'font-mono tabular-nums text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {matched.note && (
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {matched.note}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const AdminSizeGuidesManager: React.FC<{
  categories: string[];
  sizeGuides: SizeGuide[];
  onRefresh: () => void;
  onBack: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ categories, sizeGuides, onRefresh, onBack, notify }) => {
  const [category, setCategory] = useState(categories[0] || '');
  const [title, setTitle] = useState('');
  const [columnsText, setColumnsText] = useState("O'lcham, Ko'krak (sm), Bel (sm), Bo'y (sm)");
  const [rowsText, setRowsText] = useState('S, 88-92, 70-74, 160-168\nM, 92-98, 75-80, 166-174\nL, 98-104, 81-86, 172-180');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const cols = columnsText.split(',').map((s) => s.trim()).filter(Boolean);
    const rows = rowsText
      .split('\n')
      .map((line) => line.split(',').map((s) => s.trim()))
      .filter((r) => r.some(Boolean));
    if (!category.trim() || cols.length < 2 || rows.length < 1) {
      notify("Toifa, kamida 2 ta ustun va 1 ta qator kiriting", 'error');
      return;
    }
    setSaving(true);
    try {
      const token = readStoredAdminDeviceToken();
      const res = await fetch('/api/size-guides', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-admin-device-token': token } : {}),
        },
        body: JSON.stringify({
          category: category.trim(),
          title: title.trim() || `${category.trim()} o'lcham jadvali`,
          columns: cols,
          rows,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Saqlashda xatolik');
      notify("O'lcham jadvali saqlandi", 'success');
      onRefresh();
    } catch (e: any) {
      notify(e?.message || 'Xatolik', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const token = readStoredAdminDeviceToken();
      const res = await fetch(`/api/size-guides?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { 'x-admin-device-token': token } : {},
      });
      if (!res.ok) throw new Error("O'chirishda xatolik");
      notify("Jadval o'chirildi", 'success');
      onRefresh();
    } catch (e: any) {
      notify(e?.message || 'Xatolik', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Ruler size={22} className="text-[#0F294A] dark:text-blue-400" />
            <span>O'lcham jadvallari</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Har bir toifa uchun SM o'lcham jadvali va o'lchash bo'yicha izoh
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 yuyu-glass rounded-2xl p-5 space-y-3.5">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Plus size={16} />
            <span>Jadval qo'shish / yangilash</span>
          </h2>
          <input
            type="text"
            list="yuyu-categories-list"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Toifa nomi (masalan: Kiyimlar)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none"
          />
          <datalist id="yuyu-categories-list">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Jadval sarlavhasi"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none"
          />
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ustunlar (vergul bilan ajrating)
            </label>
            <input
              type="text"
              value={columnsText}
              onChange={(e) => setColumnsText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Qatorlar (har bir qator yangi satrda, qiymatlar vergul bilan)
            </label>
            <textarea
              rows={5}
              value={rowsText}
              onChange={(e) => setRowsText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none"
            />
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Qisqa maslahat (ixtiyoriy)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none"
          />
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>Saqlash</span>
          </button>
        </div>

        <div className="lg:col-span-6 space-y-3">
          {sizeGuides.length === 0 ? (
            <div className="yuyu-glass rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Hali maxsus o'lcham jadvallari kiritilmagan. Hozircha mijozlarga standart jadval ko'rsatilmoqda.
            </div>
          ) : (
            sizeGuides.map((g) => (
              <div key={g.id} className="yuyu-glass rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{g.category}</p>
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                    {g.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {g.columns.length} ustun · {g.rows.length} qator
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(g.id)}
                  className="p-2.5 rounded-xl yuyu-glass-subtle text-slate-500 hover:text-red-600"
                  aria-label="O'chirish"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
