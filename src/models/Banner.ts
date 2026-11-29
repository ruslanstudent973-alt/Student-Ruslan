import mongoose, { Schema, type Model } from "mongoose";

export interface IBannerDocument {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  link: string;
  order?: number;
  isActive?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const BannerSchema = new Schema<IBannerDocument>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    subtitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    image: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (v: string) => !v.startsWith("data:"),
        message: "Base64 rasm satrlari MongoDB da saqlanmaydi — faqat Cloudflare R2 URL manzili ruxsat etiladi",
      },
    },
    link: {
      type: String,
      default: "catalog",
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: "banners",
  }
);

BannerSchema.index({ isActive: 1, order: 1 });

const BannerModel: Model<IBannerDocument> =
  (mongoose.models.Banner as Model<IBannerDocument>) ||
  mongoose.model<IBannerDocument>("Banner", BannerSchema);

export default BannerModel;
