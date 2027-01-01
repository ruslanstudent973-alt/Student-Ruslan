export type SavedAddressLabel = "Uy" | "Ish" | "Boshqa";

export interface SavedAddress {
  id: string;
  label: string;
  formattedAddress: string;
  region?: string;
  district?: string;
  landmark?: string;
  source?: "manual" | "map";
  lat?: number;
  lng?: number;
  distanceFromNavoiyKm?: number;
  isDefault?: boolean;
  updatedAt?: string;
}

export type WarehouseHoldStatus =
  | "holding_tashkent"
  | "ready_dispatch_navoiy"
  | "dispatched_navoiy";

export interface DistanceTariffConfig {
  navoiyHubLat: number;
  navoiyHubLng: number;
  navoiyHubLabel: string;
  freeDeliveryRadiusKm: number;
  distanceRatePerKmUzs: number;
}

export const DEFAULT_DISTANCE_TARIFF: DistanceTariffConfig = {
  navoiyHubLat: 40.1039,
  navoiyHubLng: 65.3688,
  navoiyHubLabel: "Navoiy shahar markaziy punkti",
  freeDeliveryRadiusKm: 25,
  distanceRatePerKmUzs: 1000,
};

export interface DistanceFeeBreakdown {
  distanceKm: number;
  freeRadiusKm: number;
  billableKm: number;
  perKmRateUzs: number;
  feeUzs: number;
  isFreeZone: boolean;
}

export function resolveDistanceTariff(
  storeConfig?: Record<string, any> | null
): DistanceTariffConfig {
  const lat = Number(storeConfig?.navoiyHubLat);
  const lng = Number(storeConfig?.navoiyHubLng);
  const radius = Number(storeConfig?.freeDeliveryRadiusKm);
  const perKm = Number(storeConfig?.distanceRatePerKmUzs);
  const label =
    typeof storeConfig?.navoiyHubLabel === "string" && storeConfig.navoiyHubLabel.trim()
      ? storeConfig.navoiyHubLabel.trim()
      : DEFAULT_DISTANCE_TARIFF.navoiyHubLabel;

  return {
    navoiyHubLat: Number.isFinite(lat) && lat >= 37 && lat <= 46 ? lat : DEFAULT_DISTANCE_TARIFF.navoiyHubLat,
    navoiyHubLng: Number.isFinite(lng) && lng >= 55 && lng <= 74 ? lng : DEFAULT_DISTANCE_TARIFF.navoiyHubLng,
    navoiyHubLabel: label,
    freeDeliveryRadiusKm: Number.isFinite(radius) && radius >= 0 && radius <= 200 ? radius : DEFAULT_DISTANCE_TARIFF.freeDeliveryRadiusKm,
    distanceRatePerKmUzs: Number.isFinite(perKm) && perKm >= 0 && perKm <= 100000 ? Math.round(perKm) : DEFAULT_DISTANCE_TARIFF.distanceRatePerKmUzs,
  };
}

export function isWithinUzbekistan(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= 37.0 &&
    lat <= 45.7 &&
    lng >= 55.9 &&
    lng <= 73.3
  );
}

export function calculateDistanceDeliveryFee(
  distanceKm: number,
  config: Pick<DistanceTariffConfig, "freeDeliveryRadiusKm" | "distanceRatePerKmUzs">
): DistanceFeeBreakdown {
  const safeDistance = Number.isFinite(distanceKm) ? Math.max(0, Number(distanceKm.toFixed(1))) : 0;
  const freeRadiusKm = Math.max(0, Number(config.freeDeliveryRadiusKm) || 0);
  const perKmRateUzs = Math.max(0, Math.round(Number(config.distanceRatePerKmUzs) || 0));
  const isFreeZone = safeDistance <= freeRadiusKm;
  const billableKm = isFreeZone ? 0 : Number((safeDistance - freeRadiusKm).toFixed(1));
  const feeUzs = Math.round(billableKm * perKmRateUzs);

  return {
    distanceKm: safeDistance,
    freeRadiusKm,
    billableKm,
    perKmRateUzs,
    feeUzs,
    isFreeZone,
  };
}

export function getWarehouseHoldMeta(status?: WarehouseHoldStatus | null): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  description: string;
} {
  switch (status) {
    case "dispatched_navoiy":
      return {
        label: "Navoiydan chiqarilib yuborildi",
        shortLabel: "Navoiydan chiqarildi",
        badgeClass:
          "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        description: "Buyurtma to'langan va Navoiydan mijoz manziliga jo'natilgan.",
      };
    case "ready_dispatch_navoiy":
      return {
        label: "Navoiydan chiqarishga tayyor",
        shortLabel: "Chiqarishga tayyor",
        badgeClass:
          "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
        description: "Birlashgan to'lov tasdiqlangan. Admin Navoiydan chiqarishi kutilmoqda.",
      };
    case "holding_tashkent":
    default:
      return {
        label: "Toshkent omborida (To'lov kutilmoqda)",
        shortLabel: "Toshkent omborida",
        badgeClass:
          "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        description:
          "Kargo va uyigacha yetkazish to'lovi qilinmaguncha buyurtma Toshkent omborida saqlanadi.",
      };
  }
}

export function getCombinedOrderDueUzs(order: {
  cargoFeeUzs?: number;
  distanceDeliveryFeeUzs?: number;
  totalCargoDeliveryFeeUzs?: number;
}): number {
  const combined = Number(order.totalCargoDeliveryFeeUzs);
  if (Number.isFinite(combined) && combined > 0) return Math.round(combined);
  const cargo = Math.max(0, Number(order.cargoFeeUzs) || 0);
  const distance = Math.max(0, Number(order.distanceDeliveryFeeUzs) || 0);
  return Math.round(cargo + distance);
}

export function formatDistanceLabel(km?: number | null): string {
  if (typeof km !== "number" || !Number.isFinite(km) || km < 0) return "";
  return `${km.toFixed(1).replace(/\.0$/, "")} km`;
}
