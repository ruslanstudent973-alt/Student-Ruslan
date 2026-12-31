import mongoose, { Schema, type Model } from "mongoose";

export interface IDeliveryRateItem {
  region: string;
  price: number;
}

export interface IAuctionPresetImageItem {
  label: string;
  url: string;
}

export interface IStoreConfigDocument {
  id: string;
  markupRate: number;
  currencyRate: number;
  usdRate: number;
  cargoRateUsd: number;
  referralReward: number;
  cardNumber: string;
  cardOwner: string;
  pickupAddress: string;
  heroImageUrl: string;
  authShowcaseImageUrl: string;
  deliveryRates: IDeliveryRateItem[];
  auctionPresetImages: IAuctionPresetImageItem[];
  navoiyHubLat: number;
  navoiyHubLng: number;
  navoiyHubLabel: string;
  freeDeliveryRadiusKm: number;
  distanceRatePerKmUzs: number;
  updatedAt?: Date;
}

const DeliveryRateSchema = new Schema<IDeliveryRateItem>(
  {
    region: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const AuctionPresetImageSchema = new Schema<IAuctionPresetImageItem>(
  {
    label: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const StoreConfigSchema = new Schema<IStoreConfigDocument>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: "default",
    },
    markupRate: { type: Number, default: 1.3, min: 1 },
    currencyRate: { type: Number, default: 1750, min: 1 },
    usdRate: { type: Number, default: 12800, min: 1 },
    cargoRateUsd: { type: Number, default: 6, min: 0 },
    referralReward: { type: Number, default: 10000, min: 0 },
    cardNumber: { type: String, default: "4073 4200 6735 5457", trim: true },
    cardOwner: { type: String, default: "Gulzebo H", trim: true },
    pickupAddress: {
      type: String,
      default: "Amir Temur ko'cha 3 dom 1 padez 9-etaj 65 kvartira",
      trim: true,
    },
    heroImageUrl: { type: String, default: "", trim: true },
    authShowcaseImageUrl: { type: String, default: "", trim: true },
    deliveryRates: {
      type: [DeliveryRateSchema],
      default: [],
    },
    auctionPresetImages: {
      type: [AuctionPresetImageSchema],
      default: [],
    },
    navoiyHubLat: { type: Number, default: 40.1039 },
    navoiyHubLng: { type: Number, default: 65.3688 },
    navoiyHubLabel: { type: String, default: "Navoiy shahar markaziy punkti", trim: true },
    freeDeliveryRadiusKm: { type: Number, default: 25, min: 0, max: 200 },
    distanceRatePerKmUzs: { type: Number, default: 1000, min: 0 },
  },
  {
    timestamps: true,
    collection: "storeConfigs",
  }
);

const StoreConfigModel: Model<IStoreConfigDocument> =
  (mongoose.models.StoreConfig as Model<IStoreConfigDocument>) ||
  mongoose.model<IStoreConfigDocument>("StoreConfig", StoreConfigSchema);

export default StoreConfigModel;
