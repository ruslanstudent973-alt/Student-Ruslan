import mongoose, { Schema, type Model } from "mongoose";
import type { VipTier, SavedAddress } from "@/types";

export interface IUserDocument {
  username: string;
  telegramId: string;
  phoneNumber?: string;
  password?: string;
  googleId?: string;
  email?: string;
  city?: string;
  isAdmin: boolean;
  avatar?: string;
  bio?: string;
  referralBalance: number;
  invitedCount: number;
  invitedBy?: string;
  vipTier: VipTier;
  totalSpent: number;
  cashbackBalance: number;
  discountPoints: number;
  isSubscribedVip: boolean;
  vipExpiresAt?: string | null;
  savedAddresses?: SavedAddress[];
  createdAt?: number;
}

const UserSchema = new Schema<IUserDocument>(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    telegramId: {
      type: String,
      required: true,
      index: true,
      trim: true,
      maxlength: 120,
    },
    phoneNumber: {
      type: String,
      required: false,
      sparse: true,
      trim: true,
      maxlength: 40,
    },
    password: {
      type: String,
      required: false,
      select: false,
    },
    googleId: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      trim: true,
      maxlength: 128,
    },
    email: {
      type: String,
      required: false,
      sparse: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    city: {
      type: String,
      required: false,
      trim: true,
      maxlength: 100,
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    avatar: {
      type: String,
      default: "",
      maxlength: 2048,
    },
    bio: {
      type: String,
      default: "YUYU Shop xaridori",
      maxlength: 300,
    },
    referralBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    invitedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    invitedBy: {
      type: String,
      required: false,
    },
    vipTier: {
      type: String,
      enum: ["NONE", "SILVER", "GOLD", "DIAMOND"],
      default: "NONE",
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    cashbackBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountPoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    isSubscribedVip: {
      type: Boolean,
      default: false,
    },
    vipExpiresAt: {
      type: String,
      default: null,
    },
    savedAddresses: {
      type: [
        new Schema<SavedAddress>(
          {
            id: { type: String, required: true, trim: true },
            label: { type: String, required: true, trim: true, maxlength: 40 },
            formattedAddress: { type: String, required: true, trim: true, maxlength: 300 },
            region: { type: String, default: "", trim: true, maxlength: 100 },
            district: { type: String, default: "", trim: true, maxlength: 100 },
            landmark: { type: String, default: "", trim: true, maxlength: 200 },
            source: { type: String, enum: ["manual", "map"], default: "manual" },
            lat: { type: Number, required: false, default: undefined },
            lng: { type: Number, required: false, default: undefined },
            distanceFromNavoiyKm: { type: Number, default: 0, min: 0 },
            isDefault: { type: Boolean, default: false },
            updatedAt: { type: String, default: () => new Date().toISOString() },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    createdAt: {
      type: Number,
      default: () => Date.now(),
    },
  },
  {
    strict: false,
    collection: "users",
  }
);

const UserModel: Model<IUserDocument> =
  (mongoose.models.User as Model<IUserDocument>) ||
  mongoose.model<IUserDocument>("User", UserSchema);

export default UserModel;
