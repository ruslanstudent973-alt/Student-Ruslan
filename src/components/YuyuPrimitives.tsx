import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home, Grid, PlayCircle, ShoppingCart, User as UserIcon, Package, Sun, Moon, ArrowUpRight, Star, Volume2, VolumeX, Crown, Lock, Zap, Search, X
} from 'lucide-react';
import { Product, View, User } from '../types';
import { MARKUP_RATE, CURRENCY_RATE } from '../constants';
import { getEffectiveVipStatus } from '../utils/vip';
import { useAdminAccess } from './AdminOnlyGuard';
import { Tilt3DGlassCard } from './GlassMotionPrimitives';
import { getOptimizedImageUrl } from '../lib/imageSpeed';

export const YUYU_AUTH_IMAGE = '/images/yuyu-auth-showcase.webp';
export const YUYU_HERO_IMAGE = '/images/yuyu-hero-storefront.webp';

export const YuyuMonogram: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 34,
  inverted = false
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
    aria-hidden="true"
  >
    <rect
      width="40"
      height="40"
      rx="10"
      fill={inverted ? '#FFFFFF' : '#0F294A'}
    />
    <path
      d="M11 17H29L27 27H13L11 17Z"
      stroke={inverted ? '#0F294A' : '#FFFFFF'}
      strokeWidth="2"
      strokeLinejoin="round"
      fill={inverted ? '#F1F5F9' : '#1E3A8A'}
    />
    <path
      d="M15 17V13C15 11.3431 16.3431 10 18 10H22C23.5685 10 24.8973 11.1643 24.9947 12.7317L25 17"
      stroke={inverted ? '#1D4ED8' : '#93C5FD'}
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M28 10L29.2 12.8L32 14L29.2 15.2L28 18L26.8 15.2L24 14L26.8 12.8L28 10Z"
      fill="#FBBF24"
    />
  </svg>
);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

const loadedImageUrlCache = new Set<string>();

function rememberLoadedImage(url: string) {
  if (!url || (url.startsWith('data:') && url.length > 2048)) return;
  loadedImageUrlCache.add(url);
  if (loadedImageUrlCache.size > 400) {
    const first = loadedImageUrlCache.values().next().value;
    if (first) loadedImageUrlCache.delete(first);
  }
}

export const SafeImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
  sizes?: string;
  optimizeWidth?: number;
  optimizeQuality?: number;
}> = React.memo(({
  src,
  alt,
  className = '',
  fallbackLabel,
  priority = false,
  sizes,
  optimizeWidth = 640,
  optimizeQuality = 76
}) => {
  const baseSrc = React.useMemo(
    () => (optimizeWidth > 0 ? getOptimizedImageUrl(src, optimizeWidth, optimizeQuality) : (src || '')),
    [src, optimizeWidth, optimizeQuality]
  );
  const [retryCount, setRetryCount] = useState(0);
  const finalSrc = React.useMemo(() => {
    if (!baseSrc) return '';
    if (retryCount === 0 || baseSrc.startsWith('data:') || baseSrc.startsWith('blob:')) {
      return baseSrc;
    }
    const sep = baseSrc.includes('?') ? '&' : '?';
    return `${baseSrc}${sep}retry=${retryCount}`;
  }, [baseSrc, retryCount]);

  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(
    () => Boolean(priority) || Boolean(baseSrc && loadedImageUrlCache.has(baseSrc))
  );

  useIsomorphicLayoutEffect(() => {
    setErrored(false);
    setRetryCount(0);
    const el = imgRef.current;
    const isAlreadyReady =
      Boolean(priority) ||
      Boolean(baseSrc && loadedImageUrlCache.has(baseSrc)) ||
      Boolean(el && el.complete && el.naturalWidth > 0);
    setLoaded(isAlreadyReady);
    if (isAlreadyReady && baseSrc && el && el.complete && el.naturalWidth > 0) {
      rememberLoadedImage(baseSrc);
    }
  }, [baseSrc, priority]);

  if (!finalSrc || errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100/80 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package size={28} strokeWidth={1.5} className="mb-1.5 opacity-70" />
        <span className="text-xs font-medium line-clamp-1 max-w-[160px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-200/70 via-white/80 to-slate-200/70 dark:from-slate-800/70 dark:via-slate-700/60 dark:to-slate-800/70 yuyu-shimmer"
        />
      )}
      <img
        ref={imgRef}
        src={finalSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        sizes={sizes || '(max-width: 768px) 50vw, 25vw'}
        referrerPolicy="no-referrer"
        onLoad={() => {
          rememberLoadedImage(baseSrc);
          setLoaded(true);
        }}
        onError={() => {
          if (retryCount === 0 && baseSrc && !baseSrc.startsWith('data:') && !baseSrc.startsWith('blob:')) {
            setRetryCount(1);
            return;
          }
          setErrored(true);
        }}
        className={`${className} transition-opacity duration-150 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
});
SafeImage.displayName = 'SafeImage';


interface DesktopHeaderProps {
  currentView: View;
  currentUser: User;
  cartCount: number;
  onNavigate: (view: View) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onOpenCartDrawer?: () => void;
}

export const DesktopHeader: React.FC<DesktopHeaderProps> = React.memo(({
  currentView,
  currentUser,
  cartCount,
  onNavigate,
  searchQuery = '',
  onSearchChange,
  theme = 'light',
  onToggleTheme,
  onOpenCartDrawer
}) => {
  const vipInfo = getEffectiveVipStatus(currentUser);
  const { isAdminAuthorized } = useAdminAccess();
  const [localSearch, setLocalSearch] = useState(searchQuery);

  React.useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  const handleSearchInput = (val: string) => {
    setLocalSearch(val);
    onSearchChange?.(val);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchChange?.(localSearch);
    if (currentView !== 'search') {
      onNavigate('search');
    }
  };

  const vipRingClass =
    vipInfo.tier === 'DIAMOND'
      ? 'ring-2 ring-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.55)]'
      : vipInfo.tier === 'GOLD'
      ? 'ring-2 ring-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
      : vipInfo.tier === 'SILVER'
      ? 'ring-2 ring-slate-300 shadow-[0_0_10px_rgba(203,213,225,0.4)]'
      : '';

  const navItems: { view: View; label: string; activeViews: View[] }[] = [
    { view: 'home', label: 'Asosiy', activeViews: ['home'] },
    { view: 'catalog', label: 'Katalog', activeViews: ['catalog', 'detail', 'search', 'find_product'] },
    { view: 'tayyor_bozor', label: 'Tayyor Bozor', activeViews: ['tayyor_bozor'] },
    { view: 'auction', label: 'Kim oshdi', activeViews: ['auction'] },
    { view: 'videos', label: 'Videolar', activeViews: ['videos'] },
    { view: 'ai_assistant', label: 'AI Maslahatchi', activeViews: ['ai_assistant'] }
  ];

  const isProfileActive = [
    'profile',
    'orders',
    'receipt',
    'my_requests',
    'my_auctions',
    'affiliate_cabinet',
    'wishlist',
    'promo',
    'partnership',
    'support',
    'referral',
    'stats',
    'manage_orders',
    'manage_products',
    'manage_banners',
    'admin_add_product',
    'admin-users',
    'user_search',
    'admin-partnerships',
    'admin-support',
    'admin_vip',
    'admin_custom_requests',
    'admin_auctions',
    'admin_seller_payouts',
    'admin_tayyor_bozor',
    'admin_affiliates',
    'admin_access',
    'admin_security'
  ].includes(currentView);

  return (
    <header className="sticky top-0 z-40 bg-white/85 md:bg-white/70 dark:bg-[#0B1224]/88 md:dark:bg-[#0B1224]/72 backdrop-blur-md md:backdrop-blur-2xl border-b border-slate-200/80 dark:border-slate-800/70 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
      {/* ================= MOBILE TOP APP BAR (< 768px) ================= */}
      <div className="flex md:hidden items-center justify-between gap-2 px-3 h-14 max-w-full">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="min-h-[44px] flex items-center gap-2 text-left shrink-0 focus-visible:outline-none rounded-xl pr-1"
          aria-label="YUYU Shop Asosiy"
        >
          <YuyuMonogram size={28} />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            YUYU
          </span>
        </button>

        {/* Full-Width Sleek Mobile Search Bar (16px font prevents iOS auto-zoom) */}
        <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
          <div className="relative flex items-center">
            <Search
              size={16}
              className="absolute left-3 text-slate-400 pointer-events-none shrink-0"
            />
            <input
              type="search"
              value={localSearch}
              onFocus={() => {
                if (currentView !== 'search' && currentView !== 'catalog') {
                  onNavigate('search');
                }
              }}
              onChange={(e) => {
                handleSearchInput(e.target.value);
                if (currentView !== 'search') {
                  onNavigate('search');
                }
              }}
              placeholder="1688 va Taobao dan izlash..."
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => handleSearchInput('')}
                aria-label="Qidiruvni tozalash"
                className="absolute right-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </form>

        {/* Essential Mobile Quick Icons (44x44px hitboxes) */}
        <div className="flex items-center gap-1 shrink-0">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Tungi rejim' : 'Kunduzgi rejim'}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'light' ? (
                <Moon size={18} />
              ) : (
                <Sun size={18} className="text-amber-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => (onOpenCartDrawer ? onOpenCartDrawer() : onNavigate('cart'))}
            aria-label="Savat"
            className="relative min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ShoppingCart size={19} />
            {cartCount > 0 && (
              <span className="absolute top-1.5 right-1.5 bg-[#2563EB] text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full min-w-[17px] leading-none text-center shadow-sm">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ================= DESKTOP STICKY HEADER (>= 768px) ================= */}
      <div className="hidden md:flex max-w-[1440px] mx-auto px-6 lg:px-10 h-[72px] items-center justify-between gap-5">
        {/* Zone 1: Brand Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F294A] rounded-lg"
        >
          <YuyuMonogram size={32} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            YUYU Shop
          </span>
        </motion.button>

        {/* Zone 2: Primary Navigation Links + Centered Desktop Search */}
        <div className="flex items-center gap-5 lg:gap-7 flex-1 justify-center max-w-4xl">
          <nav className="flex items-center gap-4 lg:gap-6 shrink-0" aria-label="Asosiy navigatsiya">
            {navItems.map((item) => {
              const isActive = item.activeViews.includes(currentView);
              return (
                <motion.button
                  key={item.view}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onNavigate(item.view)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F294A] rounded inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'text-[#0F294A] dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="yuyu-desktop-nav-underline"
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      className="absolute left-0 right-0 -bottom-[19px] h-[2.5px] rounded-full bg-[#2563EB] dark:bg-blue-400"
                    />
                  )}
                </motion.button>
              );
            })}
          </nav>

          {/* Centered Desktop Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden xl:block w-full max-w-[260px]">
            <div className="relative flex items-center">
              <Search size={15} className="absolute left-3.5 text-slate-400 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onFocus={() => {
                  if (currentView !== 'search') onNavigate('search');
                }}
                onChange={(e) => {
                  handleSearchInput(e.target.value);
                  if (currentView !== 'search') onNavigate('search');
                }}
                placeholder="Mahsulot qidirish..."
                className="w-full h-10 pl-9 pr-7 rounded-xl yuyu-glass-input border text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#2563EB] transition-colors"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => handleSearchInput('')}
                  aria-label="Tozalash"
                  className="absolute right-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Zone 3: Desktop Utility Actions (Search on md-lg, Theme Toggle, Profile, Cart) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('search')}
            aria-label="Qidiruv"
            className="xl:hidden w-10 h-10 rounded-xl yuyu-glass-subtle border flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
          >
            <Search size={16} />
          </button>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'Tungi rejim' : 'Kunduzgi rejim'}
              className="w-10 h-10 rounded-xl yuyu-glass-subtle border flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              title={theme === 'light' ? 'Tungi rejim' : 'Kunduzgi rejim'}
            >
              {theme === 'light' ? (
                <Moon size={16} />
              ) : (
                <Sun size={16} className="text-amber-400" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className={`h-10 px-3.5 rounded-xl border inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap transition-colors ${
              isProfileActive
                ? 'bg-blue-50/90 dark:bg-blue-950/60 border-[#2563EB]/40 text-[#0F294A] dark:text-blue-300 font-semibold'
                : 'yuyu-glass-subtle text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
            }`}
          >
            {vipInfo.isVip ? (
              <span
                className={`relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#090D16] text-amber-300 ${vipRingClass}`}
                title={vipInfo.label}
              >
                <UserIcon size={12} className={vipInfo.tier === 'DIAMOND' ? 'text-cyan-300' : vipInfo.tier === 'SILVER' ? 'text-slate-200' : 'text-amber-300'} />
                <Crown
                  size={10}
                  className={`absolute -top-1.5 -right-1.5 drop-shadow ${
                    vipInfo.tier === 'DIAMOND'
                      ? 'text-cyan-400 fill-cyan-400'
                      : vipInfo.tier === 'SILVER'
                      ? 'text-slate-300 fill-slate-300'
                      : 'text-amber-400 fill-amber-400'
                  }`}
                />
              </span>
            ) : (
              <UserIcon size={15} />
            )}
            <span>{isAdminAuthorized ? 'Admin' : 'Kabinet'}</span>
          </button>

          <motion.button
            type="button"
            whileHover={{ y: -1.5, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => (onOpenCartDrawer ? onOpenCartDrawer() : onNavigate('cart'))}
            className="inline-flex items-center gap-2.5 px-4 h-10 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 shadow-md shadow-[#0F294A]/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F294A]"
          >
            <ShoppingCart size={16} />
            <span>Savat</span>
            <AnimatePresence mode="popLayout">
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                  className="font-mono tabular-nums text-xs px-1.5 py-0.5 rounded-md bg-white/20"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </header>
  );
});
DesktopHeader.displayName = 'DesktopHeader';

interface DesktopFooterProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNavigate: (view: View) => void;
}

export const DesktopFooter: React.FC<DesktopFooterProps> = React.memo(({
  theme,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  onNavigate
}) => (
  <footer className="hidden md:block mt-20 border-t border-white/80 dark:border-slate-800/70 bg-white/55 dark:bg-[#0B1224]/60 backdrop-blur-2xl">
    <div className="max-w-[1440px] mx-auto px-6 lg:px-10 py-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <YuyuMonogram size={26} />
          <span className="font-display font-bold text-base text-slate-900 dark:text-white">
            YUYU Shop
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          1688, Taobao va Pinduoduo platformalaridan ishonchli logistika va zamonaviy xarid.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
        <button type="button" onClick={() => onNavigate('catalog')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Katalog
        </button>
        <button type="button" onClick={() => onNavigate('tayyor_bozor')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Tayyor Bozor
        </button>
        <button type="button" onClick={() => onNavigate('auction')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Kim oshdi
        </button>
        <button type="button" onClick={() => onNavigate('videos')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Videolar
        </button>
        <button type="button" onClick={() => onNavigate('ai_assistant')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          AI Maslahatchi
        </button>
        <button type="button" onClick={() => onNavigate('orders')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Buyurtmalar
        </button>
        <button type="button" onClick={() => onNavigate('affiliate_cabinet')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Hamkorlik (Pul ishlash)
        </button>
        <button type="button" onClick={() => onNavigate('support')} className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap">
          Yordam
        </button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onToggleSound}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-800/70 backdrop-blur-lg border border-white/90 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap shadow-sm"
        >
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} className="text-slate-400" />}
          <span>{soundEnabled ? 'Ovoz yoqilgan' : "Ovoz o'chirilgan"}</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-800/70 backdrop-blur-lg border border-white/90 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap shadow-sm"
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} className="text-amber-400" />}
          <span>{theme === 'light' ? "Tungi rejim" : "Kunduzgi rejim"}</span>
        </motion.button>
      </div>
    </div>
  </footer>
));
DesktopFooter.displayName = 'DesktopFooter';

interface MobileBottomNavProps {
  currentView: View;
  cartCount: number;
  onNavigate: (view: View) => void;
  currentUser?: User | null;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = React.memo(({
  currentView,
  cartCount,
  onNavigate,
  currentUser
}) => {
  const vipInfo = getEffectiveVipStatus(currentUser);
  const { isAdminAuthorized } = useAdminAccess();

  // Hide bottom tab bar on Product Detail page so the PDP Sticky Purchase Bar owns the bottom thumb zone cleanly
  if (currentView === 'detail') {
    return null;
  }

  const mobileVipRing =
    vipInfo.tier === 'DIAMOND'
      ? 'ring-2 ring-cyan-400 rounded-full p-0.5 shadow-[0_0_10px_rgba(34,211,238,0.5)]'
      : vipInfo.tier === 'GOLD'
      ? 'ring-2 ring-amber-400 rounded-full p-0.5 shadow-[0_0_10px_rgba(251,191,36,0.5)]'
      : vipInfo.tier === 'SILVER'
      ? 'ring-2 ring-slate-300 rounded-full p-0.5'
      : '';

  const items: { view: View; activeViews: View[]; label: string; icon: React.ReactNode }[] = [
    {
      view: 'home',
      activeViews: ['home'],
      label: 'Asosiy',
      icon: <Home size={20} />
    },
    {
      view: 'catalog',
      activeViews: ['catalog', 'search', 'find_product', 'videos', 'tayyor_bozor', 'auction'],
      label: 'Katalog',
      icon: <Grid size={20} />
    },
    {
      view: 'cart',
      activeViews: ['cart', 'payment'],
      label: 'Savat',
      icon: (
        <div className="relative">
          <ShoppingCart size={20} />
          {cartCount > 0 && (
            <motion.span
              key={cartCount}
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className="absolute -top-1.5 -right-2.5 bg-[#2563EB] text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full min-w-[17px] leading-none text-center shadow-sm"
            >
              {cartCount}
            </motion.span>
          )}
        </div>
      )
    },
    {
      view: 'orders',
      activeViews: ['orders', 'receipt', 'my_requests', 'my_auctions'],
      label: 'Buyurtma',
      icon: <Package size={20} />
    },
    {
      view: 'profile',
      activeViews: [
        'profile',
        'affiliate_cabinet',
        'wishlist',
        'promo',
        'partnership',
        'support',
        'referral',
        'stats',
        'manage_orders',
        'manage_products',
        'manage_banners',
        'admin_add_product',
        'admin-users',
        'user_search',
        'admin-partnerships',
        'admin-support',
        'admin_vip',
        'admin_custom_requests',
        'admin_auctions',
        'admin_seller_payouts',
        'admin_tayyor_bozor',
        'admin_affiliates',
        'admin_access',
        'admin_security'
      ],
      label: isAdminAuthorized ? 'Admin' : 'Kabinet',
      icon: (
        <div className={`relative ${mobileVipRing}`}>
          <UserIcon size={19} />
          {vipInfo.isVip && (
            <Crown
              size={11}
              className={`absolute -top-1.5 -right-1.5 ${
                vipInfo.tier === 'DIAMOND'
                  ? 'text-cyan-400 fill-cyan-400'
                  : vipInfo.tier === 'SILVER'
                  ? 'text-slate-300 fill-slate-300'
                  : 'text-amber-400 fill-amber-400'
              }`}
            />
          )}
        </div>
      )
    }
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/92 dark:bg-[#0B1224]/92 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 shadow-[0_-8px_28px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      aria-label="Mobil navigatsiya"
    >
      <div className="grid grid-cols-5 items-center h-16 px-1">
        {items.map((item) => {
          const active = item.activeViews.includes(currentView);
          return (
            <motion.button
              key={item.view}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => onNavigate(item.view)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                active
                  ? 'text-[#2563EB] dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="yuyu-mobile-nav-bg"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="absolute inset-x-1.5 inset-y-1 rounded-xl bg-blue-500/10 dark:bg-blue-400/15 -z-10"
                />
              )}
              {item.icon}
              <span className="text-[10px] leading-none tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
});
MobileBottomNav.displayName = 'MobileBottomNav';

export const ProductCard: React.FC<{
  product: Product;
  onClick: () => void;
  currentUser?: User | null;
  priority?: boolean;
}> = React.memo(({ product, onClick, currentUser, priority = false }) => {
  const displayPrice = Math.round(product.pinduoduoPrice * MARKUP_RATE * CURRENCY_RATE);
  const displayOldPrice = product.oldPrice
    ? Math.round(product.oldPrice * MARKUP_RATE * CURRENCY_RATE)
    : null;
  const discountPct =
    product.oldPrice && product.oldPrice > product.pinduoduoPrice
      ? Math.round((1 - product.pinduoduoPrice / product.oldPrice) * 100)
      : null;

  const vipInfo = getEffectiveVipStatus(currentUser);
  const hasVipPrice = Boolean(product.vipPrice && product.vipPrice > 0 && product.vipPrice < displayPrice);
  const isLockedForUser = Boolean(product.isVipOnly && !vipInfo.hasVipOnlyAccess);

  return (
    <Tilt3DGlassCard
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      maxTilt={6}
      className={`group cursor-pointer yuyu-glass rounded-2xl md:rounded-3xl border overflow-hidden flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
        !priority ? 'yuyu-cv-card' : ''
      } ${
        product.isVipOnly
          ? 'border-amber-400/70 dark:border-amber-400/50 hover:border-amber-400'
          : 'border-white/90 dark:border-slate-700/60 hover:border-blue-200/90 dark:hover:border-blue-500/40'
      }`}
    >
      {/* Image Stage: Compact square on mobile 2-col grid, aspect-[4/3] on tablet/desktop */}
      <div className="aspect-square sm:aspect-[4/3] w-full bg-white/55 dark:bg-slate-800/50 relative overflow-hidden flex items-center justify-center p-2.5 sm:p-4 md:p-5 border-b border-white/70 dark:border-slate-700/40">
        <SafeImage
          src={product.images?.[0]}
          alt={product.name}
          fallbackLabel={product.name}
          priority={priority}
          optimizeWidth={480}
          optimizeQuality={76}
          sizes="(max-width: 768px) 48vw, (max-width: 1200px) 33vw, 20vw"
          className="w-full h-full object-contain transition-transform duration-300 ease-out md:group-hover:scale-105"
        />

        {product.isVipOnly && (
          <div className="absolute top-2 left-2 md:top-3 md:left-3 inline-flex items-center gap-1 px-2 py-0.5 md:px-2.5 md:py-1 rounded-lg md:rounded-xl bg-[#070B14]/95 border border-amber-400/60 text-amber-300 text-[9px] md:text-[10px] font-mono font-bold shadow-sm">
            {isLockedForUser ? <Lock size={10} /> : <Crown size={10} />}
            <span className="truncate max-w-[110px] md:max-w-none">VIP mahsulot</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3 sm:p-4 md:p-5 flex-1 flex flex-col justify-between gap-2.5 md:gap-4">
        <div className="space-y-1">
          {/* Unboxed quiet metadata row */}
          <div className="flex items-center justify-between gap-1.5 text-[11px] md:text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">
              {product.category}
              {product.isOriginal ? ' · Original' : ''}
            </span>
            <span className="inline-flex items-center gap-0.5 shrink-0 font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <Star size={11} className="text-amber-500 fill-amber-500" />
              {product.rating}
            </span>
          </div>

          <h4 className="font-display text-[13px] sm:text-sm md:text-base font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2 md:group-hover:text-[#2563EB] dark:md:group-hover:text-blue-400 transition-colors">
            {product.name}
          </h4>
        </div>

        <div className="pt-2 md:pt-3 border-t border-white/70 dark:border-slate-700/50 space-y-1.5 md:space-y-2">
          <div className="flex items-end justify-between gap-1.5">
            <div className="space-y-0.5 min-w-0">
              {displayOldPrice && (
                <div className="flex items-center gap-1 text-[10px] md:text-xs font-mono tabular-nums">
                  <span className="text-slate-400 line-through truncate">
                    {displayOldPrice.toLocaleString()}
                  </span>
                  {discountPct && discountPct > 0 && (
                    <span className="text-red-600 dark:text-red-400 font-semibold shrink-0">
                      -{discountPct}%
                    </span>
                  )}
                </div>
              )}
              <p className="font-mono tabular-nums text-xs sm:text-sm md:text-base font-bold text-[#0F294A] dark:text-blue-400 truncate">
                {displayPrice.toLocaleString()} so'm
              </p>
            </div>

            <span
              aria-hidden="true"
              className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-[#0F294A] dark:text-blue-300 md:text-slate-600 md:dark:text-slate-300 md:group-hover:bg-[#2563EB] md:group-hover:border-[#2563EB] md:group-hover:text-white flex items-center justify-center transition-colors shrink-0 shadow-xs"
            >
              {isLockedForUser ? <Lock size={13} className="text-amber-500" /> : <ArrowUpRight size={14} />}
            </span>
          </div>

          {hasVipPrice && product.vipPrice && (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 md:px-2.5 md:py-1 rounded-lg md:rounded-xl bg-[#070B14]/95 border border-amber-400/50 text-amber-300 text-[10px] md:text-[11px] font-mono tabular-nums font-bold w-full justify-between">
              <span className="inline-flex items-center gap-1 shrink-0">
                <Crown size={10} className="text-amber-400 shrink-0" />
                <span>VIP:</span>
              </span>
              <span className="truncate">{product.vipPrice.toLocaleString()} so'm</span>
            </div>
          )}
        </div>
      </div>
    </Tilt3DGlassCard>
  );
});
ProductCard.displayName = 'ProductCard';

export const ProductCardSkeleton: React.FC = React.memo(() => (
  <div
    aria-hidden="true"
    className="yuyu-glass rounded-2xl md:rounded-3xl border border-white/85 dark:border-slate-700/50 overflow-hidden flex flex-col h-full min-h-[240px] md:min-h-[320px]"
  >
    <div className="aspect-square sm:aspect-[4/3] w-full bg-slate-200/70 dark:bg-slate-800/70 border-b border-white/70 dark:border-slate-700/40 yuyu-shimmer" />
    <div className="p-3 sm:p-4 md:p-5 flex-1 flex flex-col justify-between gap-2.5 md:gap-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="h-3 w-16 rounded-md bg-slate-200/80 dark:bg-slate-700/70 yuyu-shimmer" />
          <div className="h-3 w-8 rounded-md bg-slate-200/80 dark:bg-slate-700/70 yuyu-shimmer" />
        </div>
        <div className="h-3.5 md:h-4 w-11/12 rounded-lg bg-slate-200/85 dark:bg-slate-700/75 yuyu-shimmer" />
        <div className="h-3.5 md:h-4 w-3/4 rounded-lg bg-slate-200/80 dark:bg-slate-700/70 yuyu-shimmer" />
      </div>
      <div className="pt-2 md:pt-3 border-t border-white/70 dark:border-slate-700/50 flex items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="h-2.5 w-12 rounded-md bg-slate-200/75 dark:bg-slate-700/65 yuyu-shimmer" />
          <div className="h-4 md:h-5 w-20 md:w-28 rounded-lg bg-slate-200/90 dark:bg-slate-700/80 yuyu-shimmer" />
        </div>
        <div className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-slate-200/85 dark:bg-slate-700/75 yuyu-shimmer shrink-0" />
      </div>
    </div>
  </div>
));
ProductCardSkeleton.displayName = 'ProductCardSkeleton';
