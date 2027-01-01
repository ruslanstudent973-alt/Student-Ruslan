import React from 'react';
import { Clock, Scale, X, Star, Trash2, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Product, User } from '../types';
import { SafeImage } from './YuyuPrimitives';
import { getEffectiveProductPriceUzs } from '../utils/vip';

export const RecentlyViewedShelf: React.FC<{
  productIds: string[];
  products: Product[];
  excludeId?: string;
  currentUser?: User | null;
  onProductClick: (p: Product) => void;
}> = ({ productIds, products, excludeId, currentUser, onProductClick }) => {
  const items = productIds
    .filter((id) => id !== excludeId)
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean)
    .slice(0, 10) as Product[];

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Clock size={16} className="text-slate-500 dark:text-slate-400" />
        <h2 className="font-display text-base md:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
          Yaqinda ko'rilganlar
        </h2>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
        {items.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onProductClick(p)}
            className="w-36 sm:w-40 shrink-0 snap-start yuyu-glass rounded-2xl p-2.5 text-left space-y-2 hover:-translate-y-0.5 transition-transform"
          >
            <div className="aspect-square rounded-xl bg-white dark:bg-slate-900 p-1.5 overflow-hidden flex items-center justify-center">
              <SafeImage
                src={p.images?.[0] || ''}
                alt={p.name}
                optimizeWidth={320}
                optimizeQuality={74}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                {p.name}
              </p>
              <p className="font-mono tabular-nums text-xs font-bold text-[#0F294A] dark:text-blue-400">
                {getEffectiveProductPriceUzs(p, currentUser).toLocaleString()} so'm
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

export const FloatingCompareBar: React.FC<{
  compareIds: string[];
  products: Product[];
  onOpenCompare: () => void;
  onClear: () => void;
}> = ({ compareIds, products, onOpenCompare, onClear }) => {
  const items = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as Product[];

  return (
    <AnimatePresence>
      {items.length > 0 && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-xl yuyu-glass-strong rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 border border-slate-300/70 dark:border-slate-700"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Scale size={16} className="text-[#0F294A] dark:text-blue-400 shrink-0" />
            <div className="flex items-center gap-1 overflow-hidden">
              {items.map((p) => (
                <SafeImage
                  key={p.id}
                  src={p.images?.[0] || ''}
                  alt={p.name}
                  optimizeWidth={96}
                  optimizeQuality={70}
                  className="w-8 h-8 rounded-lg object-cover bg-white border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ))}
            </div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
              {items.length}/4
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onClear}
              className="p-2 rounded-xl text-slate-500 hover:text-red-600"
              aria-label="Tozalash"
            >
              <Trash2 size={15} />
            </button>
            <button
              type="button"
              disabled={items.length < 2}
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              <span>Solishtirish</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const CompareModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  compareIds: string[];
  products: Product[];
  currentUser?: User | null;
  onRemove: (productId: string) => void;
  onProductClick: (product: Product) => void;
}> = ({ isOpen, onClose, compareIds, products, currentUser, onRemove, onProductClick }) => {
  const items = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as Product[];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl yuyu-glass-strong rounded-2xl p-5 sm:p-6 space-y-4 max-h-[88vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Scale size={18} className="text-[#0F294A] dark:text-blue-400" />
                <span>Mahsulotlarni solishtirish</span>
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl yuyu-glass-subtle text-slate-500 hover:text-slate-900 dark:hover:text-white"
                aria-label="Yopish"
              >
                <X size={18} />
              </button>
            </div>

            {items.length < 2 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Solishtirish uchun kamida 2 ta mahsulot tanlang.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-separate border-spacing-x-2 border-spacing-y-1">
                  <thead>
                    <tr>
                      <th className="text-left text-xs font-medium text-slate-500 w-32" />
                      {items.map((p) => (
                        <th key={p.id} className="min-w-[160px] max-w-[200px] align-top">
                          <div className="relative rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60 p-2.5 space-y-2 text-left">
                            <button
                              type="button"
                              onClick={() => onRemove(p.id)}
                              className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-red-600"
                              aria-label="Olib tashlash"
                            >
                              <X size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onProductClick(p);
                              }}
                              className="block w-full aspect-square rounded-lg bg-white p-1 overflow-hidden"
                            >
                              <SafeImage
                                src={p.images?.[0] || ''}
                                alt={p.name}
                                optimizeWidth={360}
                                optimizeQuality={76}
                                className="w-full h-full object-contain"
                              />
                            </button>
                            <p className="font-semibold text-xs text-slate-900 dark:text-white line-clamp-2">
                              {p.name}
                            </p>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-xs sm:text-sm">
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Narx</td>
                      {items.map((p) => (
                        <td
                          key={p.id}
                          className="py-2 px-2 font-mono tabular-nums font-bold text-[#0F294A] dark:text-blue-400"
                        >
                          {getEffectiveProductPriceUzs(p, currentUser).toLocaleString()} so'm
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Toifa</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 text-slate-700 dark:text-slate-300">
                          {p.category}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">O'lchamlar</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 text-slate-700 dark:text-slate-300">
                          {(p.sizes || []).join(', ') || 'Standard'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Baho</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 tabular-nums">
                          <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                            <Star size={13} className="text-amber-500 fill-amber-500" />
                            {(p.rating || 5).toFixed(1)}
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Sotilgan</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {(p.salesCount || 0).toLocaleString()} ta
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Variant rasmlar</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 tabular-nums text-slate-700 dark:text-slate-300">
                          {(p.images || []).length} ta rasm
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2 font-medium text-slate-500">Kargo</td>
                      {items.map((p) => (
                        <td key={p.id} className="py-2 px-2 text-slate-500 dark:text-slate-400">
                          Yetib kelganda vazn bo'yicha alohida hisoblanadi
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
