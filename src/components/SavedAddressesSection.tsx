"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
} from "@vis.gl/react-google-maps";
import {
  MapPin,
  Home,
  Briefcase,
  Navigation,
  Search,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Loader2,
  X,
  Star,
  AlertCircle,
} from "lucide-react";
import type { SavedAddress, User } from "@/types";
import {
  calculateDistanceDeliveryFee,
  DEFAULT_DISTANCE_TARIFF,
  formatDistanceLabel,
  type DistanceTariffConfig,
} from "@/lib/distanceDelivery";
import { dispatchMapsQuotaExceeded } from "./MapsQuotaBanner";

interface GeocodeCandidate {
  formattedAddress: string;
  region: string;
  district: string;
  lat: number;
  lng: number;
}

const MapViewportController: React.FC<{
  targetLat: number;
  targetLng: number;
  zoom?: number;
  triggerKey: number;
}> = ({ targetLat, targetLng, zoom = 14, triggerKey }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || triggerKey === 0) return;
    map.panTo({ lat: targetLat, lng: targetLng });
    if (zoom) map.setZoom(zoom);
  }, [map, targetLat, targetLng, zoom, triggerKey]);
  return null;
};

const LABEL_OPTIONS = [
  { id: "Uy", label: "Uy", icon: Home },
  { id: "Ish", label: "Ish", icon: Briefcase },
  { id: "Boshqa", label: "Boshqa", icon: MapPin },
] as const;

export const SavedAddressesSection: React.FC<{
  user: User;
  setUser: (u: User) => void;
  safeFetchJSON: (url: string, options?: RequestInit) => Promise<any>;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
  playSound: () => void;
}> = ({ user, setUser, safeFetchJSON, notify, playSound }) => {
  const userId = user.telegramId || user.phoneNumber || "";
  const [addresses, setAddresses] = useState<SavedAddress[]>(
    Array.isArray(user.savedAddresses) ? user.savedAddresses : []
  );
  const [mapsApiKey, setMapsApiKey] = useState<string>("");
  const [tariff, setTariff] = useState<DistanceTariffConfig>(DEFAULT_DISTANCE_TARIFF);
  const [loadingConfig, setLoadingConfig] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [labelChoice, setLabelChoice] = useState<string>("Uy");
  const [customLabel, setCustomLabel] = useState<string>("");
  const [landmark, setLandmark] = useState<string>("");
  const [isDefault, setIsDefault] = useState<boolean>(false);

  const [pinLat, setPinLat] = useState<number>(DEFAULT_DISTANCE_TARIFF.navoiyHubLat);
  const [pinLng, setPinLng] = useState<number>(DEFAULT_DISTANCE_TARIFF.navoiyHubLng);
  const [panTrigger, setPanTrigger] = useState<number>(0);

  const [formattedAddress, setFormattedAddress] = useState<string>("");
  const [region, setRegion] = useState<string>("");
  const [district, setDistrict] = useState<string>("");

  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [durationText, setDurationText] = useState<string>("");
  const [routeError, setRouteError] = useState<string>("");
  const [computingRoute, setComputingRoute] = useState<boolean>(false);
  const [geocoding, setGeocoding] = useState<boolean>(false);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchResults, setSearchResults] = useState<GeocodeCandidate[]>([]);
  const [searching, setSearching] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const lastRouteKeyRef = useRef<string>("");

  useEffect(() => {
    setAddresses(Array.isArray(user.savedAddresses) ? user.savedAddresses : []);
  }, [user.savedAddresses]);

  useEffect(() => {
    let active = true;
    setLoadingConfig(true);
    safeFetchJSON("/api/maps/config")
      .then((res) => {
        if (!active || !res) return;
        if (typeof res.apiKey === "string") setMapsApiKey(res.apiKey);
        setTariff({
          navoiyHubLat: Number(res.navoiyHubLat) || DEFAULT_DISTANCE_TARIFF.navoiyHubLat,
          navoiyHubLng: Number(res.navoiyHubLng) || DEFAULT_DISTANCE_TARIFF.navoiyHubLng,
          navoiyHubLabel: res.navoiyHubLabel || DEFAULT_DISTANCE_TARIFF.navoiyHubLabel,
          freeDeliveryRadiusKm: Number.isFinite(Number(res.freeDeliveryRadiusKm))
            ? Number(res.freeDeliveryRadiusKm)
            : DEFAULT_DISTANCE_TARIFF.freeDeliveryRadiusKm,
          distanceRatePerKmUzs: Number.isFinite(Number(res.distanceRatePerKmUzs))
            ? Number(res.distanceRatePerKmUzs)
            : DEFAULT_DISTANCE_TARIFF.distanceRatePerKmUzs,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingConfig(false);
      });

    if (userId) {
      safeFetchJSON(`/api/user/addresses?userId=${encodeURIComponent(userId)}`)
        .then((res) => {
          if (!active || !res?.success || !Array.isArray(res.addresses)) return;
          setAddresses(res.addresses);
          setUser({ ...user, savedAddresses: res.addresses });
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [userId]);

  const computeDistanceAndAddress = async (lat: number, lng: number, skipReverseGeocode = false) => {
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    lastRouteKeyRef.current = key;

    setPinLat(lat);
    setPinLng(lng);
    setRouteError("");
    setComputingRoute(true);

    const routeReq = fetch("/api/maps/distance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lng }),
    })
      .then(async (r) => {
        const json = await r.json().catch(() => null);
        if (r.status === 429 || json?.quotaExceeded) {
          dispatchMapsQuotaExceeded();
          throw new Error(json?.error || "Google Maps kvotasi tugadi.");
        }
        if (!r.ok) {
          throw new Error(json?.error || "Masofani hisoblab bo'lmadi");
        }
        return json;
      });

    const geocodeReq = skipReverseGeocode
      ? Promise.resolve(null)
      : (() => {
          setGeocoding(true);
          return fetch(`/api/maps/geocode?lat=${lat}&lng=${lng}`).then(async (r) => {
            const json = await r.json().catch(() => null);
            if (r.status === 429 || json?.quotaExceeded) {
              dispatchMapsQuotaExceeded();
            }
            if (!r.ok) return null;
            return json;
          });
        })();

    try {
      const [routeData, geoData] = await Promise.allSettled([routeReq, geocodeReq]);
      if (lastRouteKeyRef.current !== key) return;

      if (routeData.status === "fulfilled" && routeData.value?.success) {
        setDistanceKm(Number(routeData.value.distanceKm) || 0);
        setDurationText(String(routeData.value.durationText || ""));
      } else {
        setDistanceKm(null);
        setDurationText("");
        setRouteError(
          routeData.status === "rejected"
            ? String(routeData.reason?.message || "Yo'l masofasi topilmadi")
            : "Yo'l masofasi topilmadi"
        );
      }

      if (
        !skipReverseGeocode &&
        geoData.status === "fulfilled" &&
        geoData.value?.results?.[0]
      ) {
        const first = geoData.value.results[0];
        setFormattedAddress(first.formattedAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        setRegion(first.region || "");
        setDistrict(first.district || "");
      }
    } finally {
      if (lastRouteKeyRef.current === key) {
        setComputingRoute(false);
        setGeocoding(false);
      }
    }
  };

  const openAddModal = () => {
    playSound();
    setEditingId(null);
    setLabelChoice("Uy");
    setCustomLabel("");
    setLandmark("");
    setIsDefault(addresses.length === 0);
    setSearchQuery("");
    setSearchResults([]);
    setFormattedAddress("");
    setRegion("");
    setDistrict("");
    setDistanceKm(null);
    setDurationText("");
    setRouteError("");
    setPinLat(tariff.navoiyHubLat);
    setPinLng(tariff.navoiyHubLng);
    setPanTrigger((n) => n + 1);
    setModalOpen(true);
  };

  const openEditModal = (addr: SavedAddress) => {
    playSound();
    setEditingId(addr.id);
    if (addr.label === "Uy" || addr.label === "Ish" || addr.label === "Boshqa") {
      setLabelChoice(addr.label);
      setCustomLabel("");
    } else {
      setLabelChoice("Boshqa");
      setCustomLabel(addr.label);
    }
    setLandmark(addr.landmark || "");
    setIsDefault(Boolean(addr.isDefault));
    setSearchQuery("");
    setSearchResults([]);
    setFormattedAddress(addr.formattedAddress);
    setRegion(addr.region || "");
    setDistrict(addr.district || "");
    setPinLat(addr.lat);
    setPinLng(addr.lng);
    setDistanceKm(typeof addr.distanceFromNavoiyKm === "number" ? addr.distanceFromNavoiyKm : null);
    setDurationText("");
    setRouteError("");
    setPanTrigger((n) => n + 1);
    setModalOpen(true);
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) return;
    playSound();
    setSearching(true);
    setSearchResults([]);
    try {
      const res = await fetch(`/api/maps/geocode?q=${encodeURIComponent(q)}`);
      const json = await res.json().catch(() => null);
      if (res.status === 429 || json?.quotaExceeded) {
        dispatchMapsQuotaExceeded();
        notify(json?.error || "Google Maps kvotasi tugadi.", "error");
        return;
      }
      if (!res.ok) {
        notify(json?.error || "Manzil topilmadi", "error");
        return;
      }
      const list = Array.isArray(json?.results) ? json.results : [];
      setSearchResults(list);
      if (list.length === 0) {
        notify("Bunday manzil topilmadi — xaritadan belgilang", "info");
      }
    } catch {
      notify("Qidiruvda xatolik yuz berdi", "error");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectCandidate = (candidate: GeocodeCandidate) => {
    playSound();
    setSearchResults([]);
    setFormattedAddress(candidate.formattedAddress);
    setRegion(candidate.region || "");
    setDistrict(candidate.district || "");
    setPanTrigger((n) => n + 1);
    void computeDistanceAndAddress(candidate.lat, candidate.lng, true);
  };

  const handleUseCurrentLocation = () => {
    playSound();
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      notify("Brauzeringiz joylashuvni aniqlashni qo'llab-quvvatlamaydi", "error");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const { latitude, longitude } = pos.coords;
        setPanTrigger((n) => n + 1);
        void computeDistanceAndAddress(latitude, longitude, false);
      },
      () => {
        setLocatingGps(false);
        notify("Joylashuvga ruxsat berilmadi yoki aniqlab bo'lmadi", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveAddress = async () => {
    playSound();
    if (!userId) {
      notify("Avval hisobingizga kiring", "error");
      return;
    }
    const cleanAddress = formattedAddress.trim();
    if (!cleanAddress) {
      notify("Iltimos, xaritadan aniq manzilni belgilang", "error");
      return;
    }
    const finalLabel =
      labelChoice === "Boshqa" && customLabel.trim()
        ? customLabel.trim()
        : labelChoice;

    setSaving(true);
    try {
      const payload: SavedAddress = {
        id: editingId || `addr_${Date.now()}`,
        label: finalLabel,
        formattedAddress: cleanAddress,
        region: region.trim(),
        district: district.trim(),
        landmark: landmark.trim(),
        lat: Number(pinLat.toFixed(6)),
        lng: Number(pinLng.toFixed(6)),
        distanceFromNavoiyKm: distanceKm ?? 0,
        isDefault,
      };
      const res = await safeFetchJSON("/api/user/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, address: payload }),
      });
      if (res?.success && Array.isArray(res.addresses)) {
        setAddresses(res.addresses);
        setUser({ ...user, savedAddresses: res.addresses });
        notify("Manzil saqlandi", "success");
        setModalOpen(false);
      } else {
        notify(res?.error || "Manzilni saqlashda xatolik", "error");
      }
    } catch (err: any) {
      notify(err?.message || "Manzilni saqlashda xatolik", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    playSound();
    try {
      const res = await safeFetchJSON("/api/user/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action: "set_default", addressId }),
      });
      if (res?.success && Array.isArray(res.addresses)) {
        setAddresses(res.addresses);
        setUser({ ...user, savedAddresses: res.addresses });
        notify("Asosiy manzil yangilandi", "success");
      }
    } catch (err: any) {
      notify(err?.message || "Xatolik yuz berdi", "error");
    }
  };

  const handleDelete = async (addressId: string) => {
    playSound();
    setDeletingId(addressId);
    try {
      const res = await safeFetchJSON("/api/user/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action: "delete", addressId }),
      });
      if (res?.success && Array.isArray(res.addresses)) {
        setAddresses(res.addresses);
        setUser({ ...user, savedAddresses: res.addresses });
        notify("Manzil o'chirildi", "info");
      }
    } catch (err: any) {
      notify(err?.message || "O'chirishda xatolik", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const liveFee =
    distanceKm !== null ? calculateDistanceDeliveryFee(distanceKm, tariff) : null;

  return (
    <section className="yuyu-glass p-6 sm:p-7 rounded-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin size={18} className="text-[#2563EB]" />
            <span>Saqlangan manzillarim</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Navoiydan {tariff.freeDeliveryRadiusKm} km ichi bepul · uzoq viloyat, tuman va qishloqlarga{" "}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {tariff.distanceRatePerKmUzs.toLocaleString()} so&apos;m/km
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs font-semibold transition-colors shadow-sm cursor-pointer"
        >
          <Plus size={15} />
          <span>Xaritadan qo&apos;shish</span>
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/40 p-6 text-center space-y-2.5">
          <MapPin size={28} className="mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Hali xaritadan manzil belgilanmagan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Boshqa viloyat, shahar, tuman yoki qishloqqa uyigacha yetkazish uchun uyingizni xaritadan belgilang — kargo chiqqanda masofa narxi avtomatik qo&apos;shib hisoblanadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {addresses.map((addr) => {
            const fee = calculateDistanceDeliveryFee(addr.distanceFromNavoiyKm || 0, tariff);
            const Icon =
              addr.label === "Uy" ? Home : addr.label === "Ish" ? Briefcase : MapPin;
            return (
              <div
                key={addr.id}
                className={`p-4 rounded-2xl border transition-all space-y-2.5 ${
                  addr.isDefault
                    ? "bg-blue-50/75 dark:bg-blue-950/30 border-[#2563EB]/60"
                    : "bg-white/70 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-[#2563EB] shrink-0">
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#1D4ED8] dark:text-blue-300">
                            <Star size={10} className="fill-current" />
                            Asosiy
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-500">
                        Navoiydan: {formatDistanceLabel(addr.distanceFromNavoiyKm || 0) || "—"}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0 ${
                      fee.isFreeZone
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {fee.isFreeZone ? "Bepul zona" : `${fee.feeUzs.toLocaleString()} so'm`}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {addr.formattedAddress}
                </p>
                {addr.landmark && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mo&apos;ljal: {addr.landmark}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Asosiy qilish
                    </button>
                  )}
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(addr)}
                      aria-label="Tahrirlash"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === addr.id}
                      onClick={() => handleDelete(addr.id)}
                      aria-label="O'chirish"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === addr.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Trash2 size={13} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Google Maps Address Picker Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200/70 dark:border-slate-800">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {editingId ? "Manzilni tahrirlash" : "Xaritadan uy manzilini belgilash"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Xaritani bosing yoki qizil belgini uyingiz ustiga suring
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                {/* Search bar + GPS */}
                <form onSubmit={handleSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search
                      size={15}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Shahar, tuman, qishloq yoki ko'cha nomi..."
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-4 py-2.5 bg-[#0F294A] dark:bg-blue-600 text-white rounded-xl text-xs font-semibold whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    {searching ? <Loader2 size={14} className="animate-spin" /> : "Qidirish"}
                  </button>
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locatingGps}
                    title="Mening joylashuvim"
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#2563EB] hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    {locatingGps ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Navigation size={16} />
                    )}
                  </button>
                </form>

                {searchResults.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 divide-y divide-slate-200/70 dark:divide-slate-700 overflow-hidden">
                    {searchResults.map((cand, idx) => (
                      <button
                        key={`${cand.lat}-${cand.lng}-${idx}`}
                        type="button"
                        onClick={() => handleSelectCandidate(cand)}
                        className="w-full px-4 py-2.5 text-left text-xs hover:bg-blue-50 dark:hover:bg-slate-700/80 flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <MapPin size={13} className="text-[#2563EB] shrink-0" />
                        <span className="text-slate-800 dark:text-slate-200 truncate">
                          {cand.formattedAddress}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Map Surface */}
                <div className="w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 relative bg-slate-100 dark:bg-slate-800">
                  {mapsApiKey ? (
                    <APIProvider apiKey={mapsApiKey} language="uz" region="UZ">
                      <GoogleMap
                        defaultCenter={{ lat: pinLat, lng: pinLng }}
                        defaultZoom={editingId ? 13 : 9}
                        mapId="DEMO_MAP_ID"
                        internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
                        gestureHandling="greedy"
                        disableDefaultUI={false}
                        streetViewControl={false}
                        style={{ width: "100%", height: "100%" }}
                        onClick={(ev) => {
                          const ll = ev.detail?.latLng;
                          if (!ll) return;
                          playSound();
                          void computeDistanceAndAddress(ll.lat, ll.lng, false);
                        }}
                      >
                        <MapViewportController
                          targetLat={pinLat}
                          targetLng={pinLng}
                          zoom={13}
                          triggerKey={panTrigger}
                        />
                        {/* Navoiy Hub Origin Pin */}
                        <AdvancedMarker
                          position={{
                            lat: tariff.navoiyHubLat,
                            lng: tariff.navoiyHubLng,
                          }}
                          title={tariff.navoiyHubLabel}
                        >
                          <Pin
                            background="#2563EB"
                            borderColor="#1D4ED8"
                            glyphColor="#FFFFFF"
                          />
                        </AdvancedMarker>
                        {/* Customer Selected Destination Pin */}
                        <AdvancedMarker
                          position={{ lat: pinLat, lng: pinLng }}
                          draggable
                          title="Sizning manzilingiz"
                          onDragEnd={(ev) => {
                            const ll = ev.latLng;
                            if (!ll) return;
                            const rawLat = typeof ll.lat === "function" ? ll.lat() : ll.lat;
                            const rawLng = typeof ll.lng === "function" ? ll.lng() : ll.lng;
                            void computeDistanceAndAddress(Number(rawLat), Number(rawLng), false);
                          }}
                        >
                          <Pin
                            background="#DC2626"
                            borderColor="#991B1B"
                            glyphColor="#FFFFFF"
                          />
                        </AdvancedMarker>
                      </GoogleMap>
                    </APIProvider>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2 text-xs text-slate-500">
                      {loadingConfig ? (
                        <>
                          <Loader2 size={22} className="animate-spin text-[#2563EB]" />
                          <span>Xarita yuklanmoqda...</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle size={22} className="text-amber-500" />
                          <span>Google Maps API kaliti hali sozlanmagan.</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Address + Road Distance Breakdown */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Tanlangan manzil
                      </p>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {geocoding
                          ? "Manzil aniqlanmoqda..."
                          : formattedAddress || "Xaritadan uy nuqtasini bosing"}
                      </p>
                    </div>
                    {computingRoute && (
                      <Loader2 size={16} className="animate-spin text-[#2563EB] shrink-0" />
                    )}
                  </div>

                  {routeError && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      {routeError}
                    </p>
                  )}

                  {liveFee && (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700 text-xs">
                      <div>
                        <p className="text-[10px] text-slate-500">Navoiydan masofa</p>
                        <p className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatDistanceLabel(liveFee.distanceKm)}
                        </p>
                        {durationText && (
                          <p className="text-[10px] text-slate-400">≈ {durationText}</p>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Bepul zona</p>
                        <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {liveFee.freeRadiusKm} km
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500">Yetkazish narxi</p>
                        <p
                          className={`font-mono font-bold ${
                            liveFee.isFreeZone
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-[#2563EB] dark:text-blue-400"
                          }`}
                        >
                          {liveFee.isFreeZone
                            ? "Bepul (0 so'm)"
                            : `${liveFee.feeUzs.toLocaleString()} so'm`}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Label Pills + Landmark + Default toggle */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {LABEL_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = labelChoice === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playSound();
                            setLabelChoice(opt.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#2563EB] border-[#2563EB] text-white"
                              : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <Icon size={13} />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                    {labelChoice === "Boshqa" && (
                      <input
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        placeholder="Masalan: Ota-onam uyi"
                        className="flex-1 min-w-[140px] px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-[#2563EB]"
                      />
                    )}
                  </div>

                  <input
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Mo'ljal, uy raqami yoki qo'shimcha izoh (ixtiyoriy)"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-[#2563EB]"
                  />

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDefault}
                      onChange={(e) => setIsDefault(e.target.checked)}
                      className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span>Asosiy manzil sifatida saqlash</span>
                  </label>
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="button"
                    disabled={saving || computingRoute || !formattedAddress.trim()}
                    onClick={handleSaveAddress}
                    className="flex-1 py-3 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    <span>Manzilni saqlash</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
