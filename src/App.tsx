'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { Check, Ban, Bell, Sparkles, Star, ShieldCheck } from 'lucide-react';
import {
  Product, View, User, Order, Banner, ProductVideo, CustomRequest,
  CargoStage, ProductBundle, SizeGuide, Review, SavedAddress
} from './types';
import { getCargoStageMeta } from './lib/cargoStages';
import { MARKUP_RATE, CURRENCY_RATE } from './constants';
import { DesktopHeader, DesktopFooter, MobileBottomNav } from './components/YuyuPrimitives';
import { GlobalAmbientCanvas, pageTransitionVariants } from './components/GlassMotionPrimitives';
import {
  LoadingView, HomeView, CatalogView, SearchView, DetailView
} from './components/StorefrontViews';
import { AuthView } from './components/AuthView';
import { SmartPwaManager, triggerPushPermissionPrompt } from './components/SmartPwaManager';
import { VideoReelsView } from './components/VideoReelsView';
import {
  FloatingPhotoRequestButton,
  FindProductView,
  MyCustomRequestsView,
  AdminCustomRequestsView,
  customRequestToProduct
} from './components/CustomRequestComponents';
import {
  CartView, CartDrawer, PaymentView, ReceiptView, OrdersView
} from './components/CheckoutViews';
import {
  ProfileView, StatsView, AdminOrdersView, AdminAddProductView,
  ManageProductsView, ManageBannersView, UserSearchView,
  AdminPartnershipsView, AdminSupportView, WishlistView,
  SupportView, PartnershipView, PromoCodesView, ReferralView
} from './components/WorkspaceViews';
import { VipSubscribeModal, AdminVipManagementView } from './components/VipComponents';
import { AdminAccessView } from './components/AdminAccessView';
import { AdminSecurityView } from './components/AdminSecurityView';
import { AdminAccessProvider, withAdminOnly } from './components/AdminOnlyGuard';
import {
  AiAssistantView,
  FloatingAiDrawer,
  INITIAL_AI_MESSAGES,
  type AiChatEntry
} from './components/AiAssistantViews';
import {
  LiveAuctionView,
  MyAuctionsView,
  AdminAuctionsView,
  auctionToOrderProduct
} from './components/AuctionViews';
import { SellerPayoutsAdminView } from './components/SellerPayoutsAdminView';
import {
  TayyorBozorStorefront,
  AdminTayyorBozorView
} from './components/TayyorBozorViews';
import {
  AffiliateCabinetView,
  AdminAffiliateView
} from './components/AffiliateViews';
import {
  captureAffiliateRefFromUrl,
  getStoredAffiliateRef,
  extractDeepLinkProductId
} from './utils/affiliateTracking';
import { getEffectiveVipStatus } from './utils/vip';
import {
  clearCachedSessionUser,
  getCanonicalUserId,
  getSuggestedDeviceLabel,
  matchesUserIdentity,
  persistCachedSessionUser,
  readCachedSessionUser,
  readLastSafeView,
  readStoredAdminDeviceToken,
  readStoredSessionId,
  writeLastSafeView,
  writeStoredAdminDeviceToken
} from './utils/authHelpers';
import { soundEngine } from './utils/soundEngine';
import { AdminBundlesManager } from './components/FeatureBundlesSection';
import { SizeGuideModal, AdminSizeGuidesManager } from './components/SizeGuideModal';
import { FloatingCompareBar, CompareModal } from './components/RecentlyViewedAndCompare';
import { OrderChatModal, AdminChatsView } from './components/OrderChatModal';
import { AdminAnalyticsView } from './components/AdminAnalyticsView';

// Higher-Order Component ('admin_only') protected Admin Panel views
const ProtectedStatsView = withAdminOnly(StatsView, { permission: 'admin_only' });
const ProtectedAdminOrdersView = withAdminOnly(AdminOrdersView, { permission: 'admin_only' });
const ProtectedManageBannersView = withAdminOnly(ManageBannersView, { permission: 'admin_only' });
const ProtectedManageProductsView = withAdminOnly(ManageProductsView, { permission: 'admin_only' });
const ProtectedUserSearchView = withAdminOnly(UserSearchView, { permission: 'admin_only' });
const ProtectedAdminAddProductView = withAdminOnly(AdminAddProductView, { permission: 'admin_only' });
const ProtectedAdminPartnershipsView = withAdminOnly(AdminPartnershipsView, { permission: 'admin_only' });
const ProtectedAdminSupportView = withAdminOnly(AdminSupportView, { permission: 'admin_only' });
const ProtectedAdminVipManagementView = withAdminOnly(AdminVipManagementView, { permission: 'admin_only' });
const ProtectedAdminBundlesView = withAdminOnly(AdminBundlesManager, { permission: 'admin_only' });
const ProtectedAdminSizeGuidesView = withAdminOnly(AdminSizeGuidesManager, { permission: 'admin_only' });
const ProtectedAdminChatsView = withAdminOnly(AdminChatsView, { permission: 'admin_only' });
const ProtectedAdminAnalyticsView = withAdminOnly(AdminAnalyticsView, { permission: 'admin_only' });
const ProtectedAdminCustomRequestsView = withAdminOnly(AdminCustomRequestsView, { permission: 'admin_only' });
const ProtectedAdminAccessView = withAdminOnly(AdminAccessView, { permission: 'admin_only' });
const ProtectedAdminSecurityView = withAdminOnly(AdminSecurityView, { permission: 'admin_only' });
const ProtectedAdminAuctionsView = withAdminOnly(AdminAuctionsView, { permission: 'admin_only' });
const ProtectedAdminSellerPayoutsView = withAdminOnly(SellerPayoutsAdminView, { permission: 'admin_only' });
const ProtectedAdminTayyorBozorView = withAdminOnly(AdminTayyorBozorView, { permission: 'admin_only' });
const ProtectedAdminAffiliateView = withAdminOnly(AdminAffiliateView, { permission: 'admin_only' });

const translations = {
  uz: {
    welcome: 'YUYU Shop',
    mallDesc: 'Xitoydan (1688, Taobao, Pinduoduo) tovar keltirish',
    authBtn: 'Bot orqali kodni olish',
    back: 'Orqaga',
    home: 'Asosiy',
    catalog: 'Katalog',
    search: 'Qidiruv',
    profile: 'Kabinet',
    orders: 'Buyurtmalar',
    referral: 'Taklif dasturi',
    price: 'Narx',
    buy: 'Hoziroq xarid qilish',
    share: 'Ulashish',
    size: 'Variant',
    track: 'Trek',
    paid: "To'landi",
    pending: 'Kutilmoqda',
    verifying: 'Tekshirilmoqda',
    shipped: "Yo'lda",
    delivered: 'Yetib keldi',
    cancelled: 'Bekor qilindi',
    copied: 'Nusxalandi',
    paymentTitle: "To'lovni rasmiylashtirish",
    uploadReceipt: 'Chek rasmini yuklash',
    confirmPayment: "To'lovni tasdiqlash",
    verifyingPayment: "To'lov yuborilmoqda...",
    bio: 'Men haqimda',
    editProfile: 'Profilni tahrirlash',
    userList: 'Foydalanuvchilar',
    addProduct: "Yangi mahsulot qo'shish",
    manageOrders: 'Buyurtmalarni boshqarish',
    telegramId: 'Telegram ID',
    phoneNumber: 'Telefon raqami',
    cart: 'Savat',
    addToCart: "Savatga qo'shish",
    emptyCart: "Savatingiz hozircha bo'sh",
    checkout: "To'lovga o'tish",
    total: 'Jami',
    address: 'Yetkazib berish manzili',
    enterAddress: "Viloyat, tuman, ko'cha, uy raqami",
    receipt: 'Chek',
    viewReceipt: "Chekni ko'rish",
    orderDate: 'Sana',
    orderId: 'Buyurtma ID',
    paymentStatus: "To'lov holati",
    scanQR: 'Buyurtmani tekshirish uchun QR kod',
    adminOrders: 'Barcha buyurtmalar',
    wishlist: 'Saralanganlar',
    support: 'Yordam',
    promo: 'Promo-kodlar',
    partnership: 'Hamkorlik dasturi',
    partnershipDesc: "Hamkor bo'ling va chegirmali promo-kodlarga ega bo'ling",
    partnerships: "Hamkorlik so'rovlari",
    stats: 'Statistika',
    stock: 'Ombor',
    outOfStock: "Sotuvda yo'q",
    apply: "Qo'llash",
    filter: 'Filtr',
    minPrice: 'Min narx',
    maxPrice: 'Max narx',
    rating: 'Reyting',
    vipStatus: 'VIP Maqom',
    silver: 'Kumush',
    gold: 'Oltin',
    vip: 'VIP',
    promoCode: 'Promo-kod',
    enterPromo: 'Promo-kodni kiriting',
    invalidPromo: "Noto'g'ri promo-kod",
    promoApplied: "Promo-kod qo'llanildi!",
    partnership20k: '20 000 UZS — 40% chegirma',
    partnership30k: '30 000 UZS — 55% chegirma',
    partnershipSuccess: "Hamkorlik so'rovi yuborildi!",
    myPromoCodes: 'Mening promo-kodlarim'
  }
};

const safeFetchJSON = async (url: string, options?: RequestInit, retries = 3) => {
  const adminToken = readStoredAdminDeviceToken();
  const baseHeaders: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  if (adminToken) {
    baseHeaders['x-admin-device-token'] = adminToken;
  }
  const mergedOptions: RequestInit = {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...baseHeaders,
      ...(options?.headers as Record<string, string> | undefined)
    }
  };

  for (let i = 0; i < retries; i++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(url, { ...mergedOptions, signal: options?.signal || controller.signal });
      window.clearTimeout(timeoutId);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();

      if (!res.ok) {
        const text = await res.text();
        let errorDetail = text.trim().startsWith('<')
          ? `Server vaqtincha javob bermadi (${res.status})`
          : text.substring(0, 140);
        let parsedJsonErr = false;
        try {
          const json = JSON.parse(text);
          errorDetail = json.error || json.message || errorDetail;
          parsedJsonErr = true;
        } catch {}
        const err: any = new Error(errorDetail);
        err.status = res.status;
        err.isJsonError = parsedJsonErr;
        throw err;
      }

      if (contentType.includes('application/json')) {
        return await res.json();
      }

      const text = await res.text();
      const trimmed = text.trim();
      if (!trimmed || trimmed.startsWith('<')) {
        throw new Error('Server vaqtincha yangilanmoqda, iltimos qayta urinib ko‘ring');
      }
      return JSON.parse(trimmed);
    } catch (e: any) {
      window.clearTimeout(timeoutId);
      if (e?.isJsonError || (e?.status && e.status >= 400 && e.status < 500)) {
        throw e;
      }
      if (i === retries - 1) {
        console.warn(`Fetch (${url}) tugallanmadi:`, e?.message);
        throw e;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (i + 1)));
    }
  }
};

const App: React.FC<{
  initialProducts?: Product[];
  initialBanners?: Banner[];
  initialCategories?: Array<{ slug: string; name: string; imageUrl?: string; sortOrder?: number }>;
  initialStoreConfig?: Record<string, any> | null;
}> = ({
  initialProducts = [],
  initialBanners = [],
  initialCategories = [],
  initialStoreConfig = null
}) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [themeHydrated, setThemeHydrated] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [currentView, setCurrentView] = useState<View>('loading');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCatalogCategory, setSelectedCatalogCategory] = useState<string>('Barchasi');
  const [pendingOrderData, setPendingOrderData] = useState<{
    product: Product;
    size: string;
    selectedSize?: string;
    selectedImage?: string;
    selectedColor?: string;
    selectedColorImage?: string;
    quantity?: number;
    cartItemId?: string;
    cartItemIds?: string[];
    items?: any[];
    bundleDiscount?: number;
    bundleIds?: string[];
    auctionId?: string;
  } | null>(null);
  const [returnAfterAuthView, setReturnAfterAuthView] = useState<View | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] = useState<{ id: string; message: string; type: string }[]>([]);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [productToDuplicate, setProductToDuplicate] = useState<Product | null>(null);
  const [aiMessages, setAiMessages] = useState<AiChatEntry[]>(INITIAL_AI_MESSAGES);

  const [wishlist, setWishlist] = useState<string[]>([]);
  const [promoCodes, setPromoCodes] = useState<any[]>([]);
  const [partnerships, setPartnerships] = useState<any[]>([]);
  const [supportMessages, setSupportMessages] = useState<any[]>([]);
  const [filters, setFilters] = useState({ minPrice: 0, maxPrice: 10000000, rating: 0 });
  const [cart, setCart] = useState<any[]>([]);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>(initialProducts);
  const [orders, setOrders] = useState<Order[]>([]);
  const [banners, setBanners] = useState<Banner[]>(initialBanners);
  const [dbCategories, setDbCategories] = useState<Array<{ slug: string; name: string; imageUrl?: string; sortOrder?: number }>>(initialCategories);
  const [storeConfig, setStoreConfig] = useState<Record<string, any> | null>(initialStoreConfig);
  const [productVideos, setProductVideos] = useState<ProductVideo[]>([]);
  const [customRequests, setCustomRequests] = useState<CustomRequest[]>([]);
  const [pendingSellerPayoutActionsCount, setPendingSellerPayoutActionsCount] = useState<number>(0);
  const [pendingResaleCount, setPendingResaleCount] = useState<number>(0);
  const [pendingAffiliatePayoutsCount, setPendingAffiliatePayoutsCount] = useState<number>(0);
  const [securityAttacks24h, setSecurityAttacks24h] = useState<number>(0);
  const [pendingDeepLinkProductId, setPendingDeepLinkProductId] = useState<string | null>(null);
  const [isInitialLoaded, setIsInitialLoaded] = useState(initialProducts.length > 0);
  const [sessionResolved, setSessionResolved] = useState(false);
  const [isVipModalOpen, setIsVipModalOpen] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [bundles, setBundles] = useState<ProductBundle[]>([]);
  const [sizeGuides, setSizeGuides] = useState<SizeGuide[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [sizeGuideCategory, setSizeGuideCategory] = useState<string | null>(null);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [activeChatOrder, setActiveChatOrder] = useState<Order | null>(null);
  const [unreadChatCounts, setUnreadChatCounts] = useState<Record<string, number>>({});
  const [unreadAdminChatsCount, setUnreadAdminChatsCount] = useState<number>(0);

  const fetchBundles = useCallback(async () => {
    try {
      const res = await fetch('/api/bundles');
      const data = await res.json();
      if (res.ok && Array.isArray(data?.bundles)) setBundles(data.bundles);
    } catch {}
  }, []);

  const fetchSizeGuides = useCallback(async () => {
    try {
      const res = await fetch('/api/size-guides');
      const data = await res.json();
      if (res.ok && Array.isArray(data?.sizeGuides)) setSizeGuides(data.sizeGuides);
    } catch {}
  }, []);

  const fetchUnreadChats = useCallback(async () => {
    if (!currentUser?.telegramId) return;
    try {
      const res = await fetch(
        `/api/orders/unread-counts?userId=${encodeURIComponent(currentUser.telegramId)}`,
        { headers: { 'x-user-id': currentUser.telegramId } }
      );
      const data = await res.json();
      if (res.ok && data?.counts) setUnreadChatCounts(data.counts);
    } catch {}
    const adminToken = readStoredAdminDeviceToken();
    if (adminToken) {
      try {
        const res = await fetch('/api/orders/unread-counts?scope=admin', {
          headers: { 'x-admin-device-token': adminToken }
        });
        const data = await res.json();
        if (res.ok) setUnreadAdminChatsCount(Number(data?.totalUnread) || 0);
      } catch {}
    }
  }, [currentUser?.telegramId]);

  // Hydrate recently viewed & compare IDs from localStorage
  useEffect(() => {
    try {
      const rv = JSON.parse(localStorage.getItem('yuyu_recently_viewed') || '[]');
      if (Array.isArray(rv)) setRecentlyViewedIds(rv.slice(0, 20));
      const cp = JSON.parse(localStorage.getItem('yuyu_compare_ids') || '[]');
      if (Array.isArray(cp)) setCompareIds(cp.slice(0, 4));
    } catch {}
    fetchBundles();
    fetchSizeGuides();
  }, [fetchBundles, fetchSizeGuides]);

  // Record recently viewed product & sync preferences
  useEffect(() => {
    if (!selectedProduct?.id) return;
    setRecentlyViewedIds((prev) => {
      const next = [selectedProduct.id, ...prev.filter((id) => id !== selectedProduct.id)].slice(0, 20);
      try {
        localStorage.setItem('yuyu_recently_viewed', JSON.stringify(next));
      } catch {}
      if (currentUser?.telegramId) {
        fetch('/api/user/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': currentUser.telegramId },
          body: JSON.stringify({ userId: currentUser.telegramId, recentlyViewed: next })
        }).catch(() => {});
      }
      return next;
    });
  }, [selectedProduct?.id, currentUser?.telegramId]);

  useEffect(() => {
    if (!currentUser?.telegramId) return;
    fetchUnreadChats();
    const timer = window.setInterval(fetchUnreadChats, 30000);
    return () => window.clearInterval(timer);
  }, [currentUser?.telegramId, fetchUnreadChats]);

  const t = translations.uz;

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setNotifications((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 3000);
  }, []);

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        let next: string[];
        if (prev.includes(productId)) {
          next = prev.filter((id) => id !== productId);
          notify("Solishtirishdan olib tashlandi", 'info');
        } else if (prev.length >= 4) {
          notify("Ko'pi bilan 4 ta mahsulotni solishtirish mumkin", 'info');
          return prev;
        } else {
          next = [...prev, productId];
          notify("Solishtirishga qo'shildi", 'success');
        }
        try {
          localStorage.setItem('yuyu_compare_ids', JSON.stringify(next));
        } catch {}
        if (currentUser?.telegramId) {
          fetch('/api/user/preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-user-id': currentUser.telegramId },
            body: JSON.stringify({ userId: currentUser.telegramId, compareIds: next })
          }).catch(() => {});
        }
        return next;
      });
    },
    [currentUser?.telegramId, notify]
  );

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundEngine.setEnabled(next);
    if (next) {
      soundEngine.playPreset('toggle', 'ovoz yoqildi');
    }
  };

  const playClickSound = (label?: string) => {
    soundEngine.playPreset('soft', label || 'btn');
  };

  // Global unique sound delegation for every button, link, and interactive card
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button, a, [role="button"], select') as HTMLElement | null;
      if (interactive) {
        soundEngine.playForElement(interactive);
      }
    };
    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, []);

  const syncCurrentUser = useCallback((user: User | null) => {
    setCurrentUser(user);
    if (user) {
      persistCachedSessionUser(user);
    }
  }, []);

  // Hydrate browser preferences, instant cached user snapshot, and verify server HttpOnly session on mount
  useEffect(() => {
    let active = true;
    captureAffiliateRefFromUrl();
    let cachedUser: User | null = null;
    try {
      const savedTheme = localStorage.getItem('yuyu_theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme);
      }
      cachedUser = readCachedSessionUser<User>();
      if (cachedUser) {
        setCurrentUser(cachedUser);
        setIsInitialLoaded(true);
      }
    } catch {}
    setThemeHydrated(true);
    setSoundEnabled(soundEngine.isEnabled());
    const deepId = extractDeepLinkProductId(window.location.pathname);
    if (deepId) {
      setPendingDeepLinkProductId(deepId);
    }

    (async () => {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        });
        if (!active) return;

        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (!active) return;
          if (data?.authenticated && data?.user) {
            syncCurrentUser(data.user);
            setIsInitialLoaded(true);
            return;
          }
          // No session cookie present: keep guest logged out.
          // If a cached local profile exists (e.g. pre-cookie migration or strict iframe cookie policy),
          // keep non-admin UI or device-token-backed admin UI intact instead of forcing a login loop on Ctrl+F5.
          if (data && data.authenticated === false) {
            if (!cachedUser) {
              clearCachedSessionUser();
              setCurrentUser(null);
            } else if (cachedUser.isAdmin && !readStoredAdminDeviceToken()) {
              clearCachedSessionUser();
              setCurrentUser(null);
            }
            return;
          }
          return;
        }

        if (res.status === 401) {
          clearCachedSessionUser();
          setCurrentUser(null);
          return;
        }
        // Transient server errors (5xx) keep cachedUser alive so Ctrl+F5 never forces logout
      } catch {
        // Offline / transient network failure keeps cachedUser alive
      } finally {
        if (active) {
          setSessionResolved(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [syncCurrentUser]);

  // Silent, non-blocking site visit audit logging (zero impact on storefront UX)
  useEffect(() => {
    try {
      const payload = {
        path: window.location.pathname || '/',
        username: currentUser?.username || undefined,
        phoneNumber: currentUser?.phoneNumber || undefined,
        referrer: document.referrer || undefined
      };
      void fetch('/api/security/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(() => {});
    } catch {}
  }, [currentUser?.telegramId]);

  // Silently fetch 24h security alert badge count for authorized admin devices
  useEffect(() => {
    if (!currentUser?.isAdmin) {
      setSecurityAttacks24h(0);
      return;
    }
    const token = readStoredAdminDeviceToken();
    if (!token) return;
    let active = true;
    void fetch('/api/security/overview', {
      headers: { 'X-Admin-Device-Token': token }
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.summary && typeof data.summary.attacks24h === 'number') {
          setSecurityAttacks24h(data.summary.attacks24h);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.isAdmin, currentUser?.telegramId]);

  useEffect(() => {
    if (!themeHydrated) return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('yuyu_theme', theme);
    } catch {}
  }, [theme, themeHydrated]);

  const sendTelegramNotification = async (message: string) => {
    try {
      await safeFetchJSON('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });
    } catch {}
  };

  const fetchData = async (activeUserId?: string) => {
    try {
      const [productsResult, dataResult] = await Promise.all([
        safeFetchJSON('/api/products', { cache: 'no-store' }, 2).catch(() => null),
        safeFetchJSON('/api/data', { cache: 'no-store' })
      ]);

      if (productsResult && Array.isArray(productsResult.products) && productsResult.products.length > 0) {
        setAllProducts(productsResult.products);
      }

      const data = dataResult;
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        setAllProducts(data.products);
      }

      const sessionId =
        activeUserId || getCanonicalUserId(currentUser) || readStoredSessionId();

      if (data && Array.isArray(data.users)) {
        setAllUsers(data.users);
        if (sessionId) {
          const foundUser = data.users.find((u: any) => matchesUserIdentity(u, sessionId));
          if (foundUser) {
            syncCurrentUser(foundUser);
          }
        }
      }
      if (data && Array.isArray(data.orders)) setOrders(data.orders);
      if (data && Array.isArray(data.banners)) setBanners(data.banners);
      if (data && Array.isArray(data.categories)) setDbCategories(data.categories);
      if (data && data.storeConfig && typeof data.storeConfig === 'object') {
        setStoreConfig(data.storeConfig);
      }
      if (data && Array.isArray(data.productVideos)) setProductVideos(data.productVideos);
      if (data && Array.isArray(data.customRequests)) setCustomRequests(data.customRequests);
      if (data && Array.isArray(data.promoCodes)) setPromoCodes(data.promoCodes);
      if (data && Array.isArray(data.partnerships)) setPartnerships(data.partnerships);
      if (data && Array.isArray(data.supportMessages)) setSupportMessages(data.supportMessages);
      if (sessionId && data?.wishlists && Array.isArray(data.wishlists[sessionId])) {
        setWishlist(data.wishlists[sessionId]);
      }
      if (sessionId && data?.carts && Array.isArray(data.carts[sessionId])) {
        setCart(data.carts[sessionId]);
      }
      if (readStoredAdminDeviceToken()) {
        Promise.all([
          safeFetchJSON('/api/admin/seller-payouts', undefined, 0).catch(() => null),
          safeFetchJSON('/api/admin/resale', undefined, 0).catch(() => null),
          safeFetchJSON('/api/admin/affiliates', undefined, 0).catch(() => null)
        ]).then(([payoutRes, resaleRes, affRes]) => {
          if (typeof payoutRes?.summary?.actionNeededCount === 'number') {
            setPendingSellerPayoutActionsCount(payoutRes.summary.actionNeededCount);
          }
          if (Array.isArray(resaleRes?.listings)) {
            const count = resaleRes.listings.filter(
              (l: any) => l.status === 'pending_moderation' || l.status === 'reserved'
            ).length;
            setPendingResaleCount(count);
          }
          if (Array.isArray(affRes?.payouts)) {
            setPendingAffiliatePayoutsCount(
              affRes.payouts.filter((p: any) => p.status === 'pending').length
            );
          }
        });
      }
    } catch (e: any) {
      console.warn('MongoDB fetch retry exhausted:', e?.message);
    } finally {
      setIsInitialLoaded(true);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(), 30000);
    return () => clearInterval(interval);
  }, [currentUser?.telegramId]);

  useEffect(() => {
    if (currentView === 'loading' && sessionResolved) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin_invite')) {
        if (currentUser && !currentUser.isAdmin) {
          // Claim invite on this device and send to auth screen so they can sign in as Admin
          (async () => {
            try {
              const res = await safeFetchJSON('/api/admin-access/claim-invite', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  inviteCode: params.get('admin_invite'),
                  label: getSuggestedDeviceLabel()
                })
              });
              if (res?.deviceToken) {
                writeStoredAdminDeviceToken(res.deviceToken);
                notify("Qurilmangizga Admin Panel ruxsati berildi!", 'success');
              }
            } catch (err: any) {
              notify(err?.message || "Taklif havolasi yaroqsiz", 'error');
            } finally {
              void fetch('/api/auth/logout', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest' }
              }).catch(() => {});
              clearCachedSessionUser();
              window.history.replaceState({}, '', '/');
              setCurrentUser(null);
              setCurrentView('auth');
            }
          })();
          return;
        }
        if (!currentUser) {
          setCurrentView('auth');
          return;
        }
      }
      const queryView = (params.get('view') || '').trim().toLowerCase();
      if (window.location.pathname === '/auction' || queryView === 'live_auction' || queryView === 'auction') {
        setCurrentView('auction');
        return;
      }
      if (currentUser) {
        if (queryView === 'orders') {
          setCurrentView('orders');
          return;
        }
        if (pendingDeepLinkProductId) {
          const found = allProducts.find((p) => p.id === pendingDeepLinkProductId);
          if (found) {
            setSelectedProduct(found);
            setPendingDeepLinkProductId(null);
            setCurrentView('detail');
            return;
          }
        }
        if (window.location.pathname === '/find-product') {
          setCurrentView('find_product');
        } else if (window.location.pathname === '/tayyor-bozor') {
          setCurrentView('tayyor_bozor');
        } else {
          const savedView = readLastSafeView() as View | null;
          if (
            savedView &&
            (!savedView.startsWith('admin_') ||
              (currentUser.isAdmin && Boolean(readStoredAdminDeviceToken())))
          ) {
            setCurrentView(savedView);
          } else {
            setCurrentView('home');
          }
        }
      } else {
        if (queryView === 'orders') {
          setReturnAfterAuthView('orders');
        } else if (window.location.pathname === '/tayyor-bozor') {
          setReturnAfterAuthView('tayyor_bozor');
        }
        setCurrentView('auth');
      }
    }
  }, [currentView, sessionResolved, isInitialLoaded, currentUser, allProducts, pendingDeepLinkProductId]);

  const filteredProducts = allProducts.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    const price = p.pinduoduoPrice * MARKUP_RATE * CURRENCY_RATE;
    const matchesPrice = price >= filters.minPrice && price <= filters.maxPrice;
    const matchesRating = p.rating >= filters.rating;
    return matchesSearch && matchesPrice && matchesRating;
  });

  const toggleWishlist = async (productId: string) => {
    if (!currentUser) return;
    playClickSound();
    try {
      const data = await safeFetchJSON('/api/wishlist/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.telegramId, productId })
      });
      if (data.success) {
        setWishlist(data.wishlist);
        const added = data.wishlist.includes(productId);
        notify(added ? "Saralanganlarga qo'shildi" : "Saralanganlardan olib tashlandi", 'info');
      }
    } catch {}
  };

  const getVipStatus = (user: User) => {
    const info = getEffectiveVipStatus(user);
    if (info.tier === 'DIAMOND') return { label: 'DIAMOND VIP', color: 'text-cyan-400', icon: <Sparkles size={14} /> };
    if (info.tier === 'GOLD') return { label: 'GOLD VIP', color: 'text-amber-400', icon: <Star size={14} /> };
    if (info.tier === 'SILVER') return { label: 'SILVER VIP', color: 'text-slate-400', icon: <ShieldCheck size={14} /> };
    return null;
  };

  const handleAuthSuccess = async (savedUser: User) => {
    syncCurrentUser(savedUser);
    setSessionResolved(true);
    setIsInitialLoaded(true);

    await fetchData(getCanonicalUserId(savedUser));
    soundEngine.playWelcome();
    notify(`Xush kelibsiz, ${savedUser.username}!`, 'success');
    if (pendingDeepLinkProductId) {
      const found = allProducts.find((p) => p.id === pendingDeepLinkProductId);
      if (found) {
        setSelectedProduct(found);
        setPendingDeepLinkProductId(null);
        setReturnAfterAuthView(null);
        setCurrentView('detail');
      } else {
        const nextView = returnAfterAuthView || 'home';
        setReturnAfterAuthView(null);
        setCurrentView(nextView);
      }
    } else {
      const nextView = returnAfterAuthView || 'home';
      setReturnAfterAuthView(null);
      setCurrentView(nextView);
    }

    sendTelegramNotification(
      `🆕 YUYU Shop foydalanuvchi kirdi:\n👤 Ism: ${savedUser.username}\n📱 Tel: ${savedUser.phoneNumber || savedUser.email || savedUser.telegramId}\n👑 Admin: ${savedUser.isAdmin ? 'Ha' : "Yo'q"}`
    );

    window.setTimeout(() => {
      triggerPushPermissionPrompt('login');
    }, 1800);
  };

  const processPayment = async (
    receiptImage: string,
    address: string,
    finalPrice?: number,
    usedPromo?: string,
    cashbackUsed?: number,
    discountPointsUsed?: number,
    deliveryAddressSnapshot?: SavedAddress | null
  ) => {
    if (!currentUser || !pendingOrderData) return;
    const {
      product,
      size,
      selectedSize,
      selectedImage,
      selectedColorImage,
      quantity = 1,
      cartItemId,
      cartItemIds,
      items: multiItems,
      bundleDiscount = 0,
      bundleIds = []
    } = pendingOrderData;
    const isMultiOrder = Array.isArray(multiItems) && multiItems.length > 1;
    const safeQty = Math.max(1, Math.round(quantity || 1));
    const resolvedSize = selectedSize || size || 'Standard';
    const resolvedImage =
      (selectedImage && selectedImage.trim()) ||
      (selectedColorImage && selectedColorImage.trim()) ||
      product.images?.[0] ||
      '';
    const actualPrice =
      typeof finalPrice === 'number'
        ? finalPrice
        : Math.round(product.pinduoduoPrice * MARKUP_RATE * CURRENCY_RATE * safeQty);

    const orderItems = isMultiOrder
      ? multiItems.map((it: any) => {
          const itQty = Math.max(1, Math.round(it.quantity || 1));
          const itImg =
            it.selectedImage || it.selectedColorImage || it.product?.images?.[0] || '';
          const itSize = it.selectedSize || it.size || 'Standard';
          const itPrice = Math.round(
            (it.product?.pinduoduoPrice || 0) * MARKUP_RATE * CURRENCY_RATE * itQty
          );
          return {
            productId: it.product?.id || '',
            productName: it.product?.name || 'Mahsulot',
            quantity: itQty,
            price: itPrice,
            selectedImage: itImg || undefined,
            selectedColorImage: itImg || undefined,
            selectedSize: itSize
          };
        })
      : [
          {
            productId: product.id,
            productName: product.name,
            quantity: safeQty,
            price: actualPrice,
            selectedImage: resolvedImage || undefined,
            selectedColorImage: resolvedImage || undefined,
            selectedSize: resolvedSize
          }
        ];

    const newOrder: Order = {
      id: 'YUYU-' + Date.now().toString().slice(-6),
      userId: currentUser.telegramId,
      username: currentUser.username,
      productId: product.id,
      productName: isMultiOrder
        ? `${product.name} va yana ${multiItems.length - 1} ta`
        : safeQty > 1
        ? `${product.name} (${safeQty} dona)`
        : product.name,
      size: resolvedSize,
      selectedSize: resolvedSize,
      selectedImage: resolvedImage || undefined,
      selectedColorImage: resolvedImage || undefined,
      items: orderItems,
      price: actualPrice,
      status: 'verifying',
      date: new Date().toLocaleDateString(),
      timestamp: Date.now(),
      receiptImage,
      address,
      cashbackUsed: Math.max(0, Math.round(cashbackUsed || 0)),
      discountPointsUsed: Math.max(0, Math.round(discountPointsUsed || 0)),
      discountPointsValueUzs: Math.max(0, Math.round(discountPointsUsed || 0)) * 100,
      bundleDiscount: Math.max(0, Math.round(bundleDiscount || 0)),
      bundleIds: Array.isArray(bundleIds) ? bundleIds : [],
      deliveryAddressSnapshot: deliveryAddressSnapshot || null,
      referredBy: getStoredAffiliateRef() || undefined
    };

    try {
      const res = await safeFetchJSON('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder)
      });
      const savedOrder = res?.order || newOrder;

      if (usedPromo) {
        await safeFetchJSON('/api/promo/use', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: usedPromo })
        });
      }

      if (Array.isArray(cartItemIds) && cartItemIds.length > 0) {
        const remainingCart = cart.filter((item) => !cartItemIds.includes(item.id));
        setCart(remainingCart);
        syncCartToMongo(remainingCart);
      } else if (cartItemId) {
        const remainingCart = cart.filter((item) => item.id !== cartItemId);
        setCart(remainingCart);
        syncCartToMongo(remainingCart);
      }

      if (pendingOrderData.auctionId) {
        try {
          await safeFetchJSON(`/api/auctions/${pendingOrderData.auctionId}/claim`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-user-id': currentUser.telegramId
            },
            body: JSON.stringify({
              userId: currentUser.telegramId,
              orderId: savedOrder.id
            })
          });
        } catch {}
      }

      setOrders((prev) => [savedOrder, ...prev]);
      setPendingOrderData(null);
      setReceiptOrder(savedOrder);
      notify("To'lov yuborildi, tekshirilmoqda", 'success');
      setCurrentView('receipt');
      fetchData();
      triggerPushPermissionPrompt('order');

      const resolvedOrderSize = savedOrder.selectedSize || savedOrder.size || 'Standard';
      const orderImageUrl = savedOrder.selectedImage || savedOrder.selectedColorImage || '';
      const imageLine =
        orderImageUrl.startsWith('https://') || orderImageUrl.startsWith('http://')
          ? `\nTanlangan rasm: ${orderImageUrl}`
          : '';

      sendTelegramNotification(
        `YUYU Shop Yangi Buyurtma To'lovi\nTovar: ${savedOrder.productName}\nRazmer: ${resolvedOrderSize}${imageLine}\nNarx: ${savedOrder.price.toLocaleString()} so'm\nMijoz: ${currentUser.username}\nManzil: ${address}\nBuyurtma ID: ${savedOrder.id}`
      );
    } catch {
      notify("Buyurtmani saqlashda xatolik yuz berdi", 'error');
    }
  };

  const updateOrderStatus = async (
    orderId: string,
    status: Order['status'],
    trackNumber?: string
  ) => {
    try {
      const res = await safeFetchJSON('/api/orders/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status, trackNumber })
      });
      const updatedOrder = res?.order;
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                ...(updatedOrder || {}),
                status,
                trackNumber: trackNumber || o.trackNumber
              }
            : o
        )
      );
      if (res?.updatedUser) {
        const u: User = res.updatedUser;
        setAllUsers((prev) =>
          prev.map((item) =>
            item.telegramId === u.telegramId || item.phoneNumber === u.phoneNumber ? u : item
          )
        );
        if (
          currentUser &&
          matchesUserIdentity(currentUser, getCanonicalUserId(u))
        ) {
          syncCurrentUser(u);
        }
      }
      if (status === 'delivered' && updatedOrder?.cashbackEarned > 0) {
        notify(
          `Buyurtma yetkazildi! Mijozga +${updatedOrder.cashbackEarned.toLocaleString()} so'm VIP keshbek berildi`,
          'success'
        );
      } else {
        notify("Buyurtma holati yangilandi", 'success');
      }
    } catch {
      notify("Buyurtmani yangilashda xatolik", 'error');
    }
  };

  const updateOrderCargoStatus = async (
    orderId: string,
    cargoStatus: CargoStage,
    trackingCode?: string
  ) => {
    try {
      const res = await safeFetchJSON(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cargoStatus,
          ...(trackingCode !== undefined ? { trackingCode } : {})
        })
      });
      const updatedOrder = res?.order;
      if (updatedOrder) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, ...updatedOrder } : o))
        );
      }
      const stageMeta = getCargoStageMeta(cargoStatus);
      const channels: string[] = [];
      if (res?.telegramNotified) channels.push('Telegram');
      if (Number(res?.pushNotifiedCount) > 0) channels.push(`Web Push (${res.pushNotifiedCount})`);
      if (channels.length > 0) {
        notify(
          `Kargo bosqichi yangilandi: ${stageMeta.label} · ${channels.join(' + ')} yuborildi`,
          'success'
        );
      } else {
        notify(`Kargo bosqichi yangilandi: ${stageMeta.label}`, 'success');
      }
    } catch {
      notify("Kargo holatini yangilashda xatolik yuz berdi", 'error');
    }
  };

  const handleSaveCargoWeighing = async (
    orderId: string,
    data: {
      trackingCode: string;
      cargoWeightKg: number;
      cargoRatePerKg: number;
      cargoMethod: 'avto' | 'avia';
      deliveryAddressSnapshot?: SavedAddress | null;
      distanceFromNavoiyKm?: number;
    }
  ) => {
    try {
      const res = await safeFetchJSON(`/api/orders/${encodeURIComponent(orderId)}/cargo-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'weigh',
          ...data
        })
      });
      const updated = res?.order;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      }
      notify("Kargo va yetkazish hisobi saqlandi va mijozga xabar yuborildi", 'success');
    } catch (err: any) {
      notify(err?.message || "Kargo o'lchovini saqlashda xatolik", 'error');
    }
  };

  const handleApproveCargoPayment = async (orderId: string) => {
    try {
      const res = await safeFetchJSON(`/api/orders/${encodeURIComponent(orderId)}/cargo-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' })
      });
      const updated = res?.order;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      }
      notify("To'lov tasdiqlandi — buyurtma Navoiydan chiqarishga tayyor", 'success');
    } catch (err: any) {
      notify(err?.message || "To'lovni tasdiqlashda xatolik", 'error');
    }
  };

  const handleDispatchFromNavoiy = async (orderId: string) => {
    try {
      const res = await safeFetchJSON(`/api/orders/${encodeURIComponent(orderId)}/cargo-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dispatch_navoiy' })
      });
      const updated = res?.order;
      if (updated) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updated } : o)));
      }
      notify("Buyurtma Navoiydan chiqarilib yuborildi!", 'success');
    } catch (err: any) {
      notify(err?.message || "Navoiydan chiqarishda xatolik", 'error');
    }
  };

  const handlePayCargo = async (orderId: string, receiptUrl: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, cargoPaymentStatus: 'verifying', cargoReceiptUrl: receiptUrl } : o
      )
    );
  };

  const deleteOrder = async (orderId: string) => {
    try {
      await safeFetchJSON(`/api/orders/${orderId}`, { method: 'DELETE' });
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      notify("Buyurtma o'chirildi", 'info');
    } catch {
      notify("Buyurtmani o'chirishda xatolik", 'error');
    }
  };

  const syncCartToMongo = async (updatedCart: any[]) => {
    if (!currentUser) return;
    try {
      await safeFetchJSON('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.telegramId, items: updatedCart })
      });
    } catch {}
  };

  const addToCart = (
    product: Product,
    size: string,
    quantity = 1,
    selectedImage?: string
  ) => {
    playClickSound();
    const safeQty = Math.max(1, Math.min(20, Math.round(quantity || 1)));
    const resolvedSize = size || 'Standard';
    const resolvedImage =
      (selectedImage && selectedImage.trim()) ||
      product.images?.[0] ||
      '';
    const existingIdx = cart.findIndex((item) => {
      const itemSize = item.selectedSize || item.size || 'Standard';
      const itemImage =
        (item.selectedImage && item.selectedImage.trim()) ||
        (item.selectedColorImage && item.selectedColorImage.trim()) ||
        item.product?.images?.[0] ||
        '';
      return (
        item.product?.id === product.id &&
        itemSize === resolvedSize &&
        itemImage === resolvedImage
      );
    });
    let updated: any[];
    if (existingIdx > -1) {
      updated = cart.map((item, idx) =>
        idx === existingIdx
          ? {
              ...item,
              quantity: (item.quantity || 1) + safeQty,
              selectedImage: resolvedImage || item.selectedImage,
              selectedColorImage: resolvedImage || item.selectedColorImage
            }
          : item
      );
    } else {
      const newItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        product,
        size: resolvedSize,
        selectedSize: resolvedSize,
        selectedImage: resolvedImage || undefined,
        selectedColorImage: resolvedImage || undefined,
        quantity: safeQty
      };
      updated = [...cart, newItem];
    }
    setCart(updated);
    syncCartToMongo(updated);
    notify(
      safeQty > 1
        ? `Savatga qo'shildi (${safeQty} dona · Razmer: ${resolvedSize})`
        : `Savatga qo'shildi (Razmer: ${resolvedSize})`,
      'success'
    );
  };

  const removeFromCart = (id: string) => {
    playClickSound();
    const updated = cart.filter((item) => item.id !== id);
    setCart(updated);
    syncCartToMongo(updated);
    notify("Savatdan olib tashlandi", 'info');
  };

  const updateCartItemQuantity = (id: string, delta: number) => {
    const updated = cart.map((item) => {
      if (item.id !== id) return item;
      const nextQty = Math.min(20, Math.max(1, (item.quantity || 1) + delta));
      return { ...item, quantity: nextQty };
    });
    setCart(updated);
    syncCartToMongo(updated);
  };

  const addBundleToCart = (
    bundleItems: Array<{ product: Product; size: string; selectedImage: string }>
  ) => {
    bundleItems.forEach((bi) => {
      addToCart(bi.product, bi.size, 1, bi.selectedImage);
    });
    notify(`To'plam (${bundleItems.length} ta mahsulot) savatga qo'shildi`, 'success');
  };

  const navigate = (view: View) => {
    playClickSound();
    setCurrentView(view);
    writeLastSafeView(view);
    try {
      const targetPath =
        view === 'find_product'
          ? '/find-product'
          : view === 'auction'
          ? '/auction'
          : view === 'tayyor_bozor'
          ? '/tayyor-bozor'
          : '/';
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({}, '', targetPath);
      }
    } catch {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pendingCustomRequestsCount = customRequests.filter((r) => r.status === 'PENDING').length;
  const myPricedCustomRequestsCount = currentUser
    ? customRequests.filter(
        (r) =>
          r.status === 'PRICED' &&
          (r.userId === currentUser.telegramId ||
            (currentUser.phoneNumber && r.phoneNumber === currentUser.phoneNumber))
      ).length
    : 0;

  const toggleTheme = () => {
    playClickSound();
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleLogout = () => {
    playClickSound();
    void fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    }).catch(() => {});
    clearCachedSessionUser();
    setCurrentUser(null);
    setCart([]);
    setWishlist([]);
    navigate('auth');
  };

  if (currentView === 'loading') {
    return (
      <>
        <GlobalAmbientCanvas />
        <LoadingView onRetry={() => fetchData()} />
      </>
    );
  }

  if (currentView === 'auction' && !currentUser) {
    return (
      <MotionConfig reducedMotion="user">
        <GlobalAmbientCanvas />
        <div className="min-h-screen text-slate-900 dark:text-slate-100">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-6 lg:px-10 py-6 lg:py-10">
            <LiveAuctionView
              currentUser={null}
              onNavigate={(view) => {
                if (view === 'auction') return;
                setReturnAfterAuthView(view);
                setCurrentView('auth');
              }}
              onRequireLogin={() => {
                setReturnAfterAuthView('auction');
                setCurrentView('auth');
              }}
              notify={notify}
              safeFetchJSON={safeFetchJSON}
            />
          </div>
          <SmartPwaManager currentUser={null} notify={notify} />
          <ToastStack notifications={notifications} />
        </div>
      </MotionConfig>
    );
  }

  if (currentView === 'auth' || !currentUser) {
    return (
      <MotionConfig reducedMotion="user">
        <GlobalAmbientCanvas />
        <AuthView
          t={t}
          onAuthSuccess={handleAuthSuccess}
          playSound={playClickSound}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          theme={theme}
          onToggleTheme={toggleTheme}
          notify={notify}
          safeFetchJSON={safeFetchJSON}
        />
        <SmartPwaManager currentUser={null} notify={notify} />
        <ToastStack notifications={notifications} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <GlobalAmbientCanvas />
    <AdminAccessProvider
      currentUser={currentUser}
      safeFetchJSON={safeFetchJSON}
      notify={notify}
    >
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-transparent text-slate-900 dark:text-slate-100 pb-24 md:pb-8">
      <DesktopHeader
        currentView={currentView}
        currentUser={currentUser}
        cartCount={cart.length}
        onNavigate={navigate}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenCartDrawer={() => {
          playClickSound();
          setIsCartDrawerOpen(true);
        }}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 py-4 sm:py-6 lg:py-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            variants={pageTransitionVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
        {currentView === 'home' && (
          <HomeView
            t={t}
            products={allProducts}
            cart={cart}
            banners={banners}
            dbCategories={dbCategories}
            heroImageUrl={storeConfig?.heroImageUrl}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onAddToCart={addToCart}
            onNavigate={navigate}
            onSelectCategory={(cat) => setSelectedCatalogCategory(cat)}
            isAdmin={currentUser.isAdmin}
            currentUser={currentUser}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            isLoadingProducts={!isInitialLoaded && allProducts.length === 0}
          />
        )}

        {currentView === 'catalog' && (
          <CatalogView
            t={t}
            products={allProducts}
            initialCategory={selectedCatalogCategory}
            currentUser={currentUser}
            onNavigate={navigate}
            videoCount={productVideos.length}
            pricedCustomRequestsCount={myPricedCustomRequestsCount}
            isLoadingProducts={!isInitialLoaded && allProducts.length === 0}
            dbCategories={dbCategories}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
          />
        )}

        {currentView === 'find_product' && (
          <FindProductView
            currentUser={currentUser}
            onBack={() => navigate('catalog')}
            onCreated={(req) => setCustomRequests((prev) => [req, ...prev])}
            onOpenMyRequests={() => navigate('my_requests')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            sendTelegramNotification={sendTelegramNotification}
          />
        )}

        {currentView === 'my_requests' && (
          <MyCustomRequestsView
            currentUser={currentUser}
            requests={customRequests}
            onRequestsChange={setCustomRequests}
            onOrderQuote={(req) => {
              const quoteProduct = customRequestToProduct(req);
              setPendingOrderData({ product: quoteProduct, size: 'Standart' });
              navigate('payment');
            }}
            onAddQuoteToCart={(req) => {
              const quoteProduct = customRequestToProduct(req);
              addToCart(quoteProduct, 'Standart', 1);
            }}
            onOpenFindProduct={() => navigate('find_product')}
            onBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'videos' && (
          <VideoReelsView
            videos={productVideos}
            products={allProducts}
            currentUser={currentUser}
            onAddToCart={addToCart}
            onOrder={(p, sz) => {
              playClickSound();
              setPendingOrderData({ product: p, size: sz });
              navigate('payment');
            }}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            onVideosChange={setProductVideos}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'ai_assistant' && (
          <AiAssistantView
            messages={aiMessages}
            onMessagesChange={setAiMessages}
            products={allProducts}
            currentUser={currentUser}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onAddToCart={addToCart}
            onNavigate={navigate}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'auction' && (
          <LiveAuctionView
            currentUser={currentUser}
            onNavigate={navigate}
            onRequireLogin={() => {
              setReturnAfterAuthView('auction');
              navigate('auth');
            }}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            isAdminAuthorized={currentUser.isAdmin}
          />
        )}

        {currentView === 'my_auctions' && (
          <MyAuctionsView
            currentUser={currentUser}
            onBack={() => navigate('profile')}
            onNavigate={navigate}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            onClaimWonAuction={(auc) => {
              playClickSound();
              const orderProduct = auctionToOrderProduct(auc);
              setPendingOrderData({
                product: orderProduct,
                size: "Auksion yutug'i",
                quantity: 1,
                auctionId: auc.id
              });
              navigate('payment');
            }}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'search' && (
          <SearchView
            t={t}
            query={searchQuery}
            setQuery={setSearchQuery}
            results={filteredProducts}
            currentUser={currentUser}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            filters={filters}
            setFilters={setFilters}
            playSound={playClickSound}
          />
        )}

        {currentView === 'detail' && selectedProduct && (
          <DetailView
            t={t}
            product={selectedProduct}
            onBack={() => navigate('catalog')}
            onOrder={(p, sz, qty = 1, selImg) => {
              playClickSound();
              const resolvedImg = selImg || p.images?.[0];
              setPendingOrderData({
                product: p,
                size: sz,
                selectedSize: sz,
                selectedImage: resolvedImg,
                selectedColorImage: resolvedImg,
                quantity: qty
              });
              navigate('payment');
            }}
            onAddToCart={addToCart}
            isWishlisted={wishlist.includes(selectedProduct.id)}
            onToggleWishlist={toggleWishlist}
            playSound={playClickSound}
            currentUser={currentUser}
            fetchData={fetchData}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            allProducts={allProducts}
            bundles={bundles}
            recentlyViewedIds={recentlyViewedIds}
            compareIds={compareIds}
            onToggleCompare={toggleCompare}
            onOpenSizeGuide={(cat) => setSizeGuideCategory(cat)}
            onAddBundleToCart={addBundleToCart}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onReviewAdded={(pid, review: Review, newRating) => {
              setAllProducts((prev) =>
                prev.map((p) =>
                  p.id === pid
                    ? {
                        ...p,
                        rating: newRating ?? p.rating,
                        reviews: [review, ...(Array.isArray(p.reviews) ? p.reviews : [])]
                      }
                    : p
                )
              );
              setSelectedProduct((prev) =>
                prev && prev.id === pid
                  ? {
                      ...prev,
                      rating: newRating ?? prev.rating,
                      reviews: [review, ...(Array.isArray(prev.reviews) ? prev.reviews : [])]
                    }
                  : prev
              );
            }}
            onRequireAuth={() => {
              setReturnAfterAuthView('detail');
              navigate('auth');
            }}
          />
        )}

        {currentView === 'cart' && (
          <CartView
            t={t}
            cart={cart}
            products={allProducts}
            bundles={bundles}
            onRemove={removeFromCart}
            onUpdateQuantity={updateCartItemQuantity}
            onCheckout={(item) => {
              playClickSound();
              const resolvedImg =
                item.selectedImage || item.selectedColorImage || item.product?.images?.[0];
              setPendingOrderData({
                product: item.product,
                size: item.selectedSize || item.size,
                selectedSize: item.selectedSize || item.size,
                selectedImage: resolvedImg,
                selectedColorImage: resolvedImg,
                quantity: item.quantity || 1,
                cartItemId: item.id
              });
              navigate('payment');
            }}
            onCheckoutMultiple={(selectedItems, bundleDiscount, bundleIds) => {
              if (!selectedItems.length) return;
              playClickSound();
              const first = selectedItems[0];
              const resolvedImg =
                first.selectedImage || first.selectedColorImage || first.product?.images?.[0];
              setPendingOrderData({
                product: first.product,
                size: first.selectedSize || first.size,
                selectedSize: first.selectedSize || first.size,
                selectedImage: resolvedImg,
                selectedColorImage: resolvedImg,
                quantity: first.quantity || 1,
                cartItemIds: selectedItems.map((it) => it.id),
                items: selectedItems,
                bundleDiscount,
                bundleIds
              });
              navigate('payment');
            }}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onAddToCart={addToCart}
            onBack={() => navigate('catalog')}
            playSound={playClickSound}
            currentUser={currentUser}
            onOpenVipModal={() => setIsVipModalOpen(true)}
          />
        )}

        {currentView === 'payment' && pendingOrderData && (
          <PaymentView
            t={t}
            product={pendingOrderData.product}
            quantity={pendingOrderData.quantity || 1}
            selectedSize={pendingOrderData.selectedSize || pendingOrderData.size}
            selectedImage={pendingOrderData.selectedImage}
            selectedColorImage={pendingOrderData.selectedColorImage}
            items={pendingOrderData.items}
            bundleDiscount={pendingOrderData.bundleDiscount}
            promoCodes={promoCodes}
            currentUser={currentUser}
            storeConfig={storeConfig}
            onGoToAddresses={() => navigate('profile')}
            onConfirm={(r, addr, finalPrice, usedPromo, cashbackUsed, discountPointsUsed, deliveryAddressSnapshot) => {
              playClickSound();
              processPayment(r, addr, finalPrice, usedPromo, cashbackUsed, discountPointsUsed, deliveryAddressSnapshot);
            }}
            onBack={() =>
              navigate(
                pendingOrderData.cartItemId || (pendingOrderData.cartItemIds?.length || 0) > 0
                  ? 'cart'
                  : 'detail'
              )
            }
            playSound={playClickSound}
            notify={notify}
          />
        )}

        {currentView === 'receipt' && (
          <ReceiptView
            t={t}
            order={receiptOrder}
            onBack={() => navigate('orders')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'orders' && currentUser && (
          <OrdersView
            t={t}
            orders={orders.filter((o) => o.userId === currentUser.telegramId)}
            products={allProducts}
            currentUser={currentUser}
            onNavigate={navigate}
            setReceiptOrder={setReceiptOrder}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onRefreshOrders={() => fetchData(currentUser.telegramId)}
            onPayCargo={handlePayCargo}
            onOpenOrderChat={(o) => setActiveChatOrder(o)}
            unreadChatCounts={unreadChatCounts}
            playSound={playClickSound}
          />
        )}

        {currentView === 'tayyor_bozor' && (
          <TayyorBozorStorefront
            currentUser={currentUser}
            onNavigate={navigate}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onRefreshData={() => fetchData(currentUser.telegramId)}
          />
        )}

        {currentView === 'affiliate_cabinet' && (
          <AffiliateCabinetView
            user={currentUser}
            products={allProducts}
            onBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'profile' && (
          <ProfileView
            t={t}
            user={currentUser}
            setUser={setCurrentUser}
            onLogout={handleLogout}
            onNavigate={navigate}
            playSound={playClickSound}
            vipStatus={getVipStatus(currentUser)}
            notify={notify}
            theme={theme}
            onToggleTheme={toggleTheme}
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            safeFetchJSON={safeFetchJSON}
            onOpenVipModal={() => setIsVipModalOpen(true)}
            pendingCustomRequestsCount={pendingCustomRequestsCount}
            pricedCustomRequestsCount={myPricedCustomRequestsCount}
            pendingSellerPayoutActionsCount={pendingSellerPayoutActionsCount}
            pendingResaleCount={pendingResaleCount}
            pendingAffiliatePayoutsCount={pendingAffiliatePayoutsCount}
            securityAttacks24h={securityAttacks24h}
            unreadAdminChatsCount={unreadAdminChatsCount}
          />
        )}

        {currentView === 'wishlist' && (
          <WishlistView
            t={t}
            products={allProducts}
            wishlist={wishlist}
            onProductClick={(p) => {
              playClickSound();
              setSelectedProduct(p);
              navigate('detail');
            }}
            onBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'support' && (
          <SupportView
            t={t}
            user={currentUser}
            onBack={() => navigate('profile')}
            playSound={playClickSound}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'partnership' && (
          <PartnershipView
            t={t}
            user={currentUser}
            onBack={() => navigate('profile')}
            playSound={playClickSound}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'promo' && (
          <PromoCodesView
            t={t}
            user={currentUser}
            promoCodes={promoCodes}
            onBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'referral' && (
          <ReferralView
            t={t}
            user={currentUser}
            playSound={playClickSound}
            notify={notify}
            onBack={() => navigate('profile')}
          />
        )}

        {currentView === 'stats' && (
          <ProtectedStatsView
            t={t}
            orders={orders}
            products={allProducts}
            users={allUsers}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'admin_bundles' && (
          <ProtectedAdminBundlesView
            products={allProducts}
            bundles={bundles}
            onRefresh={fetchBundles}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
          />
        )}

        {currentView === 'admin_size_guides' && (
          <ProtectedAdminSizeGuidesView
            categories={Array.from(new Set(allProducts.map((p) => p.category).filter(Boolean)))}
            sizeGuides={sizeGuides}
            onRefresh={fetchSizeGuides}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
          />
        )}

        {currentView === 'admin_chats' && (
          <ProtectedAdminChatsView
            currentUser={currentUser}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
          />
        )}

        {currentView === 'admin_analytics' && (
          <ProtectedAdminAnalyticsView
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
          />
        )}

        {currentView === 'manage_orders' && (
          <ProtectedAdminOrdersView
            t={t}
            orders={orders}
            storeConfig={storeConfig}
            safeFetchJSON={safeFetchJSON}
            notify={notify}
            onStoreConfigUpdated={(nextTariff) =>
              setStoreConfig((prev: any) => ({ ...(prev || {}), ...nextTariff }))
            }
            onUpdateStatus={updateOrderStatus}
            onUpdateCargoStatus={updateOrderCargoStatus}
            onSaveCargoWeighing={handleSaveCargoWeighing}
            onApproveCargoPayment={handleApproveCargoPayment}
            onDispatchFromNavoiy={handleDispatchFromNavoiy}
            onDelete={deleteOrder}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'manage_banners' && (
          <ProtectedManageBannersView
            banners={banners}
            onUpdate={setBanners}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'manage_products' && (
          <ProtectedManageProductsView
            products={allProducts}
            onEdit={(p) => {
              setProductToDuplicate(null);
              setProductToEdit(p);
              navigate('admin_add_product');
            }}
            onDuplicate={(p) => {
              setProductToEdit(null);
              setProductToDuplicate(p);
              navigate('admin_add_product');
            }}
            onDelete={async (id) => {
              try {
                await safeFetchJSON(`/api/products/${id}`, { method: 'DELETE' });
                setAllProducts(allProducts.filter((p) => p.id !== id));
                notify("Mahsulot o'chirildi", 'info');
              } catch {
                notify("O'chirishda xatolik", 'error');
              }
            }}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {(currentView === 'user_search' || currentView === 'admin-users') && (
          <ProtectedUserSearchView
            users={allUsers}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
          />
        )}

        {currentView === 'admin_add_product' && (
          <ProtectedAdminAddProductView
            key={productToEdit?.id || (productToDuplicate ? `dup-${productToDuplicate.id}` : 'new-product')}
            productToEdit={productToEdit}
            duplicateProduct={productToDuplicate}
            onAdd={(p) => {
              setAllProducts((prev) => {
                const idx = prev.findIndex((x) => x.id === p.id);
                if (idx > -1) {
                  const n = [...prev];
                  n[idx] = p;
                  return n;
                }
                return [p, ...prev];
              });
              notify(productToEdit ? 'Mahsulot yangilandi' : "Mahsulot qo'shildi", 'success');
              setProductToEdit(null);
              setProductToDuplicate(null);
              fetchData();
              navigate('manage_products');
            }}
            onSavedAndNext={(p) => {
              setAllProducts((prev) => [p, ...prev.filter((x) => x.id !== p.id)]);
              notify("Saqlandi! Keyingi mahsulotni kiriting", 'success');
              setProductToDuplicate(null);
              fetchData();
            }}
            onBatchSaved={(items) => {
              setAllProducts((prev) => {
                const existingIds = new Set(items.map((x) => x.id));
                return [...items, ...prev.filter((x) => !existingIds.has(x.id))];
              });
              fetchData();
            }}
            onBack={() => {
              setProductToEdit(null);
              setProductToDuplicate(null);
              navigate('profile');
            }}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}

        {currentView === 'admin-partnerships' && (
          <ProtectedAdminPartnershipsView
            partnerships={partnerships}
            onUpdate={async (id, status) => {
              try {
                await safeFetchJSON('/api/partnerships/update', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id, status })
                });
                fetchData();
                notify('Holat yangilandi', 'success');
              } catch {
                notify('Xatolik yuz berdi', 'error');
              }
            }}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'admin-support' && (
          <ProtectedAdminSupportView
            messages={supportMessages}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            playSound={playClickSound}
          />
        )}

        {currentView === 'admin_vip' && (
          <ProtectedAdminVipManagementView
            adminUser={currentUser}
            users={allUsers}
            onUsersUpdated={(updatedUser) => {
              setAllUsers((prev) =>
                prev.map((item) =>
                  item.telegramId === updatedUser.telegramId ||
                  item.phoneNumber === updatedUser.phoneNumber
                    ? updatedUser
                    : item
                )
              );
              if (matchesUserIdentity(currentUser, getCanonicalUserId(updatedUser))) {
                syncCurrentUser(updatedUser);
              }
            }}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}
        {currentView === 'admin_custom_requests' && (
          <ProtectedAdminCustomRequestsView
            adminUser={currentUser}
            requests={customRequests}
            onRequestsChange={setCustomRequests}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}
        {currentView === 'admin_access' && (
          <ProtectedAdminAccessView
            adminUser={currentUser}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
          />
        )}
        {currentView === 'admin_security' && (
          <ProtectedAdminSecurityView
            adminUser={currentUser}
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onAlertsCountChange={setSecurityAttacks24h}
          />
        )}
        {currentView === 'admin_auctions' && (
          <ProtectedAdminAuctionsView
            onBack={() => navigate('profile')}
            onNavigate={navigate}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            sendTelegramNotification={sendTelegramNotification}
          />
        )}
        {currentView === 'admin_seller_payouts' && (
          <ProtectedAdminSellerPayoutsView
            onBack={() => navigate('profile')}
            onNavigate={navigate}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onActionCountChange={setPendingSellerPayoutActionsCount}
          />
        )}
        {currentView === 'admin_tayyor_bozor' && (
          <ProtectedAdminTayyorBozorView
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onPendingCountChange={setPendingResaleCount}
          />
        )}
        {currentView === 'admin_affiliates' && (
          <ProtectedAdminAffiliateView
            onBack={() => navigate('profile')}
            onUnauthorizedBack={() => navigate('profile')}
            notify={notify}
            safeFetchJSON={safeFetchJSON}
            onPendingPayoutsChange={setPendingAffiliatePayoutsCount}
          />
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {currentView === 'catalog' && (
        <FloatingPhotoRequestButton onClick={() => navigate('find_product')} />
      )}

      <FloatingAiDrawer
        currentView={currentView}
        messages={aiMessages}
        onMessagesChange={setAiMessages}
        products={allProducts}
        currentUser={currentUser}
        onProductClick={(p) => {
          playClickSound();
          setSelectedProduct(p);
          navigate('detail');
        }}
        onAddToCart={addToCart}
        onNavigate={navigate}
        notify={notify}
        safeFetchJSON={safeFetchJSON}
      />

      <DesktopFooter
        theme={theme}
        onToggleTheme={toggleTheme}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        onNavigate={navigate}
      />
      <MobileBottomNav
        currentView={currentView}
        cartCount={cart.length}
        onNavigate={navigate}
        currentUser={currentUser}
      />
      <VipSubscribeModal
        isOpen={isVipModalOpen}
        onClose={() => setIsVipModalOpen(false)}
        user={currentUser}
        onSubscribed={(updatedUser) => {
          syncCurrentUser(updatedUser);
          setAllUsers((prev) =>
            prev.map((item) =>
              matchesUserIdentity(item, getCanonicalUserId(updatedUser))
                ? updatedUser
                : item
            )
          );
          fetchData(getCanonicalUserId(updatedUser));
        }}
        notify={notify}
        safeFetchJSON={safeFetchJSON}
      />
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        cart={cart}
        currentUser={currentUser}
        onRemove={removeFromCart}
        onCheckout={(item) => {
          playClickSound();
          const resolvedImg =
            item.selectedImage || item.selectedColorImage || item.product?.images?.[0];
          setPendingOrderData({
            product: item.product,
            size: item.selectedSize || item.size,
            selectedSize: item.selectedSize || item.size,
            selectedImage: resolvedImg,
            selectedColorImage: resolvedImg,
            quantity: item.quantity || 1,
            cartItemId: item.id
          });
          navigate('payment');
        }}
        onOpenFullCart={() => navigate('cart')}
        onProductClick={(p) => {
          playClickSound();
          setSelectedProduct(p);
          navigate('detail');
        }}
        playSound={playClickSound}
      />
      <FloatingCompareBar
        compareIds={compareIds}
        products={allProducts}
        onOpenCompare={() => setIsCompareModalOpen(true)}
        onClear={() => {
          setCompareIds([]);
          try {
            localStorage.removeItem('yuyu_compare_ids');
          } catch {}
        }}
      />
      <CompareModal
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
        compareIds={compareIds}
        products={allProducts}
        currentUser={currentUser}
        onRemove={(pid) => toggleCompare(pid)}
        onProductClick={(p) => {
          playClickSound();
          setSelectedProduct(p);
          navigate('detail');
        }}
      />
      <SizeGuideModal
        isOpen={sizeGuideCategory !== null}
        onClose={() => setSizeGuideCategory(null)}
        category={sizeGuideCategory || ''}
        sizeGuides={sizeGuides}
      />
      <OrderChatModal
        order={activeChatOrder}
        currentUser={currentUser}
        onClose={() => setActiveChatOrder(null)}
        onMessagesRead={(oid) => {
          setUnreadChatCounts((prev) => ({ ...prev, [oid]: 0 }));
        }}
        notify={notify}
      />
      <SmartPwaManager currentUser={currentUser} notify={notify} />
      <ToastStack notifications={notifications} />
    </div>
    </AdminAccessProvider>
    </MotionConfig>
  );
};

const ToastStack: React.FC<{
  notifications: { id: string; message: string; type: string }[];
}> = ({ notifications }) => (
  <div className="fixed top-20 right-5 z-[200] space-y-2.5 pointer-events-none">
    <AnimatePresence initial={false}>
      {notifications.map((n) => (
        <motion.div
          key={n.id}
          layout
          initial={{ opacity: 0, x: 42, scale: 0.92 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 36, scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className={`px-4 py-3 rounded-2xl backdrop-blur-2xl border shadow-[0_14px_34px_rgba(15,23,42,0.16)] flex items-center gap-2.5 pointer-events-auto text-xs font-semibold ${
            n.type === 'success'
              ? 'bg-emerald-600/90 border-emerald-300/40 text-white'
              : n.type === 'error'
              ? 'bg-red-600/90 border-red-300/40 text-white'
              : 'bg-[#0F294A]/90 border-white/25 text-white'
          }`}
        >
          {n.type === 'success' && <Check size={15} />}
          {n.type === 'error' && <Ban size={15} />}
          {n.type === 'info' && <Bell size={15} />}
          <span>{n.message}</span>
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

export default App;
