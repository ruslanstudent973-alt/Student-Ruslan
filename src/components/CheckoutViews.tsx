import React, { useState, useEffect, useRef } from 'react';
import {
  ShoppingCart, ChevronLeft, Trash2, CreditCard, Package, Truck, MapPin,
  Copy, UploadCloud, ShieldCheck, Loader2, Check, Receipt, Clock, CheckCircle2, ArrowRight,
  Crown, Wallet, Zap, XCircle, RefreshCw, AlertCircle, X, Upload, ZoomIn, MessageSquare, Minus, Plus
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Order, Product, ProductBundle, User, View, ResaleListing, SavedAddress } from '../types';
import {
  MARKUP_RATE, CURRENCY_RATE, CARD_NUMBER, CARD_OWNER,
  DELIVERY_RATES, PICKUP_ADDRESS, USD_RATE, CARGO_RATE_USD
} from '../constants';
import { SafeImage } from './YuyuPrimitives';
import { CartRecommendationsSection } from './CartRecommendationsSection';
import { CartSavingsNudge } from './VipComponents';
import { ResaleListingModal } from './TayyorBozorViews';
import { motion, AnimatePresence } from 'framer-motion';
import {
  getEffectiveVipStatus,
  getRegularPriceUzs,
  getEffectiveProductPriceUzs
} from '../utils/vip';
import { StaggerGrid, StaggerItem, GlassReveal } from './GlassMotionPrimitives';
import { uploadMediaSmart } from '../utils/r2MediaUpload';
import { LiveCargoTracker } from './LiveCargoTracker';
import { calculateCartBundlesSavings } from './FeatureBundlesSection';
import {
  calculateDistanceDeliveryFee,
  formatDistanceLabel,
  getCombinedOrderDueUzs,
  getWarehouseHoldMeta,
  resolveDistanceTariff
} from '../lib/distanceDelivery';
import { formatCargoTimestamp } from '../lib/cargoStages';

export const CartView: React.FC<{
  t: any;
  cart: any[];
  products: Product[];
  bundles?: ProductBundle[];
  onRemove: (id: string) => void;
  onUpdateQuantity?: (id: string, delta: number) => void;
  onCheckout: (item: any) => void;
  onCheckoutMultiple?: (items: any[], bundleDiscount: number, bundleIds: string[]) => void;
  onProductClick: (product: Product) => void;
  onAddToCart: (
    product: Product,
    size: string,
    quantity?: number,
    selectedImage?: string
  ) => void;
  onBack: () => void;
  playSound: () => void;
  currentUser?: User | null;
  onOpenVipModal?: () => void;
}> = ({
  t,
  cart,
  products,
  bundles = [],
  onRemove,
  onUpdateQuantity,
  onCheckout,
  onCheckoutMultiple,
  onProductClick,
  onAddToCart,
  onBack,
  playSound,
  currentUser,
  onOpenVipModal
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => cart.map((c) => c.id));

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => cart.some((c) => c.id === id));
      if (valid.length === 0 && cart.length > 0) return cart.map((c) => c.id);
      return valid;
    });
  }, [cart.length]);

  const selectedItems = cart.filter((c) => selectedIds.includes(c.id));
  const allSelected = cart.length > 0 && selectedItems.length === cart.length;

  const subtotal = selectedItems.reduce(
    (acc: number, item: any) =>
      acc + getEffectiveProductPriceUzs(item.product, currentUser) * (item.quantity || 1),
    0
  );
  const bundleCalc = calculateCartBundlesSavings(selectedItems, bundles, currentUser);
  const total = Math.max(0, subtotal - bundleCalc.totalDiscount);

  const toggleAll = () => {
    playSound();
    setSelectedIds(allSelected ? [] : cart.map((c) => c.id));
  };

  const toggleItem = (id: string) => {
    playSound();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex items-center justify-between pb-4 md:pb-6 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="space-y-0.5 md:space-y-1">
          <h1 className="font-display text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.cart}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            Savatda {cart.length} ta mahsulot · {selectedItems.length} ta tanlangan
          </p>
        </div>
        <motion.button
          type="button"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            playSound();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl yuyu-glass-subtle text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0F294A] dark:hover:text-white transition-colors"
        >
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Xaridni davom ettirish</span>
          <span className="sm:hidden">Orqaga</span>
        </motion.button>
      </div>

      {cart.length === 0 ? (
        <GlassReveal>
          <div className="yuyu-glass rounded-2xl md:rounded-3xl py-16 md:py-20 text-center space-y-4">
            <ShoppingCart size={44} strokeWidth={1.3} className="mx-auto text-slate-300 dark:text-slate-600" />
            <div className="space-y-1">
              <p className="font-display font-semibold text-lg text-slate-900 dark:text-white">
                {t.emptyCart}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Katalogdan o'zingizga yoqqan mahsulotlarni qo'shing.
              </p>
            </div>
            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                playSound();
                onBack();
              }}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-blue-950/15"
            >
              <span>Xaridni boshlash</span>
              <ArrowRight size={16} />
            </motion.button>
          </div>
        </GlassReveal>
      ) : (
        <div className="space-y-5 md:space-y-6">
          <CartSavingsNudge
            cart={cart}
            user={currentUser}
            onOpenSubscribeModal={() => onOpenVipModal?.()}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
            {/* Itemized List */}
            <div className="lg:col-span-8 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleAll}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      allSelected
                        ? 'bg-[#0F294A] dark:bg-blue-600 border-transparent text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800'
                    }`}
                  >
                    {allSelected && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span>Hammasini tanlash ({cart.length})</span>
                </button>
              </div>
              <AnimatePresence mode="popLayout">
                {cart.map((item: any) => {
                  const regularPrice = getRegularPriceUzs(item.product);
                  const itemPrice = getEffectiveProductPriceUzs(item.product, currentUser);
                  const hasVipDiscount = itemPrice < regularPrice;
                  const resolvedThumb =
                    item.selectedImage || item.selectedColorImage || item.product.images?.[0];
                  const resolvedSize = item.selectedSize || item.size || 'Standard';
                  const isChecked = selectedIds.includes(item.id);
                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 14, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -32, scale: 0.95 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      whileHover={{ y: -2 }}
                      className={`yuyu-glass p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5 border transition-colors ${
                        isChecked
                          ? 'border-blue-500/40'
                          : 'border-transparent opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleItem(item.id)}
                          aria-label="Tanlash"
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-[#0F294A] dark:bg-blue-600 border-transparent text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800'
                          }`}
                        >
                          {isChecked && <Check size={12} strokeWidth={3} />}
                        </button>
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl sm:rounded-2xl bg-white/75 dark:bg-slate-800/75 border border-white/80 dark:border-slate-700/60 p-1.5 sm:p-2 shrink-0 flex items-center justify-center overflow-hidden">
                          <SafeImage
                            src={resolvedThumb}
                            alt={item.product.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                            {item.product.category}
                          </p>
                          <h3 className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-2 sm:truncate">
                            {item.product.name}
                          </h3>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Razmer: {resolvedSize}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            {hasVipDiscount && (
                              <span className="font-mono tabular-nums text-xs text-slate-400 line-through">
                                {(regularPrice * (item.quantity || 1)).toLocaleString()} so'm
                              </span>
                            )}
                            <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#0F294A] dark:text-blue-400">
                              {(itemPrice * (item.quantity || 1)).toLocaleString()} so'm
                            </p>
                            {hasVipDiscount && (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 text-[10px] font-mono font-bold">
                                <Crown size={10} />
                                <span>VIP</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800/60 shrink-0">
                        {onUpdateQuantity && (
                          <div className="inline-flex items-center rounded-xl bg-white/75 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => {
                                playSound();
                                onUpdateQuantity(item.id, -1);
                              }}
                              aria-label="Kamaytirish"
                              className="w-8 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="w-8 text-center text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                              {item.quantity || 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                playSound();
                                onUpdateQuantity(item.id, 1);
                              }}
                              aria-label="Ko'paytirish"
                              className="w-8 h-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        )}
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.06 }}
                          whileTap={{ scale: 0.92 }}
                          onClick={() => {
                            playSound();
                            onRemove(item.id);
                          }}
                          aria-label="O'chirish"
                          className="min-w-[40px] min-h-[40px] p-2 rounded-xl yuyu-glass-subtle flex items-center justify-center text-slate-500 hover:text-red-600 transition-colors"
                        >
                          <Trash2 size={16} />
                        </motion.button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            {/* Sticky Summary Panel */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 yuyu-glass-strong p-5 sm:p-6 rounded-2xl sm:rounded-3xl space-y-4 sm:space-y-5">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Buyurtma xulosasi
              </h2>
              <div className="space-y-3 text-sm border-y border-slate-200/60 dark:border-slate-700/60 py-3.5 sm:py-4">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Tanlangan mahsulotlar</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                    {selectedItems.length} ta
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Oraliq summa</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                    {subtotal.toLocaleString()} so'm
                  </span>
                </div>
                {bundleCalc.totalDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                    <span>To'plam chegirmasi</span>
                    <span className="font-mono tabular-nums font-semibold">
                      -{bundleCalc.totalDiscount.toLocaleString()} so'm
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-baseline text-slate-600 dark:text-slate-400 pt-1">
                  <span className="font-semibold text-slate-900 dark:text-white">{t.total}</span>
                  <span className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#0F294A] dark:text-blue-400">
                    {total.toLocaleString()} so'm
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tanlangan barcha mahsulotlar bitta buyurtma va bitta to'lov cheki bilan rasmiylashtiriladi. Kargo haqi yetib kelganda alohida hisoblanadi.
              </p>
              <motion.button
                type="button"
                disabled={selectedItems.length === 0}
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (selectedItems.length === 0) return;
                  playSound();
                  if (onCheckoutMultiple) {
                    onCheckoutMultiple(
                      selectedItems,
                      bundleCalc.totalDiscount,
                      bundleCalc.appliedBundles.map((a) => a.bundle.id)
                    );
                  } else {
                    onCheckout(selectedItems[0]);
                  }
                }}
                className="w-full min-h-[46px] py-3.5 px-5 bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white font-semibold rounded-xl text-sm transition-colors shadow-lg shadow-blue-950/15 disabled:opacity-50"
              >
                {selectedItems.length > 1
                  ? `Tanlanganlarni buyurtma qilish (${selectedItems.length})`
                  : 'Rasmiylashtirish'}
              </motion.button>
            </aside>
          </div>
        </div>
      )}

      <CartRecommendationsSection
        cart={cart}
        products={products}
        currentUser={currentUser}
        onOpenVipModal={onOpenVipModal}
        onProductClick={onProductClick}
        onQuickAdd={onAddToCart}
      />
    </div>
  );
};

export const CartDrawer: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  cart: any[];
  currentUser?: User | null;
  onRemove: (id: string) => void;
  onCheckout: (item: any) => void;
  onOpenFullCart: () => void;
  onProductClick: (product: Product) => void;
  playSound: () => void;
}> = ({
  isOpen,
  onClose,
  cart,
  currentUser,
  onRemove,
  onCheckout,
  onOpenFullCart,
  onProductClick,
  playSound
}) => {
  const total = cart.reduce(
    (acc: number, item: any) =>
      acc + getEffectiveProductPriceUzs(item.product, currentUser) * (item.quantity || 1),
    0
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[125] flex items-end md:items-stretch justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            initial={{ y: 40, opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative z-10 w-full md:w-[430px] max-h-[86dvh] md:max-h-full md:h-full rounded-t-2xl md:rounded-none bg-white/95 dark:bg-[#0B1224]/95 backdrop-blur-xl border-t md:border-t-0 md:border-l border-slate-200/80 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-2.5 mb-1 md:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#0F294A]/10 dark:bg-blue-500/20 text-[#0F294A] dark:text-blue-300 flex items-center justify-center">
                  <ShoppingCart size={18} />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Savat
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {cart.length} ta mahsulot
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Savatni yopish"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {cart.length === 0 ? (
                <div className="py-14 text-center space-y-3">
                  <ShoppingCart size={40} strokeWidth={1.3} className="mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    Savatingiz bo'sh
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Katalogdan mahsulot qo'shing va tezkor buyurtma bering.
                  </p>
                </div>
              ) : (
                cart.map((item: any) => {
                  const itemPrice = getEffectiveProductPriceUzs(item.product, currentUser);
                  const resolvedThumb =
                    item.selectedImage || item.selectedColorImage || item.product.images?.[0];
                  const resolvedSize = item.selectedSize || item.size || 'Standard';
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/70 dark:border-slate-800 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onProductClick(item.product);
                        }}
                        className="w-16 h-16 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 p-1.5 shrink-0 flex items-center justify-center overflow-hidden"
                      >
                        <SafeImage
                          src={resolvedThumb}
                          alt={item.product.name}
                          className="w-full h-full object-contain"
                        />
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <h3 className="font-display text-xs sm:text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {item.product.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                            Razmer: {resolvedSize}
                          </span>
                          {(item.quantity || 1) > 1 && <span>× {item.quantity}</span>}
                        </div>
                        <p className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#0F294A] dark:text-blue-400">
                          {(itemPrice * (item.quantity || 1)).toLocaleString()} so'm
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            playSound();
                            onRemove(item.id);
                          }}
                          aria-label="O'chirish"
                          className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSound();
                            onClose();
                            onCheckout(item);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F294A] dark:bg-blue-600 text-white text-[11px] font-semibold whitespace-nowrap"
                        >
                          To'lash
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] md:pb-5 border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#0B1224]/90 space-y-3 shrink-0">
              {cart.length > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Jami summa</span>
                  <span className="font-mono tabular-nums text-lg font-bold text-[#0F294A] dark:text-blue-400">
                    {total.toLocaleString()} so'm
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playSound();
                    onClose();
                    onOpenFullCart();
                  }}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Savat sahifasi
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={() => {
                    if (!cart[0]) return;
                    playSound();
                    onClose();
                    onCheckout(cart[0]);
                  }}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors shadow-md shadow-blue-950/15"
                >
                  Rasmiylashtirish
                </button>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export const PaymentView: React.FC<{
  t: any;
  product: Product;
  quantity?: number;
  selectedSize?: string;
  selectedImage?: string;
  selectedColorImage?: string;
  items?: any[];
  bundleDiscount?: number;
  onConfirm: (
    receipt: string,
    addr: string,
    finalPrice: number,
    usedPromo?: string,
    cashbackUsed?: number,
    discountPointsUsed?: number,
    deliveryAddressSnapshot?: SavedAddress | null
  ) => void;
  onBack: () => void;
  playSound: () => void;
  promoCodes: any[];
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  currentUser?: User | null;
  storeConfig?: Record<string, any> | null;
  onGoToAddresses?: () => void;
}> = ({
  t,
  product,
  quantity = 1,
  selectedSize,
  selectedImage,
  selectedColorImage,
  items = [],
  bundleDiscount = 0,
  onConfirm,
  onBack,
  playSound,
  promoCodes,
  notify,
  currentUser,
  storeConfig,
  onGoToAddresses
}) => {
  const isMultiOrder = Array.isArray(items) && items.length > 1;
  const resolvedVariantImage = selectedImage || selectedColorImage || product.images?.[0] || '';
  const activeDeliveryRates: Array<{ region: string; price: number }> =
    Array.isArray(storeConfig?.deliveryRates) && storeConfig.deliveryRates.length > 0
      ? storeConfig.deliveryRates
      : DELIVERY_RATES;
  const activePickupAddress: string =
    typeof storeConfig?.pickupAddress === 'string' && storeConfig.pickupAddress.trim()
      ? storeConfig.pickupAddress.trim()
      : PICKUP_ADDRESS;
  const activeCardNumber: string =
    typeof storeConfig?.cardNumber === 'string' && storeConfig.cardNumber.trim()
      ? storeConfig.cardNumber.trim()
      : CARD_NUMBER;
  const activeCardOwner: string =
    typeof storeConfig?.cardOwner === 'string' && storeConfig.cardOwner.trim()
      ? storeConfig.cardOwner.trim()
      : CARD_OWNER;

  const safeQty = Math.max(1, Math.round(quantity || 1));
  const [receipt, setReceipt] = useState<string | null>(null);
  const [address, setAddress] = useState(activePickupAddress);
  const [isSimulating, setIsSimulating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [promoError, setPromoError] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);

  const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'courier'>('pickup');
  const [selectedRegion, setSelectedRegion] = useState(activeDeliveryRates[0]?.region || DELIVERY_RATES[0].region);
  const savedAddresses: SavedAddress[] = Array.isArray(currentUser?.savedAddresses)
    ? currentUser.savedAddresses
    : [];
  const defaultSavedAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0] || null;
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState<string>(
    defaultSavedAddr?.id || ''
  );
  const activeDistanceTariff = resolveDistanceTariff(storeConfig);
  const selectedSavedAddress =
    deliveryMethod === 'courier' && selectedSavedAddressId
      ? savedAddresses.find((a) => a.id === selectedSavedAddressId) || null
      : null;

  const [rawDeliveryPrice, setRawDeliveryPrice] = useState(0);
  const [useCashback, setUseCashback] = useState(false);
  const [useDiscountPoints, setUseDiscountPoints] = useState(false);

  const timerRef = useRef<number | null>(null);
  const hasSubmittedRef = useRef(false);
  const prevDeliveryMethodRef = useRef<'pickup' | 'courier'>('pickup');

  const vipInfo = getEffectiveVipStatus(currentUser);
  const unitRegularPrice = getRegularPriceUzs(product);
  const unitBasePrice = getEffectiveProductPriceUzs(product, currentUser);
  const regularPrice = isMultiOrder
    ? items.reduce((s, it) => s + getRegularPriceUzs(it.product) * (it.quantity || 1), 0)
    : unitRegularPrice * safeQty;
  const rawBasePrice = isMultiOrder
    ? items.reduce((s, it) => s + getEffectiveProductPriceUzs(it.product, currentUser) * (it.quantity || 1), 0)
    : unitBasePrice * safeQty;
  const safeBundleDiscount = Math.min(rawBasePrice, Math.max(0, Math.round(bundleDiscount || 0)));
  const basePrice = Math.max(0, rawBasePrice - safeBundleDiscount);
  const vipPriceSavings = Math.max(0, regularPrice - rawBasePrice);

  useEffect(() => {
    if (deliveryMethod === 'pickup') {
      setRawDeliveryPrice(0);
      setAddress(activePickupAddress);
    } else if (selectedSavedAddress) {
      // Distance delivery from Navoiy is calculated and billed TOGETHER with cargo after weighing
      setRawDeliveryPrice(0);
      setAddress(selectedSavedAddress.formattedAddress);
    } else {
      const rate = activeDeliveryRates.find((r) => r.region === selectedRegion);
      setRawDeliveryPrice(rate ? rate.price : 0);
      // Only clear address when switching from pickup -> courier (preserve user's typed address on region change)
      if (prevDeliveryMethodRef.current === 'pickup' || address === activePickupAddress) {
        setAddress('');
      }
    }
    prevDeliveryMethodRef.current = deliveryMethod;
  }, [deliveryMethod, selectedRegion, activePickupAddress, activeDeliveryRates, selectedSavedAddress]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const deliveryDiscountAmount = Math.round(rawDeliveryPrice * vipInfo.deliveryDiscountRate);
  const deliveryPrice = Math.max(0, rawDeliveryPrice - deliveryDiscountAmount);

  const subtotalBeforeCashback = Math.max(
    0,
    Math.round(basePrice * (1 - discount) + deliveryPrice)
  );
  const availableCashback = vipInfo.cashbackBalance;
  const availableDiscountPoints = vipInfo.isVip
    ? Math.max(0, Math.round(Number(currentUser?.discountPoints) || 0))
    : 0;
  const pointValueUzs = 100;
  const maxPointsByOrder = Math.floor(subtotalBeforeCashback / pointValueUzs);
  const discountPointsApplied =
    useDiscountPoints && vipInfo.isVip && availableDiscountPoints > 0
      ? Math.min(availableDiscountPoints, maxPointsByOrder)
      : 0;
  const discountPointsValueUzs = discountPointsApplied * pointValueUzs;

  const subtotalAfterPoints = Math.max(0, subtotalBeforeCashback - discountPointsValueUzs);
  const cashbackApplied =
    useCashback && availableCashback > 0 ? Math.min(availableCashback, subtotalAfterPoints) : 0;
  const finalPrice = Math.max(0, subtotalAfterPoints - cashbackApplied);
  const expectedCashbackEarn = Math.round(finalPrice * vipInfo.cashbackRate);

  const handleApplyPromo = () => {
    playSound();
    const trimmed = promoCode.trim().toUpperCase();
    const code = promoCodes.find(
      (p: any) => String(p.code || '').toUpperCase() === trimmed && !p.isUsed
    );
    if (code) {
      setDiscount(code.discount);
      setAppliedPromo(code.code);
      setPromoError('');
      notify(`Promo-kod qabul qilindi: ${Math.round(code.discount * 100)}% chegirma`, 'success');
    } else {
      setPromoError("Noto'g'ri yoki ishlatilgan promo-kod");
      setDiscount(0);
      setAppliedPromo(null);
    }
  };

  const handleFile = async (file: File) => {
    playSound();
    if (!file.type.startsWith('image/')) {
      notify("Iltimos, faqat rasm faylini yuklang", 'error');
      return;
    }
    notify("Chek rasmi yuklanmoqda...", 'info');
    try {
      const uploadedUrl = await uploadMediaSmart(file, {
        folder: 'receipts',
        maxDim: 1400,
        quality: 0.84
      });
      setReceipt(uploadedUrl);
      notify("Chek rasmi yuklandi", 'success');
    } catch (err: any) {
      notify(err?.message || "Chek rasmini yuklashda xatolik", 'error');
    }
  };

  const handleConfirm = () => {
    if (isSimulating || hasSubmittedRef.current) return;
    playSound();
    if (!address.trim()) {
      notify("Iltimos, yetkazib berish manzilini kiriting", 'error');
      return;
    }
    if (!receipt && finalPrice > 0) {
      notify("Iltimos, avval to'lov cheki rasmini yuklang", 'error');
      return;
    }
    const fullAddress =
      deliveryMethod === 'courier'
        ? selectedSavedAddress
          ? `${selectedSavedAddress.label}: ${selectedSavedAddress.formattedAddress}${selectedSavedAddress.landmark ? ` (${selectedSavedAddress.landmark})` : ''}`
          : `${selectedRegion}, ${address.trim()}`
        : address.trim();
    setIsSimulating(true);
    setProgress(0);
    const duration = 1800;
    const step = 80;
    let currentPct = 0;

    timerRef.current = window.setInterval(() => {
      currentPct = Math.min(100, currentPct + (step / duration) * 100);
      setProgress(currentPct);
      if (currentPct >= 100) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (!hasSubmittedRef.current) {
          hasSubmittedRef.current = true;
          onConfirm(
            receipt || '',
            fullAddress,
            finalPrice,
            appliedPromo || undefined,
            cashbackApplied,
            discountPointsApplied,
            selectedSavedAddress
          );
        }
      }
    }, step);
  };

  if (isSimulating) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-center space-y-6">
        <div className="relative">
          <Loader2 className="w-24 h-24 text-[#0F294A] dark:text-blue-400 animate-spin" strokeWidth={1.5} />
          <div className="absolute inset-0 flex items-center justify-center font-mono tabular-nums font-bold text-lg">
            {Math.round(progress)}%
          </div>
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t.verifyingPayment}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Buyurtma va chek ma'lumotlari saqlanmoqda. Iltimos, kuting.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4 pb-6 border-b border-slate-200/70 dark:border-slate-800/70">
        <motion.button
          type="button"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            playSound();
            onBack();
          }}
          className="p-2.5 yuyu-glass-subtle rounded-xl hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors"
        >
          <ChevronLeft size={18} />
        </motion.button>
        {resolvedVariantImage && (
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-[#2563EB]/45 bg-white dark:bg-slate-800 shrink-0 shadow-sm">
            <SafeImage
              src={resolvedVariantImage}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="space-y-1 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.paymentTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{product.name}</p>
            {selectedSize && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Razmer: {selectedSize}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 Cols: Delivery, Promo & Receipt Upload */}
        <div className="lg:col-span-7 space-y-6">
          {/* Delivery Method Card */}
          <div className="yuyu-glass p-6 sm:p-7 rounded-3xl space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Yetkazib berish usuli
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  playSound();
                  setDeliveryMethod('pickup');
                }}
                className={`p-4 rounded-2xl border text-left transition-all space-y-1.5 ${
                  deliveryMethod === 'pickup'
                    ? 'border-[#0F294A] bg-blue-50/75 dark:border-blue-500 dark:bg-blue-950/40 shadow-sm'
                    : 'border-white/70 dark:border-slate-700/70 bg-white/45 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Package size={18} className="text-[#0F294A] dark:text-blue-400" />
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Bepul
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Olib ketish punkti
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSound();
                  setDeliveryMethod('courier');
                }}
                className={`p-4 rounded-2xl border text-left transition-all space-y-1.5 ${
                  deliveryMethod === 'courier'
                    ? 'border-[#0F294A] bg-blue-50/75 dark:border-blue-500 dark:bg-blue-950/40 shadow-sm'
                    : 'border-white/70 dark:border-slate-700/70 bg-white/45 dark:bg-slate-900/45 hover:bg-white/75 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Truck size={18} className="text-[#0F294A] dark:text-blue-400" />
                  <span className="text-xs font-semibold text-slate-500">Hudud bo'yicha</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Kuryer orqali
                </p>
              </button>
            </div>

            {deliveryMethod === 'pickup' ? (
              <div className="yuyu-glass-subtle p-4 rounded-2xl space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F294A] dark:text-blue-400">
                  <MapPin size={14} />
                  <span>YUYU Shop topshirish punkti</span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{activePickupAddress}</p>
                <p className="text-xs text-slate-500">Ish vaqti: 09:00 – 20:00</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Saved Map Addresses Picker (distance billed together with cargo) */}
                <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/25 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F294A] dark:text-blue-300 flex items-center gap-1.5">
                      <MapPin size={14} />
                      <span>Xaritadan belgilangan manzil (Navoiy → Uyigacha)</span>
                    </span>
                    {onGoToAddresses && (
                      <button
                        type="button"
                        onClick={() => {
                          playSound();
                          onGoToAddresses();
                        }}
                        className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Hisobda boshqarish →
                      </button>
                    )}
                  </div>

                  {savedAddresses.length > 0 ? (
                    <div className="space-y-2">
                      {savedAddresses.map((sa) => {
                        const saFee = calculateDistanceDeliveryFee(
                          sa.distanceFromNavoiyKm || 0,
                          activeDistanceTariff
                        );
                        const isPicked = selectedSavedAddressId === sa.id;
                        return (
                          <button
                            key={sa.id}
                            type="button"
                            onClick={() => {
                              playSound();
                              setSelectedSavedAddressId(isPicked ? '' : sa.id);
                            }}
                            className={`w-full text-left p-3 rounded-xl border transition-all flex items-start justify-between gap-3 cursor-pointer ${
                              isPicked
                                ? 'bg-white dark:bg-slate-900 border-[#2563EB] shadow-sm'
                                : 'bg-white/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 hover:bg-white'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{sa.label}</span>
                                <span className="text-[10px] font-mono text-slate-500">
                                  ({formatDistanceLabel(sa.distanceFromNavoiyKm || 0)})
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                                {sa.formattedAddress}
                              </p>
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-lg shrink-0 ${
                                saFee.isFreeZone
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {saFee.isFreeZone
                                ? 'Bepul zona'
                                : `+${saFee.feeUzs.toLocaleString()} so'm`}
                            </span>
                          </button>
                        );
                      })}
                      {selectedSavedAddress && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 rounded-lg px-3 py-2">
                          Uyigacha masofa yetkazish narxi kargo tortilganda Xitoy kargo summasi bilan <strong>birga hisoblanib</strong> chiqadi. To&apos;lov qilinguncha buyurtma Toshkent omborida turadi.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Hisob bo&apos;limida xaritadan manzil belgilasangiz, kargo chiqqanda uyigacha masofa avtomatik hisoblanadi.
                    </p>
                  )}
                </div>

                {!selectedSavedAddress && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Viloyatni tanlang (oddiy yetkazish)
                      </label>
                      <select
                        value={selectedRegion}
                        onChange={(e) => {
                          playSound();
                          setSelectedRegion(e.target.value);
                        }}
                        className="w-full yuyu-glass-input rounded-xl px-4 py-3 text-sm font-medium outline-none focus:border-[#0F294A]"
                      >
                        {activeDeliveryRates.map((r) => (
                          <option key={r.region} value={r.region}>
                            {r.region} — {r.price.toLocaleString()} UZS
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Aniq manzil (ko&apos;cha, uy, xonadon)
                      </label>
                      <textarea
                        className="w-full yuyu-glass-input rounded-xl p-4 text-sm outline-none focus:border-[#0F294A] resize-none"
                        placeholder="Masalan: Navoiy ko'chasi, 12-uy, 4-xonadon"
                        rows={2}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Promo Code Row */}
            <div className="pt-5 border-t border-slate-200/60 dark:border-slate-800/70 space-y-2.5">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Promo-kod (ixtiyoriy)
              </label>
              <div className="flex gap-2.5">
                <input
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Kodni kiriting"
                  className="flex-1 yuyu-glass-input rounded-xl px-4 py-2.5 text-sm font-mono uppercase outline-none focus:border-[#0F294A]"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-5 py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold rounded-xl text-xs whitespace-nowrap"
                >
                  Qo'llash
                </button>
              </div>
              {promoError && <p className="text-xs text-red-600 dark:text-red-400">{promoError}</p>}
              {appliedPromo && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  Promo-kod qo'llanildi: {appliedPromo}
                </p>
              )}
            </div>

            {/* VIP-Only Non-Cash Skidka Ball Discount Toggle */}
            {vipInfo.isVip && availableDiscountPoints > 0 && (
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <div className="p-4 rounded-xl bg-[#070B14] border border-cyan-400/50 text-white flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                      <Crown size={17} />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-white">Skidka ballarini ishlatish (VIP)</p>
                      <p className="text-xs text-slate-400 font-mono tabular-nums">
                        Mavjud:{' '}
                        <span className="text-cyan-300 font-bold">
                          {availableDiscountPoints.toLocaleString()} ball
                        </span>{' '}
                        (≈ {(availableDiscountPoints * pointValueUzs).toLocaleString()} so'm chegirma)
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Pul emas — faqat VIP buyurtma chegirmasi uchun
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useDiscountPoints}
                    onClick={() => {
                      playSound();
                      setUseDiscountPoints((prev) => !prev);
                    }}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                      useDiscountPoints ? 'bg-cyan-400' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                        useDiscountPoints ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* VIP-Only Non-Cash Skidka Ball Discount Toggle */}
            {vipInfo.isVip && availableDiscountPoints > 0 && (
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <div className="p-4 rounded-xl bg-[#070B14] border border-cyan-400/50 text-white flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 flex items-center justify-center shrink-0">
                      <Crown size={17} />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-white">Skidka ballarini ishlatish (VIP)</p>
                      <p className="text-xs text-slate-400 font-mono tabular-nums">
                        Mavjud:{' '}
                        <span className="text-cyan-300 font-bold">
                          {availableDiscountPoints.toLocaleString()} ball
                        </span>{' '}
                        (≈ {(availableDiscountPoints * pointValueUzs).toLocaleString()} so'm chegirma)
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Pul emas — faqat VIP buyurtma chegirmasi uchun
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useDiscountPoints}
                    onClick={() => {
                      playSound();
                      setUseDiscountPoints((prev) => !prev);
                    }}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                      useDiscountPoints ? 'bg-cyan-400' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                        useDiscountPoints ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* Cashback Usage Toggle */}
            {availableCashback > 0 && (
              <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <div className="p-4 rounded-xl bg-[#070B14] border border-amber-400/50 text-white flex items-center justify-between gap-4 shadow-[0_0_20px_rgba(251,191,36,0.12)]">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0">
                      <Wallet size={17} />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-white">Keshbekdan foydalanish</p>
                      <p className="text-xs text-slate-400 font-mono">
                        Mavjud balans:{' '}
                        <span className="text-amber-300 font-bold">
                          {availableCashback.toLocaleString()} so'm
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useCashback}
                    onClick={() => {
                      playSound();
                      setUseCashback((prev) => !prev);
                    }}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                      useCashback ? 'bg-amber-400' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                        useCashback ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Receipt Uploader */}
          <div className="yuyu-glass p-6 sm:p-7 rounded-3xl space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.uploadReceipt}
            </h2>
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              className={`flex flex-col items-center justify-center w-full h-52 border-2 border-dashed rounded-2xl cursor-pointer transition-colors relative overflow-hidden ${
                isDragging
                  ? 'border-[#0F294A] bg-blue-50/70 dark:bg-blue-950/35'
                  : 'border-slate-300/70 dark:border-slate-700/80 bg-white/40 dark:bg-slate-900/40 hover:bg-white/70 dark:hover:bg-slate-800/50'
              }`}
            >
              {receipt ? (
                <div className="absolute inset-0 group">
                  <img src={receipt} alt="To'lov cheki" className="h-full w-full object-contain bg-slate-950/5" />
                  <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 transition-opacity text-white text-xs font-semibold">
                    <UploadCloud size={20} />
                    <span>Rasmni almashtirish</span>
                  </div>
                </div>
              ) : (
                <div className="text-center px-4 space-y-2">
                  <UploadCloud size={28} className="mx-auto text-slate-400" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Chek rasmini tanlang yoki shu yerga tashlang
                  </p>
                  <p className="text-xs text-slate-400">PNG, JPG formatlar qo'llab-quvvatlanadi</p>
                </div>
              )}
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
                accept="image/*"
              />
            </label>
          </div>
        </div>

        {/* Right 5 Cols: Payment Card + Itemized Totals */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <motion.div
            whileHover={{ y: -3, scale: 1.01 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="bg-gradient-to-br from-[#0F294A] via-[#133560] to-[#0B1F3B] rounded-3xl p-6 text-white space-y-5 relative overflow-hidden shadow-[0_20px_45px_rgba(15,41,74,0.24)] border border-white/15"
          >
            <CreditCard className="absolute -top-4 -right-4 w-28 h-28 opacity-10" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-200">To'lov kartasi</span>
              <span className="font-display text-sm font-bold tracking-wider">UZCARD</span>
            </div>
            <p className="text-xl sm:text-2xl font-mono tabular-nums tracking-wider">{activeCardNumber}</p>
            <div className="flex items-center justify-between pt-2 border-t border-white/15">
              <span className="text-sm font-medium text-slate-200">{activeCardOwner}</span>
              <button
                type="button"
                onClick={() => {
                  playSound();
                  navigator.clipboard.writeText(activeCardNumber);
                  notify("Karta raqami nusxalandi", 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
              >
                <Copy size={13} />
                <span>Nusxalash</span>
              </button>
            </div>
          </motion.div>

          <div className="yuyu-glass-strong p-6 rounded-3xl space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              To'lov hisob-kitobi
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>
                  Mahsulot narxi{safeQty > 1 ? ` (${safeQty} dona)` : ''}
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {regularPrice.toLocaleString()} so'm
                </span>
              </div>
              {vipPriceSavings > 0 && (
                <div className="flex justify-between text-amber-600 dark:text-amber-400 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <Crown size={13} />
                    <span>VIP maxsus narx chegirmasi</span>
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{vipPriceSavings.toLocaleString()} so'm
                  </span>
                </div>
              )}
               {/* Separate Cargo Notice Card */}
               <div className="yuyu-glass-subtle p-4 rounded-2xl flex items-start gap-3 border border-blue-200/50 dark:border-blue-900/50 text-xs text-slate-700 dark:text-slate-300">
                 <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-[#0F294A] dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                   <Package size={16} />
                 </div>
                 <p className="leading-relaxed">
                   Kargo to'lovi (kg bo'yicha) tovar Xitoy omboriga yetib kelib, trek-kod bilan tortilgandan so'ng alohida hisoblanadi va to'lanadi.
                 </p>
               </div>

               {safeBundleDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>To'plam chegirmasi</span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{safeBundleDiscount.toLocaleString()} so'm
                  </span>
                </div>
               )}

               {discount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Promo-kod ({Math.round(discount * 100)}%)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{Math.round(basePrice * discount).toLocaleString()} so'm
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>
                  Yetkazib berish
                  {deliveryDiscountAmount > 0 && (
                    <span className="ml-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      (VIP -{Math.round(vipInfo.deliveryDiscountRate * 100)}%)
                    </span>
                  )}
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {deliveryPrice === 0 ? 'Bepul' : `${deliveryPrice.toLocaleString()} so'm`}
                </span>
              </div>
              {discountPointsValueUzs > 0 && (
                <div className="flex justify-between text-cyan-700 dark:text-cyan-400 font-medium">
                  <span>Skidka ball ({discountPointsApplied} ball)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{discountPointsValueUzs.toLocaleString()} so'm
                  </span>
                </div>
              )}
              {discountPointsValueUzs > 0 && (
                <div className="flex justify-between text-cyan-700 dark:text-cyan-400 font-medium">
                  <span>Skidka ball ({discountPointsApplied} ball)</span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{discountPointsValueUzs.toLocaleString()} so'm
                  </span>
                </div>
              )}
              {cashbackApplied > 0 && (
                <div className="flex justify-between text-amber-600 dark:text-amber-400 font-medium">
                  <span>Ishlatilgan keshbek</span>
                  <span className="font-mono tabular-nums font-semibold">
                    -{cashbackApplied.toLocaleString()} so'm
                  </span>
                </div>
              )}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-baseline">
                <span className="font-semibold text-slate-900 dark:text-white">Jami summa</span>
                <span className="font-mono tabular-nums text-2xl font-bold text-[#0F294A] dark:text-blue-400">
                  {finalPrice.toLocaleString()} so'm
                </span>
              </div>

              {expectedCashbackEarn > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Crown size={13} />
                    <span>Yetkazilganda keshbek ({Math.round(vipInfo.cashbackRate * 100)}%)</span>
                  </span>
                  <span className="font-mono font-bold">+{expectedCashbackEarn.toLocaleString()} so'm</span>
                </div>
              )}
            </div>

            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleConfirm}
              className="w-full py-3.5 px-6 bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 text-sm transition-colors shadow-lg shadow-blue-950/15"
            >
              <ShieldCheck size={18} />
              <span>{t.confirmPayment}</span>
            </motion.button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export const ReceiptView: React.FC<{
  t: any;
  order: Order | null;
  onBack: () => void;
  playSound: () => void;
}> = ({ t, order, onBack, playSound }) => {
  if (!order) return null;

  return (
    <GlassReveal className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <motion.button
          type="button"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            playSound();
            onBack();
          }}
          className="p-2.5 yuyu-glass-subtle rounded-xl"
        >
          <ChevronLeft size={18} />
        </motion.button>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          YUYU Shop · Buyurtma cheki
        </h1>
      </div>

      <div className="yuyu-glass-strong rounded-3xl p-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Check size={24} />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Buyurtma qabul qilindi
              </h2>
              <p className="text-xs font-mono tabular-nums text-slate-500">
                {t.orderId}: {order.id}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {t[order.status] || order.status}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-3.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">{t.orderDate}</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                {order.date}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Mahsulot</span>
              <span className="font-medium text-right text-slate-900 dark:text-white">
                {order.productName}
              </span>
            </div>
            <div className="flex justify-between gap-4 items-center">
              <span className="text-slate-500">Tanlangan variant</span>
              <span className="inline-flex items-center gap-2.5 font-medium text-right text-slate-900 dark:text-white">
                {(order.selectedImage || order.selectedColorImage || order.items?.[0]?.selectedImage || order.items?.[0]?.selectedColorImage) && (
                  <SafeImage
                    src={
                      order.selectedImage ||
                      order.selectedColorImage ||
                      order.items?.[0]?.selectedImage ||
                      order.items?.[0]?.selectedColorImage ||
                      ''
                    }
                    alt={order.productName}
                    className="w-10 h-10 rounded-xl object-cover border border-[#2563EB]/40 shadow-xs"
                  />
                )}
                <span>Razmer: {order.selectedSize || order.size || 'Standard'}</span>
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Manzil</span>
              <span className="font-medium text-right text-slate-900 dark:text-white max-w-[220px]">
                {order.address}
              </span>
            </div>
            {Boolean(order.cashbackUsed && order.cashbackUsed > 0) && (
              <div className="flex justify-between gap-4 text-amber-600 dark:text-amber-400">
                <span>Ishlatilgan keshbek</span>
                <span className="font-mono tabular-nums font-semibold">
                  -{(order.cashbackUsed || 0).toLocaleString()} so'm
                </span>
              </div>
            )}
            {Boolean(order.cashbackEarned && order.cashbackEarned > 0) && (
              <div className="flex justify-between gap-4 text-emerald-600 dark:text-emerald-400">
                <span>Olingan VIP keshbek</span>
                <span className="font-mono tabular-nums font-semibold">
                  +{(order.cashbackEarned || 0).toLocaleString()} so'm
                </span>
              </div>
            )}
            <div className="flex justify-between items-baseline pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-900 dark:text-white">Jami to'lov</span>
              <span className="font-mono tabular-nums text-xl font-bold text-[#0F294A] dark:text-blue-400">
                {order.price.toLocaleString()} so'm
              </span>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col items-center space-y-3">
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <QRCodeSVG value={`https://yuyu-shop.uz/order/${order.id}`} size={132} />
            </div>
            <p className="text-xs text-slate-400">{t.scanQR}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound();
            onBack();
          }}
          className="w-full py-3 yuyu-glass-subtle hover:bg-white/90 dark:hover:bg-slate-800 text-slate-800 dark:text-white rounded-xl font-semibold text-sm transition-colors"
        >
          Buyurtmalarim sahifasiga o'tish
        </button>
      </div>
    </GlassReveal>
  );
};

const CargoPaymentModal: React.FC<{
  order: Order;
  currentUser: User | null;
  onClose: () => void;
  onSubmitted: (orderId: string, receiptUrl: string) => void;
  playSound: () => void;
  notify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  safeFetchJSON?: (url: string, options?: RequestInit) => Promise<any>;
}> = ({ order, currentUser, onClose, onSubmitted, playSound, notify, safeFetchJSON }) => {
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (file: File) => {
    playSound();
    if (!file.type.startsWith('image/')) {
      notify?.("Iltimos, faqat rasm faylini yuklang", 'error');
      return;
    }
    setUploading(true);
    notify?.("Kargo cheki yuklanmoqda...", 'info');
    try {
      const url = await uploadMediaSmart(file, { folder: 'receipts', maxDim: 1400, quality: 0.84 });
      setReceiptUrl(url);
      notify?.("Chek yuklandi", 'success');
    } catch (err: any) {
      notify?.(err?.message || "Chekni yuklashda xatolik", 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!receiptUrl || submitting) return;
    playSound();
    setSubmitting(true);
    try {
      if (safeFetchJSON) {
        await safeFetchJSON(`/api/orders/${encodeURIComponent(order.id)}/cargo-payment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'submit_receipt',
            cargoReceiptUrl: receiptUrl,
            userId: currentUser?.telegramId || currentUser?.phoneNumber || ''
          })
        });
      }
      onSubmitted(order.id, receiptUrl);
      notify?.("Kargo to'lov cheki adminga yuborildi", 'success');
      onClose();
    } catch (err: any) {
      notify?.(err?.message || "Xatolik yuz berdi", 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="w-full max-w-lg yuyu-glass-strong rounded-3xl p-6 sm:p-7 space-y-6 shadow-2xl border border-white/20 relative"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/60 dark:border-slate-800">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Kargo to'lovini amalga oshirish
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              Buyurtma: {order.id} · Vazni: {order.cargoWeightKg || 0} kg
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound();
              onClose();
            }}
            className="p-2 rounded-xl yuyu-glass-subtle text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="bg-gradient-to-br from-[#0F294A] via-[#133560] to-[#0B1F3B] rounded-2xl p-5 text-white space-y-3 relative overflow-hidden shadow-lg border border-white/15">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-blue-200">Kargo to'lov kartasi</span>
            <span className="font-display text-xs font-bold tracking-wider">UZCARD</span>
          </div>
          <p className="text-lg font-mono tabular-nums tracking-wider">{CARD_NUMBER}</p>
          <div className="flex items-center justify-between pt-2 border-t border-white/15">
            <span className="text-xs font-medium text-slate-200">{CARD_OWNER}</span>
            <button
              type="button"
              onClick={() => {
                playSound();
                navigator.clipboard.writeText(CARD_NUMBER);
                notify?.("Karta raqami nusxalandi", 'success');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold"
            >
              <Copy size={12} />
              <span>Nusxalash</span>
            </button>
          </div>
        </div>

        <div className="yuyu-glass p-4 rounded-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">Xitoy → O&apos;zbekiston kargo ({order.cargoWeightKg || 0} kg):</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {(order.cargoFeeUzs || 0).toLocaleString()} so&apos;m
            </span>
          </div>
          {(order.deliveryAddressSnapshot || (order.distanceDeliveryFeeUzs || 0) > 0) && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">
                Navoiy → Uyigacha ({formatDistanceLabel(order.distanceFromNavoiyKm || 0)}
                {order.billableDistanceKm ? `, hisob: ${order.billableDistanceKm} km` : ', bepul zona'}):
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {(order.distanceDeliveryFeeUzs || 0) > 0
                  ? `${(order.distanceDeliveryFeeUzs || 0).toLocaleString()} so'm`
                  : "Bepul (0 so'm)"}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700 text-sm">
            <span className="text-slate-700 dark:text-slate-300 font-semibold">Jami to&apos;lanishi kerak:</span>
            <span className="font-mono tabular-nums text-xl font-bold text-[#0F294A] dark:text-blue-400">
              {getCombinedOrderDueUzs(order).toLocaleString()} so&apos;m
            </span>
          </div>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-0.5">
            To&apos;lov tasdiqlanguncha buyurtma Toshkent omborida saqlanadi, so&apos;ng Navoiydan chiqariladi.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Kargo to'lov cheki rasmini yuklang
          </label>
          <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-2xl cursor-pointer transition-colors relative overflow-hidden border-slate-300 dark:border-slate-700 bg-white/40 dark:bg-slate-900/40 hover:bg-white/70">
            {receiptUrl ? (
              <div className="absolute inset-0 group">
                <img src={receiptUrl} alt="Chek" className="h-full w-full object-contain bg-slate-950/5" />
                <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 text-white text-xs font-semibold">
                  <Upload size={16} />
                  <span>Almashtirish</span>
                </div>
              </div>
            ) : (
              <div className="text-center px-4 space-y-1.5">
                {uploading ? (
                  <Loader2 size={24} className="mx-auto text-[#2563EB] animate-spin" />
                ) : (
                  <Upload size={22} className="mx-auto text-slate-400" />
                )}
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Chek rasmini shu yerga tashlang yoki tanlang
                </p>
              </div>
            )}
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </label>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 yuyu-glass-subtle rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            disabled={!receiptUrl || submitting || uploading}
            onClick={handleSubmit}
            className="flex-1 py-3 bg-[#2563EB] hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-blue-600/20"
          >
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
            <span>Chekni yuborish</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export const OrdersView: React.FC<{
  t: any;
  orders: Order[];
  products?: Product[];
  currentUser?: User | null;
  onNavigate: (view: View) => void;
  setReceiptOrder: (o: Order) => void;
  notify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  safeFetchJSON?: (url: string, options?: RequestInit) => Promise<any>;
  onRefreshOrders?: () => Promise<void> | void;
  onPayCargo?: (orderId: string, receiptUrl: string) => void;
  onOpenOrderChat?: (order: Order) => void;
  unreadChatCounts?: Record<string, number>;
  playSound?: () => void;
}> = ({
  t,
  orders,
  products = [],
  currentUser,
  onNavigate,
  setReceiptOrder,
  notify,
  safeFetchJSON,
  onRefreshOrders,
  onPayCargo,
  onOpenOrderChat,
  unreadChatCounts = {},
  playSound = () => {}
}) => {
  const [myResales, setMyResales] = useState<ResaleListing[]>([]);
  const [resaleModalOrder, setResaleModalOrder] = useState<Order | null>(null);
  const [cargoPayModalOrder, setCargoPayModalOrder] = useState<Order | null>(null);
  const [refreshingCargo, setRefreshingCargo] = useState(false);
  const [previewOrderImage, setPreviewOrderImage] = useState<{
    src: string;
    title: string;
    orderId: string;
    size: string;
  } | null>(null);

  const onRefreshRef = useRef(onRefreshOrders);
  useEffect(() => {
    onRefreshRef.current = onRefreshOrders;
  }, [onRefreshOrders]);

  useEffect(() => {
    if (!onRefreshRef.current) return;
    const interval = window.setInterval(() => {
      void onRefreshRef.current?.();
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  const handleManualRefresh = async () => {
    if (!onRefreshRef.current || refreshingCargo) return;
    setRefreshingCargo(true);
    try {
      await onRefreshRef.current();
    } finally {
      window.setTimeout(() => setRefreshingCargo(false), 400);
    }
  };

  useEffect(() => {
    const uid = currentUser?.telegramId || currentUser?.phoneNumber;
    if (!uid || !safeFetchJSON) return;
    let active = true;
    safeFetchJSON(`/api/resale/user/${encodeURIComponent(uid)}`)
      .then((res) => {
        if (active && res?.success && Array.isArray(res.listings)) {
          setMyResales(res.listings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.telegramId, currentUser?.phoneNumber]);

  const resaleByOrderId = React.useMemo(() => {
    const map = new Map<string, ResaleListing>();
    for (const item of myResales) {
      const existing = map.get(item.originalOrderId);
      // Prefer non-rejected or latest listing
      if (!existing || (existing.status === 'rejected' && item.status !== 'rejected')) {
        map.set(item.originalOrderId, item);
      }
    }
    return map;
  }, [myResales]);

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-slate-200/70 dark:border-slate-800/70 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Buyurtmalarim
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
            Jami {orders.length} ta buyurtma tarixi
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onRefreshOrders && (
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshingCargo}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <RefreshCw size={14} className={refreshingCargo ? 'animate-spin' : ''} />
              <span>Kargoni yangilash</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('tayyor_bozor')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl yuyu-glass-subtle text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Zap size={14} className="text-amber-500" />
            <span>Tayyor Bozor vitrinasi</span>
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <GlassReveal>
          <div className="yuyu-glass rounded-3xl py-20 text-center space-y-4">
            <Package size={40} strokeWidth={1.3} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm text-slate-500 dark:text-slate-400">Hali buyurtmalar mavjud emas.</p>
            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('catalog')}
              className="px-5 py-2.5 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-sm font-semibold shadow-md shadow-blue-950/15"
            >
              Katalogni ko'rish
            </motion.button>
          </div>
        </GlassReveal>
      ) : (
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {orders.map((o) => {
            const isDone = o.status === 'delivered' || o.status === 'paid';
            const isCancelled = o.status === 'cancelled';
            const resale = resaleByOrderId.get(o.id);
            const canListResale =
              o.status === 'delivered' &&
              Boolean(currentUser && safeFetchJSON && notify) &&
              (!resale || resale.status === 'rejected');

            return (
              <StaggerItem key={o.id}>
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                  className="yuyu-glass p-6 rounded-3xl space-y-4 h-full flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-slate-800/70">
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                        <span className="font-semibold text-slate-900 dark:text-white">{o.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{o.date}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isCancelled
                            ? 'text-red-600 dark:text-red-400'
                            : isDone
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isCancelled ? (
                          <XCircle size={14} />
                        ) : isDone ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <Clock size={14} />
                        )}
                        <span>{t[o.status] || o.status}</span>
                      </span>
                    </div>

                    <div className="flex items-start gap-4">
                      {(() => {
                        const matchedProduct = products.find((p) => p.id === o.productId);
                        const orderedThumb =
                          o.selectedImage ||
                          o.selectedColorImage ||
                          o.items?.[0]?.selectedImage ||
                          o.items?.[0]?.selectedColorImage ||
                          matchedProduct?.images?.[0] ||
                          o.receiptImage;
                        if (!orderedThumb) return null;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewOrderImage({
                                src: orderedThumb,
                                title: o.productName,
                                orderId: o.id,
                                size: o.selectedSize || o.size || 'Standard'
                              })
                            }
                            aria-label="Tanlangan rasmni kattalashtirish"
                            className="group relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-2 border-[#2563EB]/35 hover:border-[#2563EB] bg-white dark:bg-slate-800 shrink-0 cursor-zoom-in transition-colors"
                          >
                            <SafeImage
                              src={orderedThumb}
                              alt={o.productName}
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-slate-950/70 text-white flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity">
                              <ZoomIn size={11} />
                            </span>
                          </button>
                        );
                      })()}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white truncate">
                          {o.productName}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            <span>Razmer: {o.selectedSize || o.size || 'Standard'}</span>
                          </span>
                        </div>
                        <p className="font-mono tabular-nums text-lg font-bold text-[#0F294A] dark:text-blue-400 pt-0.5">
                          {o.price.toLocaleString()} so'm
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {Boolean(o.cashbackUsed && o.cashbackUsed > 0) && (
                            <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                              Keshbek ishlatildi: -{(o.cashbackUsed || 0).toLocaleString()} so'm
                            </span>
                          )}
                          {Boolean(o.cashbackEarned && o.cashbackEarned > 0) && (
                            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                              VIP keshbek: +{(o.cashbackEarned || 0).toLocaleString()} so'm
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Live China -> Uzbekistan Cargo Tracker with animated blue truck */}
                    {!isCancelled ? (
                      <div className="space-y-4">
                        <LiveCargoTracker order={o} />

                        {/* Separate Cargo Payment Status & Actions Block */}
                        <div className="p-4 rounded-2xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/80 space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span className="text-slate-600 dark:text-slate-400">1) Tovar to'lovi:</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 size={13} />
                              <span>To'langan</span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-slate-600 dark:text-slate-400">2) Kargo va yetkazish:</span>
                            {(!o.cargoPaymentStatus || o.cargoPaymentStatus === 'pending_weighing') && (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                                <Clock size={13} />
                                <span>Ombor tortishi kutilmoqda</span>
                              </span>
                            )}
                            {o.cargoPaymentStatus === 'unpaid' && (
                              <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-bold font-mono">
                                <AlertCircle size={13} />
                                <span>{getCombinedOrderDueUzs(o).toLocaleString()} so&apos;m kutilmoqda</span>
                              </span>
                            )}
                            {o.cargoPaymentStatus === 'verifying' && (
                              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                                <ShieldCheck size={13} />
                                <span>Tekshirilmoqda</span>
                              </span>
                            )}
                            {o.cargoPaymentStatus === 'paid' && (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                                <CheckCircle2 size={13} />
                                <span>To&apos;langan ({o.cargoWeightKg || 0} kg)</span>
                              </span>
                            )}
                          </div>

                          {(o.cargoPaymentStatus === 'unpaid' || o.cargoPaymentStatus === 'verifying' || o.cargoPaymentStatus === 'paid') && (
                            <div className="text-[11px] space-y-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-400">
                                <span>Kargo: <strong className="font-mono text-slate-800 dark:text-slate-200">{(o.cargoFeeUzs || 0).toLocaleString()} so&apos;m</strong></span>
                                {(o.deliveryAddressSnapshot || (o.distanceDeliveryFeeUzs || 0) > 0) && (
                                  <span>
                                    Yetkazish ({formatDistanceLabel(o.distanceFromNavoiyKm || 0)}):{' '}
                                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                                      {(o.distanceDeliveryFeeUzs || 0) > 0
                                        ? `${(o.distanceDeliveryFeeUzs || 0).toLocaleString()} so'm`
                                        : 'Bepul'}
                                    </strong>
                                  </span>
                                )}
                              </div>

                              {(() => {
                                const holdMeta = getWarehouseHoldMeta(o.warehouseHoldStatus);
                                return (
                                  <div className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex flex-wrap items-center justify-between gap-1 ${holdMeta.badgeClass}`}>
                                    <span>{holdMeta.label}</span>
                                    {o.warehouseHoldStatus === 'dispatched_navoiy' && o.dispatchedFromNavoiyAt && (
                                      <span className="font-mono text-[10px]">
                                        {formatCargoTimestamp(o.dispatchedFromNavoiyAt)}
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          )}

                          {o.cargoPaymentStatus === 'unpaid' && (
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => {
                                playSound();
                                setCargoPayModalOrder(o);
                              }}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
                            >
                              <CreditCard size={14} />
                              <span>
                                {(o.distanceDeliveryFeeUzs || 0) > 0
                                  ? `Kargo + Yetkazish to'lash (${getCombinedOrderDueUzs(o).toLocaleString()} so'm)`
                                  : `Kargo pulini to'lash (${getCombinedOrderDueUzs(o).toLocaleString()} so'm)`}
                              </span>
                            </motion.button>
                          )}
                          {o.cargoPaymentStatus === 'verifying' && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Yuklagan chekingiz admin tomonidan tekshirilmoqda. Buyurtma tasdiqlanguncha Toshkent omborida saqlanadi.
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-red-50/80 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                        Ushbu buyurtma bekor qilingan, kargo harakati to&apos;xtatilgan.
                      </div>
                    )}

                    {/* Tayyor Bozor Resale Status / 1-Click CTA on Delivered Orders */}
                    {resale && resale.status !== 'rejected' && (
                      <div
                        className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                          resale.status === 'sold'
                            ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300/70 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-300'
                            : resale.status === 'reserved'
                            ? 'bg-purple-50/90 dark:bg-purple-950/35 border-purple-300/70 dark:border-purple-700/60 text-purple-800 dark:text-purple-300'
                            : resale.status === 'active'
                            ? 'bg-blue-50/90 dark:bg-blue-950/35 border-blue-300/70 dark:border-blue-700/60 text-blue-800 dark:text-blue-300'
                            : 'bg-amber-50/90 dark:bg-amber-950/35 border-amber-300/70 dark:border-amber-700/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Zap size={13} />
                            <span>
                              {resale.status === 'sold'
                                ? 'Sotildi — pulingiz o‘tkazildi'
                                : resale.status === 'reserved'
                                ? 'Tayyor Bozorda band qilindi'
                                : resale.status === 'active'
                                ? 'Tayyor Bozorda sotuvda'
                                : 'Tayyor Bozor: Moderatsiyada'}
                            </span>
                          </span>
                          <span className="font-mono tabular-nums">
                            {resale.resalePrice.toLocaleString()} so‘m
                          </span>
                        </div>
                        {resale.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => onNavigate('tayyor_bozor')}
                            className="text-[11px] underline font-semibold"
                          >
                            Tayyor Bozorda ko‘rish
                          </button>
                        )}
                      </div>
                    )}

                    {resale && resale.status === 'rejected' && (
                      <div className="p-3 rounded-2xl bg-red-50/80 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
                        Oldingi Tayyor Bozor e’loni rad etildi
                        {resale.adminNote ? `: ${resale.adminNote}` : ''}. Qayta joylashingiz mumkin.
                      </div>
                    )}

                    {canListResale && (
                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setResaleModalOrder(o)}
                        className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#0F294A] via-[#2563EB] to-blue-600 hover:from-[#163A66] hover:to-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition-all"
                      >
                        <Zap size={15} className="text-amber-300 shrink-0" />
                        <span>Razmeri to‘g‘ri kelmadimi? — 1 bosishda sotuvga qo‘y</span>
                      </motion.button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/70">
                    {(o.trackingCode || o.trackNumber) ? (
                      <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        Trek-kod:{' '}
                        <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                          {o.trackingCode || o.trackNumber}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Trek-kod kutilmoqda</span>
                    )}

                    <div className="flex items-center gap-2 flex-wrap">
                      {onOpenOrderChat && (
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            playSound();
                            onOpenOrderChat(o);
                          }}
                          className="relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-xs font-semibold transition-colors"
                        >
                          <MessageSquare size={14} />
                          <span>Chat</span>
                          {(unreadChatCounts[o.id] || 0) > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-bold tabular-nums">
                              {unreadChatCounts[o.id]}
                            </span>
                          )}
                        </motion.button>
                      )}
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setReceiptOrder(o);
                          onNavigate('receipt');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl yuyu-glass-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Receipt size={14} />
                        <span>{t.viewReceipt}</span>
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      {/* 1-Click Resale Modal & Cargo Payment Modal */}
      <AnimatePresence>
        {resaleModalOrder && currentUser && safeFetchJSON && notify && (
          <ResaleListingModal
            order={resaleModalOrder}
            product={products.find((p) => p.id === resaleModalOrder.productId) || null}
            currentUser={currentUser}
            onClose={() => setResaleModalOrder(null)}
            onCreated={(createdListing) => {
              setMyResales((prev) => [createdListing, ...prev]);
            }}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}
        {cargoPayModalOrder && currentUser && (
          <CargoPaymentModal
            order={cargoPayModalOrder}
            currentUser={currentUser}
            onClose={() => setCargoPayModalOrder(null)}
            onSubmitted={(orderId, receiptUrl) => {
              if (onPayCargo) onPayCargo(orderId, receiptUrl);
              setCargoPayModalOrder(null);
            }}
            playSound={() => {}}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}
        {previewOrderImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewOrderImage(null)}
            className="fixed inset-0 z-[140] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg yuyu-glass-strong rounded-3xl p-4 sm:p-5 border border-white/20 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {previewOrderImage.orderId} · Razmer: {previewOrderImage.size}
                  </p>
                  <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {previewOrderImage.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOrderImage(null)}
                  aria-label="Yopish"
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center justify-center p-2 max-h-[72vh]">
                <SafeImage
                  src={previewOrderImage.src}
                  alt={previewOrderImage.title}
                  className="max-h-[68vh] max-w-full object-contain rounded-xl"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
