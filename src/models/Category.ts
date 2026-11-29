import mongoose, { Schema, type Model } from "mongoose";

export interface ICategoryDocument {
  slug: string;
  name: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const CategorySchema = new Schema<ICategoryDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      maxlength: 100,
    },
    imageUrl: {
      type: String,
      default: "",
      trim: true,
      validate: {
        validator: (v: string) => !v || !v.startsWith("data:"),
        message: "Base64 rasm satrlari MongoDB da saqlanmaydi — faqat Cloudflare R2 URL manzili ruxsat etiladi",
      },
    },
    sortOrder: {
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
    collection: "categories",
  }
);

CategorySchema.index({ isActive: 1, sortOrder: 1 });

const CategoryModel: Model<ICategoryDocument> =
  (mongoose.models.Category as Model<ICategoryDocument>) ||
  mongoose.model<ICategoryDocument>("Category", CategorySchema);

export default CategoryModel;
