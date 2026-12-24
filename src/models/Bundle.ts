import mongoose, { Schema, type Model } from "mongoose";

export interface IBundleDocument {
  id: string;
  title: string;
  description?: string;
  productIds: string[];
  discountType: "percent" | "fixed";
  discountValue: number;
  active: boolean;
  expiresAt?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const BundleSchema = new Schema<IBundleDocument>(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: "", trim: true, maxlength: 400 },
    productIds: { type: [String], required: true, default: [] },
    discountType: {
      type: String,
      enum: ["percent", "fixed"],
      default: "percent",
    },
    discountValue: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true, index: true },
    expiresAt: { type: String, default: null },
  },
  { timestamps: true, collection: "bundles" }
);

const BundleModel: Model<IBundleDocument> =
  (mongoose.models.Bundle as Model<IBundleDocument>) ||
  mongoose.model<IBundleDocument>("Bundle", BundleSchema);

export default BundleModel;
