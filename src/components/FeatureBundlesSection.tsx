import React, { useMemo, useState } from 'react';
import { PackagePlus, Check, Plus, Trash2, ChevronLeft, Loader2, Tag, Layers } from 'lucide-react';
import { motion } from 'framer-motion';
import { Product, ProductBundle, User } from '../types';
import { SafeImage } from './YuyuPrimitives';
import { getEffectiveProductPriceUzs } from '../utils/vip';
import { readStoredAdminDeviceToken } from '../utils/authHelpers';

export function computeBundleDiscountUzs(
  bundle: ProductBundle,
  subtotalUzs: number
): number {
  if (!bundle.active || subtotalUzs <= 0) return 0;
  if (bundle.discountType === 'fixed') {
    return Math.min(subtotalUzs, Math.max(0, Math.round(bundle.discountValue)));
  }
  const pct = Math.min(80, Math.max(0, bundle.discountValue));
  return Math.round((subtotalUzs * pct) / 100);
}

/**
 * Finds active bundles fully covered by the given cart product IDs.
 */
export function calculateCartBundlesSavings(
  cartItems: any[],
  bundles: ProductBundle[],
  currentUser?: User | null
): { totalDiscount: number; appliedBundles: Array<{ bundle: ProductBundle; discount: number }> } {
  if (!bundles.length || !cartItems.length) {
    return { totalDiscount: 0, appliedBundles: [] };
  }
  const priceByProduct = new Map<string, number>();
  for (const item of cartItems) {
    const pid = item?.product?.id;
    if (!pid) continue;
    priceByProduct.set(pid, getEffectiveProductPriceUzs(item.product, currentUser));
  }
  const appliedBundles: Array<{ bundle: ProductBundle; discount: number }> = [];
  let totalDiscount = 0;

  for (const bundle of bundles) {
    if (!bundle.active || bundle.productIds.length < 2) continue;
    const hasAll = bundle.productIds.every((id) => priceByProduct.has(id));
    if (!hasAll) continue;
    const bundleSubtotal = bundle.productIds.reduce((sum, id) => sum + (priceByProduct.get(id) || 0), 0);
    const discount = computeBundleDiscountUzs(bundle, bundleSubtotal);
    if (discount > 0) {
      appliedBundles.push({ bundle, discount });
      totalDiscount += discount;
    }
  }
  return { totalDiscount, appliedBundles };
}

export const ProductBundlesShelf: React.FC<{
  currentProduct: Product;
  products: Product[];
  bundles: ProductBundle[];
  currentUser?: User | null;
  onAddBundleToCart: (items: Array<{ product: Product; size: string; selectedImage: string }>) => void;
  onProductClick: (product: Product) => void;
  playSound: () => void;
}> = ({
  currentProduct,
  products,
  bundles,
  currentUser,
  onAddBundleToCart,
  onProductClick,
  playSound,
}) => {
  const relevantBundles = useMemo(() => {
    const now = Date.now();
    return bundles.filter(
      (b) =>
        b.active &&
        (!b.expiresAt || new Date(b.expiresAt).getTime() > now) &&
        b.productIds.includes(currentProduct.id)
    );
  }, [bundles, currentProduct.id]);

  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedImages, setSelectedImages] = useState<Record<string, string>>({});

  if (relevantBundles.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <PackagePlus size={18} className="text-[#0F294A] dark:text-blue-400" />
        <h2 className="font-display text-lg md:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          Birga olganda foydaliroq
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-4">
        {relevantBundles.map((bundle) => {
          const items = bundle.productIds
            .map((pid) => products.find((p) => p.id === pid))
            .filter(Boolean) as Product[];
          if (items.length < 2) return null;

          const subtotal = items.reduce((s, p) => s + getEffectiveProductPriceUzs(p, currentUser), 0);
          const discount = computeBundleDiscountUzs(bundle, subtotal);
          const finalTotal = Math.max(0, subtotal - discount);

          return (
            <div
              key={bundle.id}
              className="yuyu-glass rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {bundle.title}
                  </h3>
                  {bundle.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {bundle.description}
                    </p>
                  )}
                </div>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {bundle.discountType === 'percent'
                    ? `-${bundle.discountValue}% tejamkorlik`
                    : `-${bundle.discountValue.toLocaleString()} so'm`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {items.map((p) => {
                  const chosenImg =
                    selectedImages[`${bundle.id}:${p.id}`] || p.images?.[0] || '';
                  const chosenSize =
                    selectedSizes[`${bundle.id}:${p.id}`] || p.sizes?.[0] || 'Standard';
                  const pPrice = getEffectiveProductPriceUzs(p, currentUser);

                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-white/70 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3 flex flex-col gap-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => onProductClick(p)}
                          className="w-16 h-16 rounded-lg bg-white dark:bg-slate-900 p-1 border border-slate-200/60 dark:border-slate-700/60 shrink-0 overflow-hidden"
                        >
                          <SafeImage src={chosenImg} alt={p.name} className="w-full h-full object-contain" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onProductClick(p)}
                            className="text-left text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 hover:text-[#0F294A] dark:hover:text-blue-400"
                          >
                            {p.name}
                          </button>
                          <p className="font-mono tabular-nums text-xs font-bold text-[#0F294A] dark:text-blue-400 mt-1">
                            {pPrice.toLocaleString()} so'm
                          </p>
                        </div>
                      </div>

                      {p.images && p.images.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                          {p.images.slice(0, 5).map((img, idx) => {
                            const active = chosenImg === img;
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() =>
                                  setSelectedImages((prev) => ({
                                    ...prev,
                                    [`${bundle.id}:${p.id}`]: img,
                                  }))
                                }
                                aria-label={`Variant ${idx + 1}`}
                                className={`relative w-8 h-8 rounded-md overflow-hidden border shrink-0 transition-transform ${
                                  active
                                    ? 'border-blue-600 ring-2 ring-blue-500/30'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <SafeImage src={img} alt="" className="w-full h-full object-cover" />
                                {active && (
                                  <span className="absolute top-0 right-0 bg-blue-600 text-white rounded-bl p-0.5">
                                    <Check size={8} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {p.sizes && p.sizes.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">O'lcham:</span>
                          {p.sizes.slice(0, 6).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() =>
                                setSelectedSizes((prev) => ({
                                  ...prev,
                                  [`${bundle.id}:${p.id}`]: sz,
                                }))
                              }
                              className={`px-2 py-0.5 text-[11px] font-medium rounded-md border transition-colors ${
                                chosenSize === sz
                                  ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-transparent'
                                  : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/60">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                      {subtotal.toLocaleString()} so'm
                    </span>
                    <span className="font-mono tabular-nums text-lg font-bold text-[#0F294A] dark:text-blue-400">
                      {finalTotal.toLocaleString()} so'm
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Tejaysiz: {discount.toLocaleString()} so'm
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    playSound();
                    onAddBundleToCart(
                      items.map((p) => ({
                        product: p,
                        size: selectedSizes[`${bundle.id}:${p.id}`] || p.sizes?.[0] || 'Standard',
                        selectedImage:
                          selectedImages[`${bundle.id}:${p.id}`] || p.images?.[0] || '',
                      }))
                    );
                  }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  <PackagePlus size={16} />
                  <span>To'plamni savatga qo'shish</span>
                </motion.button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const AdminBundlesManager: React.FC<{
  products: Product[];
  bundles: ProductBundle[];
  onRefresh: () => void;
  onBack: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ products, bundles, onRefresh, onBack, notify }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .slice(0, 30);
  }, [products, search]);

  const toggleProduct = (pid: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= 4) {
        notify("Bitta to'plamga ko'pi bilan 4 ta mahsulot qo'shish mumkin", 'info');
        return prev;
      }
      return [...prev, pid];
    });
  };

  const handleSave = async () => {
    if (!title.trim() || selectedIds.length < 2) {
      notify("Sarlavha va kamida 2 ta mahsulot tanlang", 'error');
      return;
    }
    setSaving(true);
    try {
      const token = readStoredAdminDeviceToken();
      const res = await fetch('/api/bundles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-admin-device-token': token } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          productIds: selectedIds,
          discountType,
          discountValue: Number(discountValue) || 10,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Saqlashda xatolik');
      setTitle('');
      setDescription('');
      setSelectedIds([]);
      setDiscountValue('10');
      notify("Chegirmali to'plam yaratildi", 'success');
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
      const res = await fetch(`/api/bundles?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: token ? { 'x-admin-device-token': token } : {},
      });
      if (!res.ok) throw new Error("O'chirishda xatolik");
      notify("To'plam o'chirildi", 'success');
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
            <Layers size={22} className="text-[#0F294A] dark:text-blue-400" />
            <span>Chegirmali to'plamlar</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            2–4 ta mahsulotni birlashtirib, savdo va o'rtacha chekni oshiring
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
        <div className="lg:col-span-5 yuyu-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Yangi to'plam yaratish
          </h2>
          <div className="space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: Bahorgi tayyor obraz"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-blue-500"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Qisqa izoh (ixtiyoriy)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-blue-500"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
                className="px-3 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none"
              >
                <option value="percent">Foiz (%)</option>
                <option value="fixed">Summa (so'm)</option>
              </select>
              <input
                type="number"
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percent' ? '10' : '50000'}
                className="px-3 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums outline-none"
              />
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Mahsulot tanlang ({selectedIds.length}/4)
                </span>
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mahsulot qidirish..."
                className="w-full px-3 py-2 rounded-lg bg-white/70 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              />
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredProducts.map((p) => {
                  const selected = selectedIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleProduct(p.id)}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-500'
                          : 'bg-white/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60 hover:border-slate-400'
                      }`}
                    >
                      <SafeImage
                        src={p.images?.[0] || ''}
                        alt=""
                        className="w-9 h-9 rounded-lg object-cover shrink-0 bg-white"
                      />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 flex-1 line-clamp-1">
                        {p.name}
                      </span>
                      {selected ? (
                        <Check size={15} className="text-blue-600 shrink-0" />
                      ) : (
                        <Plus size={15} className="text-slate-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Tag size={16} />}
              <span>To'plamni saqlash</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          {bundles.length === 0 ? (
            <div className="yuyu-glass rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Hali chegirmali to'plamlar yaratilmagan.
            </div>
          ) : (
            bundles.map((b) => {
              const bItems = b.productIds
                .map((id) => products.find((p) => p.id === id))
                .filter(Boolean) as Product[];
              return (
                <div key={b.id} className="yuyu-glass rounded-2xl p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        {b.title}
                      </h3>
                      <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {b.discountType === 'percent'
                          ? `-${b.discountValue}%`
                          : `-${b.discountValue.toLocaleString()} so'm`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {bItems.map((item) => (
                        <SafeImage
                          key={item.id}
                          src={item.images?.[0] || ''}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white"
                        />
                      ))}
                      <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                        {bItems.length} ta mahsulot
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="p-2.5 rounded-xl yuyu-glass-subtle text-slate-500 hover:text-red-600 transition-colors shrink-0"
                    aria-label="O'chirish"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
