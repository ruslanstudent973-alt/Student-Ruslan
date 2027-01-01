import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Star, ChevronLeft, ChevronRight, MessageCircle, Send, X, ShieldCheck,
  Package, Truck, Zap, CreditCard, Loader2, Play, PlusCircle, Share2, Heart,
  SlidersHorizontal, ArrowRight, Check, CheckCircle2, RotateCcw, Crown, Lock, Gavel, Ruler, Scale
} from 'lucide-react';
import { Product, Banner, View, User, ProductBundle, Review } from '../types';
import { MARKUP_RATE, CURRENCY_RATE } from '../constants';
import {
  YuyuMonogram, SafeImage, ProductCard, ProductCardSkeleton, YUYU_HERO_IMAGE
} from './YuyuPrimitives';
import {
  StaggerGrid, StaggerItem, GlassReveal, Tilt3DGlassCard
} from './GlassMotionPrimitives';
import { CartRecommendationsSection } from './CartRecommendationsSection';
import { PhotoSourcingBanner } from './CustomRequestComponents';
import { getEffectiveVipStatus } from '../utils/vip';
import { ProductAiAdvisor } from './AiAssistantViews';
import { ProductBundlesShelf } from './FeatureBundlesSection';
import { PhotoReviewsSection } from './PhotoReviewsSection';
import { RecentlyViewedShelf } from './RecentlyViewedAndCompare';
import { getOptimizedImageUrl, prefetchImageUrl } from '../lib/imageSpeed';

export { AuthView } from './AuthView';

export const MAIN_REF_LINK = 'https://t.me/yuyu_shop_bot';

function usePreemptiveInfiniteScroll(
  hasMore: boolean,
  onLoadMore: () => void,
  rootMargin = '600px 0px'
) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === 'undefined') return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin, threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore, rootMargin]);

  return sentinelRef;
}

export const LoadingView: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => {
  const [isSlowLoad, setIsSlowLoad] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlowLoad(true), 10000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
      <div className="yuyu-glass-strong rounded-3xl border px-10 py-9 flex flex-col items-center max-w-xs w-full transition-all duration-300">
        <div className="mb-5 animate-pulse">
          <YuyuMonogram size={56} />
        </div>
        <h1 className="font-display text-3xl font-bold text-[#0F294A] dark:text-white tracking-tight mb-2">
          YUYU Shop
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isSlowLoad ? 'Ulanish biroz kechikmoqda...' : 'Platforma yuklanmoqda...'}
        </p>
        {isSlowLoad && (
          <button
            type="button"
            onClick={() => {
              setIsSlowLoad(false);
              if (onRetry) {
                onRetry();
              } else {
                window.location.reload();
              }
            }}
            className="mt-5 min-h-[42px] px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Qayta yuklash
          </button>
        )}
      </div>
    </div>
  );
};


export const HomeView: React.FC<{
  t: any;
  products: Product[];
  cart: any[];
  banners: Banner[];
  onProductClick: (p: Product) => void;
  onAddToCart: (p: Product, size: string) => void;
  onNavigate: (view: View) => void;
  onSelectCategory: (cat: string) => void;
  isAdmin?: boolean;
  currentUser?: User | null;
  onOpenVipModal?: () => void;
  isLoadingProducts?: boolean;
  dbCategories?: Array<{ name: string; slug?: string }>;
  heroImageUrl?: string;
}> = ({
  products,
  cart,
  banners,
  onProductClick,
  onAddToCart,
  onNavigate,
  onSelectCategory,
  currentUser,
  onOpenVipModal,
  isLoadingProducts = false,
  dbCategories = [],
  heroImageUrl
}) => {
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [activeCategory, setActiveCategory] = useState<string>('Barchasi');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [activeCategory]);

  const categories = useMemo(() => {
    const dbNames = Array.isArray(dbCategories)
      ? dbCategories.map((c) => c?.name?.trim()).filter(Boolean)
      : [];
    const productCats = products.map((p) => p.category).filter(Boolean);
    const unique = Array.from(new Set([...dbNames, ...productCats])) as string[];
    return ['Barchasi', ...unique];
  }, [products, dbCategories]);

  const filteredHomeProducts = useMemo(() => {
    if (activeCategory === 'Barchasi') return products;
    return products.filter((p) => p.category === activeCategory);
  }, [products, activeCategory]);

  const displayedProducts = useMemo(
    () => filteredHomeProducts.slice(0, visibleCount),
    [filteredHomeProducts, visibleCount]
  );

  const hasMoreHome = visibleCount < filteredHomeProducts.length;
  const homeSentinelRef = usePreemptiveInfiniteScroll(
    hasMoreHome,
    React.useCallback(() => setVisibleCount((prev) => prev + 12), [])
  );

  const flashProducts = useMemo(
    () => products.filter((p) => p.isFlashSale),
    [products]
  );

  const activeBanner = banners && banners.length > 0 ? banners[activeBannerIdx % banners.length] : null;

  return (
    <div className="space-y-8 md:space-y-14">
      {/* Section 1: Adaptive Storefront Hero (Compact Mobile Card vs. Wide Desktop Split) */}
      <GlassReveal>
        {/* Mobile Compact Hero (< 768px) — keeps first row of products visible above the fold */}
        <section className="md:hidden yuyu-glass rounded-2xl border overflow-hidden">
          <div className="relative flex items-center gap-3.5 p-3.5 max-h-[188px]">
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-[11px] font-semibold tracking-wide text-[#2563EB] dark:text-blue-400 truncate">
                YUYU Shop · Yangi to'plam
              </p>
              <h1 className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                {activeBanner?.title || "Xitoydan saralangan tovarlar — to'g'ridan-to'g'ri sizga"}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                {activeBanner?.subtitle || "1688, Taobao va Pinduoduo dan tez yetkazib berish."}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onNavigate((activeBanner?.link as View) || 'catalog')}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-xs font-semibold whitespace-nowrap shadow-sm"
                >
                  <span>Katalog</span>
                  <ArrowRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('auction')}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/12 dark:bg-blue-500/20 border border-blue-400/35 text-[#2563EB] dark:text-blue-300 text-xs font-semibold whitespace-nowrap"
                >
                  <Gavel size={13} />
                  <span>Kim oshdi</span>
                </button>
              </div>
            </div>

            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-white/50 dark:bg-slate-800/60 shrink-0 border border-white/70 dark:border-slate-700/60">
              <SafeImage
                src={activeBanner?.image || heroImageUrl || YUYU_HERO_IMAGE}
                alt={activeBanner?.title || 'YUYU Shop vitrinasi'}
                fallbackLabel="YUYU Shop"
                priority
                optimizeWidth={560}
                optimizeQuality={78}
                sizes="140px"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {banners && banners.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 pb-2.5">
              {banners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveBannerIdx(idx)}
                  aria-label={`Banner ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeBannerIdx
                      ? 'w-5 bg-[#2563EB] dark:bg-blue-400'
                      : 'w-1.5 bg-slate-300 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          )}
        </section>

        {/* Desktop Wide Split Hero (>= 768px) */}
        <section className="hidden md:block yuyu-glass rounded-3xl border overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-10 lg:p-14 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wide text-[#2563EB] dark:text-blue-400">
                YUYU Shop · Yangi mavsum to'plami
              </p>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeBanner?.id || 'default-hero'}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28 }}
                  className="space-y-4"
                >
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 dark:text-white leading-[1.1] tracking-tight">
                    {activeBanner?.title || "Xitoydan saralangan mahsulotlar — to'g'ridan-to'g'ri sizga"}
                  </h1>
                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg">
                    {activeBanner?.subtitle || "1688, Taobao va Pinduoduo platformalaridan ishonchli yetkazib berish va qulay narxlar."}
                  </p>
                </motion.div>
              </AnimatePresence>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onNavigate((activeBanner?.link as View) || 'catalog')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-[#0F294A]/20 transition-colors whitespace-nowrap"
                >
                  <span>Katalogni ko'rish</span>
                  <ArrowRight size={16} />
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onNavigate('auction')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-blue-500/12 dark:bg-blue-500/20 backdrop-blur-xl border border-blue-400/35 text-[#2563EB] dark:text-blue-300 hover:bg-blue-500/20 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <Gavel size={16} />
                  <span>Kim oshdi</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onNavigate('search')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/75 dark:bg-slate-800/70 backdrop-blur-xl border border-white/95 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
                >
                  <Search size={16} />
                  <span>Mahsulot izlash</span>
                </motion.button>
              </div>

              {banners && banners.length > 1 && (
                <div className="flex items-center gap-2 pt-4">
                  {banners.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setActiveBannerIdx(idx)}
                      aria-label={`Banner ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeBannerIdx
                          ? 'w-8 bg-[#2563EB] dark:bg-blue-400'
                          : 'w-2.5 bg-slate-300/80 dark:bg-slate-700 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 relative aspect-[16/10] lg:aspect-auto min-h-[280px] lg:min-h-[420px] bg-white/30 dark:bg-slate-900/40 overflow-hidden">
              <SafeImage
                src={activeBanner?.image || heroImageUrl || YUYU_HERO_IMAGE}
                alt={activeBanner?.title || 'YUYU Shop vitrinasi'}
                fallbackLabel="YUYU Shop"
                priority
                optimizeWidth={1200}
                optimizeQuality={82}
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="w-full h-full object-cover lg:absolute lg:inset-0 transition-transform duration-700 hover:scale-105"
              />
            </div>
          </div>
        </section>
      </GlassReveal>

      {/* Optional Flash Sale Collection (only if admin enabled flash sales) */}
      {flashProducts.length > 0 && (
        <FlashSaleDesktopSection products={flashProducts} onProductClick={onProductClick} currentUser={currentUser} />
      )}

      {/* Section 2: Category Filter & Featured Product Grid */}
      <section className="space-y-4 md:space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-0.5 md:space-y-1">
            <h2 className="font-display text-lg sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Ommabop mahsulotlar
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Eng ko'p buyurtma qilinayotgan va tekshirilgan tovarlar
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeCategory !== 'Barchasi') onSelectCategory(activeCategory);
              onNavigate('catalog');
            }}
            className="min-h-[40px] inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#0F294A] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Barchasi</span>
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Swipeable Horizontal Category Bar */}
        {categories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar snap-x">
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <motion.button
                  key={cat}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setActiveCategory(cat)}
                  className={`snap-start relative min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors border ${
                    active
                      ? 'text-white border-transparent shadow-md shadow-blue-600/20'
                      : 'yuyu-glass-subtle text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800/80'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-category-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-[#0F294A] dark:bg-blue-600 -z-10"
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </motion.button>
              );
            })}
          </div>
        )}

        {isLoadingProducts && products.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-6">
            {Array.from({ length: 10 }).map((_, idx) => (
              <ProductCardSkeleton key={`home-skel-${idx}`} />
            ))}
          </div>
        ) : displayedProducts.length > 0 ? (
          <>
            <StaggerGrid
              key={activeCategory}
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-6"
            >
              {displayedProducts.map((product, idx) => (
                <StaggerItem key={product.id}>
                  <ProductCard
                    product={product}
                    currentUser={currentUser}
                    priority={idx < 4}
                    onClick={() => onProductClick(product)}
                  />
                </StaggerItem>
              ))}
            </StaggerGrid>
            {hasMoreHome && (
              <div ref={homeSentinelRef} className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 12)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl yuyu-glass border text-sm font-semibold text-[#0F294A] dark:text-blue-300 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                >
                  <span>Ko'proq yuklash ({filteredHomeProducts.length - visibleCount} ta qoldi)</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="py-16 text-center yuyu-glass rounded-3xl border text-slate-500 dark:text-slate-400 text-sm">
            Ushbu toifada hozircha mahsulotlar mavjud emas.
          </div>
        )}
      </section>

      {/* Personalized Cart-Based Recommendations */}
      <div className="yuyu-cv-section">
        <CartRecommendationsSection
          cart={cart}
          products={products}
          currentUser={currentUser}
          onOpenVipModal={onOpenVipModal}
          onProductClick={onProductClick}
          onQuickAdd={onAddToCart}
        />
      </div>

      {/* Section 3: Service & Logistics Proof Strip (3D Glass Cards) */}
      <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 yuyu-cv-section">
        <StaggerItem>
          <Tilt3DGlassCard maxTilt={5} className="yuyu-glass p-6 rounded-3xl border flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/12 dark:bg-blue-500/20 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Truck size={20} />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                7–15 kunlik logistika
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Xitoy omboridan O'zbekistongacha muntazam avia va avto reyslar orqali yetkazish.
              </p>
            </div>
          </Tilt3DGlassCard>
        </StaggerItem>

        <StaggerItem>
          <Tilt3DGlassCard maxTilt={5} className="yuyu-glass p-6 rounded-3xl border flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                100% yuk sug'urtasi
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Har bir buyurtma jo'natishdan oldin tekshiriladi va trek raqami taqdim etiladi.
              </p>
            </div>
          </Tilt3DGlassCard>
        </StaggerItem>

        <StaggerItem>
          <Tilt3DGlassCard maxTilt={5} className="yuyu-glass p-6 rounded-3xl border flex items-start gap-4">
            <div className="w-11 h-11 rounded-2xl bg-violet-500/12 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Package size={20} />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Bevosita fabrika narxlari
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                1688, Taobao va Pinduoduo manbalaridan ortiqcha vositachilarsiz shaffof hisob.
              </p>
            </div>
          </Tilt3DGlassCard>
        </StaggerItem>
      </StaggerGrid>
    </div>
  );
};

const FlashSaleDesktopSection: React.FC<{
  products: Product[];
  onProductClick: (p: Product) => void;
  currentUser?: User | null;
}> = ({ products, onProductClick, currentUser }) => {
  const [timeLeft, setTimeLeft] = useState({ h: 0, m: 0, s: 0 });

  useEffect(() => {
    const updateTimer = () => {
      const now = Date.now();
      const end = products[0]?.flashSaleEnd || now;
      const diff = Math.max(0, end - now);
      setTimeLeft({
        h: Math.floor(diff / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000)
      });
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [products]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center">
            <Zap size={18} />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Tezkor chegirmalar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cheklangan muddatli maxsus narxlar
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
          <span className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {String(timeLeft.h).padStart(2, '0')}
          </span>
          <span className="text-slate-400">:</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {String(timeLeft.m).padStart(2, '0')}
          </span>
          <span className="text-slate-400">:</span>
          <span className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {String(timeLeft.s).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 lg:gap-6">
        {products.slice(0, 5).map((product) => (
          <ProductCard key={product.id} product={product} currentUser={currentUser} onClick={() => onProductClick(product)} />
        ))}
      </div>
    </section>
  );
};

export const CatalogView: React.FC<{
  t: any;
  products: Product[];
  initialCategory?: string;
  onProductClick: (p: Product) => void;
  currentUser?: User | null;
  onNavigate?: (view: View) => void;
  videoCount?: number;
  pricedCustomRequestsCount?: number;
  isLoadingProducts?: boolean;
  dbCategories?: Array<{ name: string; slug?: string }>;
}> = ({
  products,
  initialCategory = 'Barchasi',
  onProductClick,
  currentUser,
  onNavigate,
  videoCount = 0,
  pricedCustomRequestsCount = 0,
  isLoadingProducts = false,
  dbCategories = []
}) => {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState<'default' | 'price-asc' | 'price-desc' | 'popular'>('default');
  const [visibleCount, setVisibleCount] = useState<number>(12);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'Barchasi');
  }, [initialCategory]);

  useEffect(() => {
    setVisibleCount(12);
  }, [selectedCategory, sortBy]);

  const { categories, categoryCounts } = useMemo(() => {
    const counts: Record<string, number> = { Barchasi: products.length };
    if (Array.isArray(dbCategories)) {
      for (const c of dbCategories) {
        const name = c?.name?.trim();
        if (name && counts[name] === undefined) {
          counts[name] = 0;
        }
      }
    }
    for (let i = 0; i < products.length; i++) {
      const cat = products[i].category;
      if (cat) counts[cat] = (counts[cat] || 0) + 1;
    }
    return {
      categories: ['Barchasi', ...Object.keys(counts).filter((k) => k !== 'Barchasi')],
      categoryCounts: counts
    };
  }, [products, dbCategories]);

  const sortedAndFiltered = useMemo(() => {
    const base =
      selectedCategory === 'Barchasi'
        ? [...products]
        : products.filter((p) => p.category === selectedCategory);

    if (sortBy === 'price-asc') {
      base.sort((a, b) => a.pinduoduoPrice - b.pinduoduoPrice);
    } else if (sortBy === 'price-desc') {
      base.sort((a, b) => b.pinduoduoPrice - a.pinduoduoPrice);
    } else if (sortBy === 'popular') {
      base.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
    }
    return base;
  }, [products, selectedCategory, sortBy]);

  const paginatedCatalogProducts = useMemo(
    () => sortedAndFiltered.slice(0, visibleCount),
    [sortedAndFiltered, visibleCount]
  );

  const hasMoreCatalog = visibleCount < sortedAndFiltered.length;
  const catalogSentinelRef = usePreemptiveInfiniteScroll(
    hasMoreCatalog,
    React.useCallback(() => setVisibleCount((prev) => prev + 12), [])
  );

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  const sortLabels: Record<'default' | 'price-asc' | 'price-desc' | 'popular', string> = {
    default: 'Standart',
    popular: 'Ommabop',
    'price-asc': 'Arzonroq avval',
    'price-desc': 'Qimmatroq avval'
  };

  return (
    <div className="space-y-5 md:space-y-8">
      {/* Header + Mobile Filter Bottom Sheet Trigger & Desktop Sort Control */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 md:pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Mahsulotlar katalogi
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              Jami {sortedAndFiltered.length} ta mahsulot topildi
            </p>
          </div>

          {/* Mobile "Filter & Sort" Bottom Sheet Trigger (< 1024px) */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl yuyu-glass border text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0 shadow-xs"
          >
            <SlidersHorizontal size={15} className="text-[#2563EB] dark:text-blue-400" />
            <span>Filtr va Saralash</span>
          </button>
        </div>

        {/* Desktop Sort Controls (>= 1024px) */}
        <div className="hidden lg:flex flex-wrap items-center gap-2.5">
          {onNavigate && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('search')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border yuyu-glass-subtle text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-slate-800 transition-colors"
            >
              <Search size={15} />
              <span>Kengaytirilgan qidiruv</span>
            </motion.button>
          )}
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Saralash:
          </label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="yuyu-glass-input border rounded-xl px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 outline-none focus:border-[#2563EB]"
          >
            <option value="default">Standart</option>
            <option value="popular">Ommabop</option>
            <option value="price-asc">Arzonroq avval</option>
            <option value="price-desc">Qimmatroq avval</option>
          </select>
        </div>
      </div>

      {/* Mobile Swipeable Category Bar (< 1024px) */}
      <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-1">
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('videos')}
            className="snap-start min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 bg-[#070B14]/90 dark:bg-blue-950/80 text-white border border-slate-800 dark:border-blue-500/40"
          >
            <Play size={13} className="fill-current text-blue-400 shrink-0" />
            <span>Videolar ({videoCount})</span>
          </button>
        )}
        {categories.map((cat) => {
          const count = categoryCounts[cat] || 0;
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`snap-start min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-transparent shadow-sm'
                  : 'yuyu-glass-subtle text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{cat}</span>
              <span className={`font-mono text-[11px] ${active ? 'text-blue-200' : 'text-slate-400'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {onNavigate && (
        <PhotoSourcingBanner
          compact
          onOpenFindProduct={() => onNavigate('find_product')}
          onOpenMyRequests={() => onNavigate('my_requests')}
          pricedCount={pricedCustomRequestsCount}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 lg:gap-8 items-start">
        {/* Desktop Left Frosted Glass Category Sidebar (>= 1024px) */}
        <aside className="hidden lg:block yuyu-glass p-5 rounded-3xl border lg:sticky lg:top-24 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Toifalar
          </h2>
          <div className="flex flex-col gap-1.5">
            {onNavigate && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('videos')}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 text-left bg-[#070B14]/90 backdrop-blur-md dark:bg-blue-950/70 text-white hover:bg-[#0F294A] border border-slate-800 dark:border-blue-500/40"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Play size={14} className="fill-current text-blue-400 shrink-0" />
                  <span>Videolar</span>
                </span>
                <span className="font-mono tabular-nums text-xs text-blue-300">
                  {videoCount}
                </span>
              </motion.button>
            )}

            {categories.map((cat) => {
              const count = categoryCounts[cat] || 0;
              const active = selectedCategory === cat;
              return (
                <motion.button
                  key={cat}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelectedCategory(cat)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                    active
                      ? 'bg-[#0F294A] dark:bg-blue-600 text-white shadow-md shadow-[#0F294A]/15'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      active ? 'text-blue-200' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </aside>

        {/* Right Product Grid: Strict 2-col on mobile, 3-col on tablet, 3-to-4 col beside sidebar on desktop */}
        <div className="space-y-6">
          {isLoadingProducts && products.length === 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-6">
              {Array.from({ length: 12 }).map((_, idx) => (
                <ProductCardSkeleton key={`cat-skel-${idx}`} />
              ))}
            </div>
          ) : paginatedCatalogProducts.length > 0 ? (
            <>
              <StaggerGrid
                key={`${selectedCategory}-${sortBy}`}
                className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-6"
              >
                {paginatedCatalogProducts.map((p, idx) => (
                  <StaggerItem key={p.id}>
                    <ProductCard
                      product={p}
                      currentUser={currentUser}
                      priority={idx < 4}
                      onClick={() => onProductClick(p)}
                    />
                  </StaggerItem>
                ))}
              </StaggerGrid>

              {hasMoreCatalog && (
                <div ref={catalogSentinelRef} className="flex justify-center pt-2">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setVisibleCount((prev) => prev + 12)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl yuyu-glass border text-sm font-semibold text-[#0F294A] dark:text-blue-300 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Ko'proq yuklash ({sortedAndFiltered.length - visibleCount} ta qoldi)</span>
                    <ArrowRight size={15} />
                  </motion.button>
                </div>
              )}
            </>
          ) : (
            <div className="py-20 text-center yuyu-glass rounded-3xl border space-y-3">
              <Package size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Hozircha bu toifada mahsulotlar yo'q.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter & Sort Slide-Up Bottom Sheet Drawer */}
      <AnimatePresence>
        {isMobileFilterOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="w-full max-h-[82vh] bg-white dark:bg-[#0B1224] rounded-t-2xl border-t border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />
              <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Filtr va Saralash
                </h3>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  aria-label="Yopish"
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-6">
                {/* Sort Options */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Saralash tartibi
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['default', 'popular', 'price-asc', 'price-desc'] as const).map((opt) => {
                      const active = sortBy === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setSortBy(opt)}
                          className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-semibold border text-left flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-transparent'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span>{sortLabels[opt]}</span>
                          {active && <Check size={14} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Category Selection */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Toifani tanlang
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-transparent'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cat} ({categoryCounts[cat] || 0})
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('Barchasi');
                    setSortBy('default');
                  }}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Tozalash
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFilterOpen(false)}
                  className="min-h-[46px] flex-1 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-sm font-semibold shadow-md"
                >
                  Natijalarni ko'rish ({sortedAndFiltered.length})
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const SearchView: React.FC<{
  t: any;
  query: string;
  setQuery: (q: string) => void;
  results: Product[];
  onProductClick: (p: Product) => void;
  filters: { minPrice: number; maxPrice: number; rating: number };
  setFilters: (f: { minPrice: number; maxPrice: number; rating: number }) => void;
  playSound: () => void;
  currentUser?: User | null;
}> = ({ t, query, setQuery, results, onProductClick, filters, setFilters, playSound, currentUser }) => {
  const [localQuery, setLocalQuery] = useState(query);
  const [visibleCount, setVisibleCount] = useState(12);

  useEffect(() => {
    setLocalQuery(query);
  }, [query]);

  // 300ms debounced search input to keep typing silky-smooth on mobile
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (localQuery !== query) {
        setQuery(localQuery);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [localQuery, query, setQuery]);

  useEffect(() => {
    setVisibleCount(12);
  }, [query, filters.minPrice, filters.maxPrice, filters.rating]);

  const paginatedResults = useMemo(
    () => results.slice(0, visibleCount),
    [results, visibleCount]
  );

  const hasMoreSearch = visibleCount < results.length;
  const searchSentinelRef = usePreemptiveInfiniteScroll(
    hasMoreSearch,
    React.useCallback(() => setVisibleCount((prev) => prev + 12), [])
  );

  const resetFilters = () => {
    playSound();
    setLocalQuery('');
    setQuery('');
    setFilters({ minPrice: 0, maxPrice: 10000000, rating: 0 });
  };

  const [isMobileSearchFilterOpen, setIsMobileSearchFilterOpen] = useState(false);

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="flex items-end justify-between gap-3 pb-4 md:pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.search}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Nomi, toifasi, narx oralig'i va reyting bo'yicha aniq qidiruv
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsMobileSearchFilterOpen(true)}
          className="lg:hidden min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl yuyu-glass border text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0"
        >
          <SlidersHorizontal size={15} className="text-[#2563EB] dark:text-blue-400" />
          <span>Filtrlar</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 items-start">
        {/* Desktop Persistent Frosted Glass Filter Panel (>= 1024px) */}
        <aside className="hidden lg:block yuyu-glass p-6 rounded-3xl border lg:sticky lg:top-24 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-display font-semibold text-sm">
              <SlidersHorizontal size={16} />
              <span>Filtrlar</span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors"
            >
              <RotateCcw size={12} />
              <span>Tozalash</span>
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Kalit so'z
            </label>
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Mahsulot nomi..."
                className="w-full yuyu-glass-input border rounded-xl py-2.5 pl-10 pr-3 text-sm text-slate-900 dark:text-white outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/60 dark:border-slate-700/60">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {t.price} (UZS)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">{t.minPrice}</label>
                <input
                  type="number"
                  value={filters.minPrice}
                  onChange={(e) => setFilters({ ...filters, minPrice: Number(e.target.value) })}
                  className="w-full yuyu-glass-input border rounded-xl px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">{t.maxPrice}</label>
                <input
                  type="number"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters({ ...filters, maxPrice: Number(e.target.value) })}
                  className="w-full yuyu-glass-input border rounded-xl px-3 py-2 text-xs font-mono tabular-nums outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/60 dark:border-slate-700/60">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{t.rating}</p>
            <div className="grid grid-cols-2 gap-2">
              {[0, 3, 4, 4.5].map((r) => (
                <motion.button
                  key={r}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    playSound();
                    setFilters({ ...filters, rating: r });
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    filters.rating === r
                      ? 'bg-[#0F294A] dark:bg-blue-600 text-white shadow-sm'
                      : 'yuyu-glass-subtle border text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800'
                  }`}
                >
                  {r === 0 ? 'Barchasi' : `${r}+ yulduz`}
                </motion.button>
              ))}
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <div className="space-y-5">
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Natijalar: <strong className="text-slate-900 dark:text-white">{results.length} ta</strong>
            </span>
            {(filters.minPrice > 0 || filters.maxPrice < 10000000 || filters.rating > 0 || localQuery) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                Filtrlarni tozalash
              </button>
            )}
          </div>

          {paginatedResults.length > 0 ? (
            <>
              <StaggerGrid className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-6">
                {paginatedResults.map((p, idx) => (
                  <StaggerItem key={p.id}>
                    <ProductCard
                      product={p}
                      currentUser={currentUser}
                      priority={idx < 4}
                      onClick={() => onProductClick(p)}
                    />
                  </StaggerItem>
                ))}
              </StaggerGrid>

              {hasMoreSearch && (
                <div ref={searchSentinelRef} className="flex justify-center pt-2">
                  <motion.button
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setVisibleCount((prev) => prev + 12)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl yuyu-glass border text-sm font-semibold text-[#0F294A] dark:text-blue-300 hover:bg-white/90 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>Ko'proq yuklash ({results.length - visibleCount} ta qoldi)</span>
                    <ArrowRight size={15} />
                  </motion.button>
                </div>
              )}
            </>
          ) : (
            <div className="py-20 text-center yuyu-glass rounded-3xl border space-y-3">
              <Search size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                So'rovingiz bo'yicha mahsulot topilmadi
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[44px] px-4 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                Filtrlarni qayta tiklash
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Search Filter Bottom Sheet */}
      <AnimatePresence>
        {isMobileSearchFilterOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="w-full max-h-[82vh] bg-white dark:bg-[#0B1224] rounded-t-2xl border-t border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />
              <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Qidiruv filtrlari
                </h3>
                <button
                  type="button"
                  onClick={() => setIsMobileSearchFilterOpen(false)}
                  aria-label="Yopish"
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {t.price} (UZS)
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-500">{t.minPrice}</label>
                      <input
                        type="number"
                        value={filters.minPrice}
                        onChange={(e) => setFilters({ ...filters, minPrice: Number(e.target.value) })}
                        className="w-full yuyu-glass-input border rounded-xl px-3 py-2.5 text-base font-mono tabular-nums outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-500">{t.maxPrice}</label>
                      <input
                        type="number"
                        value={filters.maxPrice}
                        onChange={(e) => setFilters({ ...filters, maxPrice: Number(e.target.value) })}
                        className="w-full yuyu-glass-input border rounded-xl px-3 py-2.5 text-base font-mono tabular-nums outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">{t.rating}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[0, 3, 4, 4.5].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          playSound();
                          setFilters({ ...filters, rating: r });
                        }}
                        className={`min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                          filters.rating === r
                            ? 'bg-[#0F294A] dark:bg-blue-600 text-white'
                            : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {r === 0 ? 'Barchasi' : `${r}+ yulduz`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Tozalash
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileSearchFilterOpen(false)}
                  className="min-h-[46px] flex-1 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white text-sm font-semibold shadow-md"
                >
                  Natijalarni ko'rish ({results.length})
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const DetailView: React.FC<{
  t: any;
  product: Product;
  onBack: () => void;
  onOrder: (
    p: Product,
    sz: string,
    quantity?: number,
    selectedImage?: string
  ) => void;
  onAddToCart: (
    p: Product,
    sz: string,
    quantity?: number,
    selectedImage?: string
  ) => void;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  playSound: () => void;
  currentUser: any;
  fetchData: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  safeFetchJSON: (url: string, options?: RequestInit) => Promise<any>;
  onOpenVipModal?: () => void;
  allProducts?: Product[];
  bundles?: ProductBundle[];
  recentlyViewedIds?: string[];
  compareIds?: string[];
  onToggleCompare?: (productId: string) => void;
  onOpenSizeGuide?: (category: string) => void;
  onAddBundleToCart?: (items: Array<{ product: Product; size: string; selectedImage: string }>) => void;
  onProductClick?: (product: Product) => void;
  onReviewAdded?: (productId: string, review: Review, newRating?: number) => void;
  onRequireAuth?: () => void;
}> = ({
  t,
  product,
  onBack,
  onOrder,
  onAddToCart,
  isWishlisted,
  onToggleWishlist,
  playSound,
  currentUser,
  fetchData,
  notify,
  safeFetchJSON,
  onOpenVipModal,
  allProducts = [],
  bundles = [],
  recentlyViewedIds = [],
  compareIds = [],
  onToggleCompare,
  onOpenSizeGuide,
  onAddBundleToCart,
  onProductClick,
  onReviewAdded,
  onRequireAuth
}) => {
  const selectableImages = useMemo(() => {
    const base = Array.isArray(product.images)
      ? product.images
          .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
          .map((img) => img.trim())
      : [];
    const legacy = Array.isArray(product.colorVariants)
      ? product.colorVariants
          .map((cv) => (typeof cv?.imageUrl === 'string' ? cv.imageUrl.trim() : ''))
          .filter(Boolean)
      : [];
    return Array.from(new Set([...base, ...legacy]));
  }, [product.images, product.colorVariants]);

  const availableSizes = useMemo(
    () =>
      Array.isArray(product.sizes) && product.sizes.length > 0
        ? product.sizes.filter((s) => typeof s === 'string' && s.trim().length > 0)
        : ['Standard'],
    [product.sizes]
  );

  const [activeMedia, setActiveMedia] = useState(0);
  const [selectedImage, setSelectedImage] = useState<string>(selectableImages[0] || '');
  const [selectedSize, setSelectedSize] = useState<string>(availableSizes[0] || 'Standard');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  const mobileCarouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedImage(selectableImages[0] || '');
    setSelectedSize(availableSizes[0] || 'Standard');
    setActiveMedia(0);
    if (mobileCarouselRef.current) {
      mobileCarouselRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [product.id, selectableImages, availableSizes]);

  const mediaItems = useMemo(
    () => [...selectableImages, ...(product.videos || [])],
    [selectableImages, product.videos]
  );
  const isVideo = (url: string) => url?.includes('.mp4') || url?.startsWith('data:video');
  const activeHeroSrc = mediaItems[activeMedia] || selectedImage || selectableImages[0] || '';

  // Prefetch adjacent gallery images so switching slides feels instant
  useEffect(() => {
    const candidates = [
      mediaItems[activeMedia + 1],
      mediaItems[activeMedia - 1],
      mediaItems[activeMedia + 2],
    ];
    candidates.forEach((item) => {
      if (item && !isVideo(item)) {
        prefetchImageUrl(getOptimizedImageUrl(item, 1080, 82));
      }
    });
  }, [activeMedia, mediaItems]);

  const handleSelectVariantImage = (imgUrl: string, imgIdx: number) => {
    playSound();
    setSelectedImage(imgUrl);
    setActiveMedia(imgIdx);
    if (mobileCarouselRef.current && mobileCarouselRef.current.clientWidth > 0) {
      mobileCarouselRef.current.scrollTo({
        left: imgIdx * mobileCarouselRef.current.clientWidth,
        behavior: 'smooth'
      });
    }
  };

  const displayPrice = Math.round(product.pinduoduoPrice * MARKUP_RATE * CURRENCY_RATE);
  const displayOldPrice = product.oldPrice ? Math.round(product.oldPrice * MARKUP_RATE * CURRENCY_RATE) : null;
  const discountPct =
    product.oldPrice && product.oldPrice > product.pinduoduoPrice
      ? Math.round((1 - product.pinduoduoPrice / product.oldPrice) * 100)
      : null;

  const vipInfo = getEffectiveVipStatus(currentUser);
  const hasVipPrice = Boolean(product.vipPrice && product.vipPrice > 0 && product.vipPrice < displayPrice);
  const isVipLocked = Boolean(product.isVipOnly && !vipInfo.hasVipOnlyAccess);

  const validateVariantSelection = (): boolean => {
    if (selectableImages.length > 0 && !selectedImage) {
      notify("Iltimos, avval mahsulot variantini tanlang", 'error');
      return false;
    }
    if (availableSizes.length > 0 && !selectedSize) {
      notify("Iltimos, avval mahsulot razmerini tanlang", 'error');
      return false;
    }
    return true;
  };

  const handleReviewSubmit = async (reviewData: { rating: number; comment: string }) => {
    try {
      const res = await safeFetchJSON(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...reviewData,
          userId: currentUser?.telegramId || 'guest',
          username: currentUser?.username || 'Mehmon',
          userAvatar: currentUser?.avatar
        })
      });
      if (res?.success) {
        notify("Sharhingiz qabul qilindi!", "success");
        fetchData();
      }
    } catch (e) {
      notify("Sharh yuborishda xatolik yuz berdi", "error");
    }
  };

  const handleShare = async () => {
    playSound();
    const shareText = `YUYU Shop: ${product.name}\nNarxi: ${displayPrice.toLocaleString()} UZS\nKategoriya: ${product.category}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: shareText, url: window.location.href });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${window.location.href}`);
      notify("Mahsulot havolasi nusxalandi!", "success");
    } catch {
      notify("Ulashish imkoni bo'lmadi", "info");
    }
  };

  const handleMobileCarouselScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeMedia && idx >= 0 && idx < mediaItems.length) {
      setActiveMedia(idx);
      const item = mediaItems[idx];
      if (item && !isVideo(item)) {
        setSelectedImage(item);
      }
    }
  };

  const effectiveMobilePrice =
    hasVipPrice && vipInfo.hasVipPriceAccess && product.vipPrice
      ? product.vipPrice
      : displayPrice;

  return (
    <div className="space-y-8 md:space-y-14 pb-10 md:pb-0">
      {/* Breadcrumb Back Action + Mobile Quick Share/Wishlist */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playSound();
            onBack();
          }}
          className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F294A] dark:hover:text-white transition-colors"
        >
          <ChevronLeft size={18} />
          <span>Katalogga qaytish</span>
        </button>

        <div className="flex md:hidden items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={t.wishlist}
            className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors ${
              isWishlisted
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50 text-red-600'
                : 'yuyu-glass-subtle text-slate-600 dark:text-slate-300'
            }`}
          >
            <Heart size={18} className={isWishlisted ? 'fill-current' : ''} />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label={t.share}
            className="min-w-[44px] min-h-[44px] rounded-xl border yuyu-glass-subtle flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <Share2 size={18} />
          </button>
        </div>
      </div>

      {/* Contiguous Adaptive PDP (Mobile Full-Width Carousel vs. Desktop 12-Col Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* ================= MOBILE SWIPEABLE IMAGE CAROUSEL (< 768px) ================= */}
        <div className="md:hidden space-y-3">
          <div className="relative aspect-square w-full yuyu-glass rounded-2xl border overflow-hidden">
            {/* Pagination Dots on Top of Mobile Image Carousel */}
            {mediaItems.length > 1 && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/45 backdrop-blur-xs">
                {mediaItems.map((item, idx) => {
                  const isDotActive = activeMedia === idx;
                  return (
                    <button
                      key={`mob-dot-${idx}`}
                      type="button"
                      onClick={() => {
                        setActiveMedia(idx);
                        if (item && !isVideo(item)) {
                          setSelectedImage(item);
                        }
                        if (mobileCarouselRef.current) {
                          mobileCarouselRef.current.scrollTo({
                            left: idx * mobileCarouselRef.current.clientWidth,
                            behavior: 'smooth'
                          });
                        }
                      }}
                      aria-label={`Rasm ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        isDotActive ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            <div
              ref={mobileCarouselRef}
              onScroll={handleMobileCarouselScroll}
              className="w-full h-full flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
            >
              {(mediaItems.length > 0 ? mediaItems : [selectableImages[0] || '']).map((item, idx) => (
                <div
                  key={`mob-slide-${idx}`}
                  className="w-full h-full shrink-0 snap-center flex items-center justify-center p-4"
                >
                  {isVideo(item) ? (
                    <video
                      src={item}
                      controls
                      className="max-h-full max-w-full rounded-xl object-contain"
                    />
                  ) : (
                    <SafeImage
                      src={item}
                      alt={`${product.name} ${idx + 1}`}
                      fallbackLabel={product.name}
                      priority={idx <= 1}
                      optimizeWidth={900}
                      optimizeQuality={80}
                      sizes="100vw"
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ================= DESKTOP GALLERY WITH THUMBNAILS (>= 768px) ================= */}
        <div className="hidden md:block lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full yuyu-glass rounded-3xl border overflow-hidden flex items-center justify-center p-6 relative">
            <motion.div
              key={activeHeroSrc}
              initial={{ opacity: 0.72, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="w-full h-full flex items-center justify-center"
            >
              {isVideo(activeHeroSrc) ? (
                <video
                  src={activeHeroSrc}
                  controls
                  autoPlay
                  className="max-h-full max-w-full rounded-2xl object-contain"
                />
              ) : (
                <SafeImage
                  src={activeHeroSrc}
                  alt={product.name}
                  fallbackLabel={product.name}
                  priority={true}
                  optimizeWidth={1080}
                  optimizeQuality={82}
                  sizes="(max-width: 1200px) 60vw, 55vw"
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </motion.div>
          </div>

          {mediaItems.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {mediaItems.map((item, idx) => {
                const isSelectedThumb = activeMedia === idx;
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      playSound();
                      setActiveMedia(idx);
                      if (item && !isVideo(item)) {
                        setSelectedImage(item);
                      }
                    }}
                    className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 yuyu-glass-subtle transition-all ${
                      isSelectedThumb
                        ? 'border-[#2563EB] dark:border-blue-400 shadow-md'
                        : 'border-white/70 dark:border-slate-700 opacity-70 hover:opacity-100'
                    }`}
                  >
                    {isVideo(item) ? (
                      <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                        <Play size={18} className="text-white fill-current" />
                      </div>
                    ) : (
                      <SafeImage
                        src={item}
                        alt={`${product.name} ${idx + 1}`}
                        optimizeWidth={180}
                        optimizeQuality={72}
                        sizes="80px"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 5 Columns: Contiguous Sticky Frosted Glass Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 yuyu-glass rounded-2xl md:rounded-3xl border p-5 sm:p-7 md:p-8 space-y-5 md:space-y-6">
          <div className="space-y-2.5 md:space-y-3">
            {/* Unboxed quiet metadata */}
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-700 dark:text-slate-300 font-medium">
                <Star size={12} className="text-amber-500 fill-amber-500" />
                {product.rating}
              </span>
              {product.isOriginal && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">Original</span>
                </>
              )}
            </div>

            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
              {product.name}
            </h1>

            <div className="pt-1 md:pt-2 space-y-2.5">
              {product.isVipOnly && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#070B14] border border-amber-400/60 text-amber-300 text-xs font-mono font-bold shadow-[0_0_16px_rgba(251,191,36,0.25)]">
                  {isVipLocked ? <Lock size={13} /> : <Crown size={13} />}
                  <span>Faqat VIP mijozlar uchun</span>
                </div>
              )}

              <div className="space-y-1">
                {displayOldPrice && (
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-mono tabular-nums">
                    <span className="text-slate-400 line-through">
                      {displayOldPrice.toLocaleString()} so'm
                    </span>
                    {discountPct && discountPct > 0 && (
                      <span className="text-red-600 dark:text-red-400 font-semibold">
                        -{discountPct}%
                      </span>
                    )}
                  </div>
                )}
                <p
                  className={`font-mono tabular-nums text-2xl sm:text-3xl font-bold ${
                    hasVipPrice && vipInfo.hasVipPriceAccess
                      ? 'text-slate-400 line-through text-lg sm:text-xl'
                      : 'text-[#0F294A] dark:text-blue-400'
                  }`}
                >
                  {displayPrice.toLocaleString()} so'm
                </p>
              </div>

              {hasVipPrice && product.vipPrice && (
                <div className="p-3.5 rounded-xl bg-[#070B14] border border-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.2)] flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-mono font-bold">
                      <Crown size={14} className="text-amber-400" />
                      <span>VIP narx:</span>
                    </div>
                    <p className="font-mono tabular-nums text-lg sm:text-xl font-bold text-amber-300">
                      {product.vipPrice.toLocaleString()} so'm
                    </p>
                  </div>
                  {vipInfo.hasVipPriceAccess ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold whitespace-nowrap">
                      Siz uchun faol
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenVipModal?.()}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                    >
                      VIP bo'lish
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {product.description}
          </p>

          {/* Image-Only Visual Variant Selector (Zero Color Labels) */}
          {selectableImages.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Variantni tanlang
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {selectableImages.length} ta variant
                </span>
              </div>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 pt-1 px-0.5 no-scrollbar snap-x">
                {selectableImages.map((imgUrl, idx) => {
                  const isSelected = selectedImage === imgUrl;
                  return (
                    <motion.button
                      key={`variant-img-${idx}`}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleSelectVariantImage(imgUrl, idx)}
                      aria-label={`Variant ${idx + 1}`}
                      aria-pressed={isSelected}
                      className={`snap-start relative aspect-square w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 rounded-xl overflow-hidden transition-all yuyu-glass-subtle focus:outline-none ${
                        isSelected
                          ? 'ring-2 ring-[#2563EB] border-2 border-[#2563EB] shadow-md shadow-blue-600/20'
                          : 'border border-slate-200/80 dark:border-slate-700 opacity-85 hover:opacity-100 hover:border-slate-400'
                      }`}
                    >
                      <SafeImage
                        src={imgUrl}
                        alt={`${product.name} #${idx + 1}`}
                        optimizeWidth={160}
                        optimizeQuality={72}
                        className="w-full h-full object-cover"
                      />
                      {isSelected && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm">
                          <Check size={11} strokeWidth={3} />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Frosted Glassmorphic Size Selector */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {t.size}:{' '}
                <span className="text-[#0F294A] dark:text-blue-400 font-bold">{selectedSize}</span>
              </span>
              <div className="flex items-center gap-3">
                {onToggleCompare && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound();
                      onToggleCompare(product.id);
                    }}
                    className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                      compareIds.includes(product.id)
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Scale size={13} />
                    <span>{compareIds.includes(product.id) ? 'Solishtirishda' : 'Solishtirish'}</span>
                  </button>
                )}
                {onOpenSizeGuide && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound();
                      onOpenSizeGuide(product.category);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#0F294A] dark:text-blue-400 hover:underline"
                  >
                    <Ruler size={13} />
                    <span>O'lcham jadvali</span>
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableSizes.map((s) => {
                const isActiveSize = selectedSize === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      playSound();
                      setSelectedSize(s);
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border transition-all whitespace-nowrap inline-flex items-center gap-1.5 ${
                      isActiveSize
                        ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-[#0F294A] dark:border-blue-600 ring-2 ring-[#2563EB]/30 shadow-sm'
                        : 'yuyu-glass-subtle text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:border-[#2563EB]/60'
                    }`}
                  >
                    {isActiveSize && <Check size={13} strokeWidth={2.5} />}
                    <span>{s}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Purchase CTAs (hidden on mobile because mobile uses the Sticky Bottom Purchase Bar) */}
          <div className="hidden md:block space-y-3 pt-2">
            {isVipLocked ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-[#070B14] border border-amber-400/50 text-white space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
                    <Lock size={15} />
                    <span>Faqat VIP mijozlar uchun yopiq mahsulot</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Ushbu eksklyuziv mahsulotni xarid qilish uchun SILVER, GOLD yoki DIAMOND VIP a'zosi bo'ling.
                  </p>
                  <button
                    type="button"
                    data-sound="welcome"
                    onClick={() => onOpenVipModal?.()}
                    className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(251,191,36,0.3)]"
                  >
                    <Crown size={16} />
                    <span>VIP bo'lish (39 000 so'm/oy)</span>
                  </button>
                </div>

                <div className="grid grid-cols-[1fr_auto_auto] gap-2.5">
                  <button
                    type="button"
                    disabled
                    className="py-3 px-4 bg-slate-100 dark:bg-slate-800/80 text-slate-400 border border-slate-200 dark:border-slate-700 font-semibold rounded-xl flex items-center justify-center gap-2 text-sm cursor-not-allowed"
                  >
                    <Lock size={15} />
                    <span>Faqat VIP mijozlar uchun</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={t.wishlist}
                    className={`p-3 rounded-xl border transition-colors ${
                      isWishlisted
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50 text-red-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Heart size={18} className={isWishlisted ? 'fill-current' : ''} />
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label={t.share}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Share2 size={18} />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!validateVariantSelection()) return;
                    onOrder(
                      product,
                      selectedSize,
                      1,
                      selectedImage || selectableImages[0] || undefined
                    );
                  }}
                  className="w-full py-3.5 px-6 bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2.5 transition-colors text-sm"
                >
                  <CreditCard size={18} />
                  <span>{t.buy}</span>
                </button>

                <div className="grid grid-cols-[1fr_auto_auto] gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!validateVariantSelection()) return;
                      onAddToCart(
                        product,
                        selectedSize,
                        1,
                        selectedImage || selectableImages[0] || undefined
                      );
                    }}
                    className="py-3 px-4 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm whitespace-nowrap"
                  >
                    <PlusCircle size={17} />
                    <span>{t.addToCart}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={t.wishlist}
                    className={`p-3 rounded-xl border transition-colors ${
                      isWishlisted
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50 text-red-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Heart size={18} className={isWishlisted ? 'fill-current' : ''} />
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    aria-label={t.share}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Share2 size={18} />
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Quiet Fulfillment Summary */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center justify-between">
              <span>Sotuvchi</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {product.seller?.name || 'YUYU Shop'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Kargo to&apos;lovi</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Xitoy omborida tortilgach (alohida)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Yetkazib berish</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">7–15 kun</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= MOBILE STICKY BOTTOM PURCHASE BAR (< 768px) ================= */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#0B1224]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(15,23,42,0.08)]">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedImage && (
              <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#2563EB]/45 bg-white dark:bg-slate-800 shrink-0">
                <SafeImage
                  src={selectedImage}
                  alt={product.name}
                  optimizeWidth={120}
                  optimizeQuality={70}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-mono tabular-nums text-base font-bold text-[#0F294A] dark:text-blue-400 truncate">
                {effectiveMobilePrice.toLocaleString()} so'm
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Razmer: {selectedSize}
              </p>
            </div>
          </div>

          {isVipLocked ? (
            <button
              type="button"
              onClick={() => onOpenVipModal?.()}
              className="min-h-[46px] flex-1 max-w-[230px] px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md"
            >
              <Crown size={15} />
              <span>VIP bo'lish</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!validateVariantSelection()) return;
                  onAddToCart(
                    product,
                    selectedSize,
                    1,
                    selectedImage || selectableImages[0] || undefined
                  );
                }}
                className="min-h-[46px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700 font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <PlusCircle size={15} />
                <span>Savatga</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!validateVariantSelection()) return;
                  onOrder(
                    product,
                    selectedSize,
                    1,
                    selectedImage || selectableImages[0] || undefined
                  );
                }}
                className="min-h-[46px] px-4 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md shadow-[#0F294A]/20"
              >
                <CreditCard size={15} />
                <span>{t.buy}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* AI Size & Product Q&A Advisor */}
      <ProductAiAdvisor
        product={product}
        currentUser={currentUser}
        selectedSize={selectedSize}
        onSelectSize={(sz) => {
          playSound();
          setSelectedSize(sz);
        }}
        notify={notify}
        safeFetchJSON={safeFetchJSON}
      />

      {/* Discounted Product Bundles Shelf */}
      {onAddBundleToCart && onProductClick && bundles.length > 0 && (
        <ProductBundlesShelf
          currentProduct={product}
          products={allProducts}
          bundles={bundles}
          currentUser={currentUser}
          onAddBundleToCart={onAddBundleToCart}
          onProductClick={onProductClick}
          playSound={playSound}
        />
      )}

      {/* Photo Customer Reviews Section */}
      <PhotoReviewsSection
        product={product}
        currentUser={currentUser}
        onReviewAdded={(pid, review, newRating) => {
          onReviewAdded?.(pid, review, newRating);
          fetchData();
        }}
        onRequireAuth={() => onRequireAuth?.()}
        notify={notify}
      />

      {/* Recently Viewed Shelf */}
      {onProductClick && recentlyViewedIds.length > 0 && (
        <RecentlyViewedShelf
          productIds={recentlyViewedIds}
          products={allProducts}
          excludeId={product.id}
          currentUser={currentUser}
          onProductClick={onProductClick}
        />
      )}

      <ReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmit={handleReviewSubmit}
        playSound={playSound}
        notify={notify}
      />
    </div>
  );
};

const ReviewModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { rating: number; comment: string }) => Promise<void>;
  playSound: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ isOpen, onClose, onSubmit, playSound, notify }) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!comment.trim()) {
      notify("Iltimos, fikringizni yozing", "error");
      return;
    }
    setIsSubmitting(true);
    playSound();
    await onSubmit({ rating, comment });
    setIsSubmitting(false);
    setComment('');
    setRating(5);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/50 backdrop-blur-xs sm:backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        className="yuyu-glass-strong w-full max-w-lg rounded-t-2xl sm:rounded-3xl border p-5 sm:p-7 space-y-5 sm:space-y-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-7"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
        <div className="flex justify-between items-center">
          <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Sharh qoldirish
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800 rounded-xl"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500">Mahsulotni baholang</p>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <motion.button
                key={star}
                type="button"
                whileHover={{ scale: 1.15 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  playSound();
                  setRating(star);
                }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <Star
                  size={28}
                  fill={star <= rating ? 'currentColor' : 'none'}
                  className={star <= rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}
                />
              </motion.button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500">Fikringiz</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Mahsulot sifati va yetkazib berish haqida yozing..."
            className="w-full h-32 yuyu-glass-input border rounded-2xl p-4 text-base sm:text-sm outline-none focus:border-[#2563EB] resize-none"
          />
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-300"
          >
            Bekor qilish
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="min-h-[44px] px-6 py-2.5 bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white font-semibold rounded-xl flex items-center gap-2 text-sm disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            <span>Yuborish</span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};

const ReviewsSection: React.FC<{
  reviews?: any[];
  onWriteReview: () => void;
  playSound: () => void;
}> = ({ reviews, onWriteReview, playSound }) => (
  <section className="pt-8 border-t border-white/70 dark:border-slate-800 space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Xaridorlar sharhlari ({reviews?.length || 0})
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Haqiqiy foydalanuvchilar fikr-mulohazalari
        </p>
      </div>
      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => {
          playSound();
          onWriteReview();
        }}
        className="px-4 py-2.5 rounded-xl border yuyu-glass-subtle hover:bg-white/85 dark:hover:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white transition-colors"
      >
        Sharh yozish
      </motion.button>
    </div>

    {!reviews || reviews.length === 0 ? (
      <div className="py-12 text-center yuyu-glass rounded-3xl border border-dashed space-y-2">
        <MessageCircle size={28} className="mx-auto text-slate-300 dark:text-slate-600" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Hali sharhlar qoldirilmagan. Birinchi bo'lib fikr bildiring.
        </p>
      </div>
    ) : (
      <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reviews.map((r) => (
          <StaggerItem
            key={r.id}
            className="yuyu-glass p-6 rounded-3xl border space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-500/12 dark:bg-slate-800 text-[#2563EB] dark:text-blue-400 flex items-center justify-center font-semibold text-sm">
                  {(r.username || 'M')[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {r.username}
                  </p>
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={11}
                        fill={i < r.rating ? 'currentColor' : 'none'}
                        className={i < r.rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">{r.date}</span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {r.comment}
            </p>
          </StaggerItem>
        ))}
      </StaggerGrid>
    )}
  </section>
);
