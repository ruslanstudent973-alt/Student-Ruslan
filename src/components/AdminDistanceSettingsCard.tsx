"use client";

import React, { useEffect, useState } from "react";
import { MapPin, Save, Loader2, SlidersHorizontal } from "lucide-react";
import {
  calculateDistanceDeliveryFee,
  DEFAULT_DISTANCE_TARIFF,
  type DistanceTariffConfig,
} from "@/lib/distanceDelivery";

export const AdminDistanceSettingsCard: React.FC<{
  storeConfig?: Record<string, any> | null;
  safeFetchJSON: (url: string, options?: RequestInit) => Promise<any>;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
  onSaved?: (next: DistanceTariffConfig) => void;
}> = ({ storeConfig, safeFetchJSON, notify, onSaved }) => {
  const [hubLabel, setHubLabel] = useState(
    String(storeConfig?.navoiyHubLabel || DEFAULT_DISTANCE_TARIFF.navoiyHubLabel)
  );
  const [hubLat, setHubLat] = useState(
    String(storeConfig?.navoiyHubLat ?? DEFAULT_DISTANCE_TARIFF.navoiyHubLat)
  );
  const [hubLng, setHubLng] = useState(
    String(storeConfig?.navoiyHubLng ?? DEFAULT_DISTANCE_TARIFF.navoiyHubLng)
  );
  const [freeRadiusKm, setFreeRadiusKm] = useState(
    String(storeConfig?.freeDeliveryRadiusKm ?? DEFAULT_DISTANCE_TARIFF.freeDeliveryRadiusKm)
  );
  const [ratePerKm, setRatePerKm] = useState(
    String(storeConfig?.distanceRatePerKmUzs ?? DEFAULT_DISTANCE_TARIFF.distanceRatePerKmUzs)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!storeConfig) return;
    if (storeConfig.navoiyHubLabel) setHubLabel(String(storeConfig.navoiyHubLabel));
    if (storeConfig.navoiyHubLat !== undefined) setHubLat(String(storeConfig.navoiyHubLat));
    if (storeConfig.navoiyHubLng !== undefined) setHubLng(String(storeConfig.navoiyHubLng));
    if (storeConfig.freeDeliveryRadiusKm !== undefined)
      setFreeRadiusKm(String(storeConfig.freeDeliveryRadiusKm));
    if (storeConfig.distanceRatePerKmUzs !== undefined)
      setRatePerKm(String(storeConfig.distanceRatePerKmUzs));
  }, [storeConfig]);

  const parsedRadius = Math.max(0, Number(freeRadiusKm) || 0);
  const parsedRate = Math.max(0, Math.round(Number(ratePerKm) || 0));
  const sample100 = calculateDistanceDeliveryFee(100, {
    freeDeliveryRadiusKm: parsedRadius,
    distanceRatePerKmUzs: parsedRate,
  });

  const handleSave = async () => {
    const lat = Number(hubLat);
    const lng = Number(hubLng);
    if (!Number.isFinite(lat) || lat < 37 || lat > 46 || !Number.isFinite(lng) || lng < 55 || lng > 74) {
      notify("Navoiy hub koordinatalari noto'g'ri (O'zbekiston ichida bo'lishi kerak)", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        navoiyHubLabel: hubLabel.trim() || DEFAULT_DISTANCE_TARIFF.navoiyHubLabel,
        navoiyHubLat: lat,
        navoiyHubLng: lng,
        freeDeliveryRadiusKm: Math.min(200, parsedRadius),
        distanceRatePerKmUzs: Math.min(100000, parsedRate),
      };
      const res = await safeFetchJSON("/api/store-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res?.success) {
        notify("Masofa yetkazish tarifi saqlandi", "success");
        onSaved?.(payload);
      } else {
        notify(res?.error || "Saqlashda xatolik", "error");
      }
    } catch (err: any) {
      notify(err?.message || "Saqlashda xatolik", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="yuyu-glass rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-[#2563EB]" />
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Navoiy masofali yetkazish tarifi
            </h2>
            <p className="text-[11px] text-slate-500">
              Bepul radiusdan tashqaridagi viloyat, tuman va qishloqlar uchun km narxi
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
          Namuna 100 km →{" "}
          <strong className="text-[#2563EB] dark:text-blue-400">
            {sample100.feeUzs.toLocaleString()} so&apos;m
          </strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <MapPin size={12} />
            <span>Navoiy markaziy nuqta nomi</span>
          </label>
          <input
            value={hubLabel}
            onChange={(e) => setHubLabel(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Bepul radius (km)
          </label>
          <input
            type="number"
            min={0}
            max={200}
            value={freeRadiusKm}
            onChange={(e) => setFreeRadiusKm(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            1 km narxi (so&apos;m)
          </label>
          <input
            type="number"
            min={0}
            step={100}
            value={ratePerKm}
            onChange={(e) => setRatePerKm(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2563EB] hover:bg-blue-600 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Saqlash</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-slate-500">Hub kengligi (lat)</label>
          <input
            type="number"
            step="0.0001"
            value={hubLat}
            onChange={(e) => setHubLat(e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-mono outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-slate-500">Hub uzunligi (lng)</label>
          <input
            type="number"
            step="0.0001"
            value={hubLng}
            onChange={(e) => setHubLng(e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-mono outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="col-span-2 flex items-end text-[11px] text-slate-500 dark:text-slate-400">
          {sample100.isFreeZone
            ? `100 km bepul zona (${parsedRadius} km) ichida.`
            : `Formula: (${100} − ${parsedRadius}) km × ${parsedRate.toLocaleString()} = ${sample100.feeUzs.toLocaleString()} so'm`}
        </div>
      </div>
    </div>
  );
};
