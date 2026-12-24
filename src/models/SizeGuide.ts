import mongoose, { Schema, type Model } from "mongoose";

export interface ISizeGuideDocument {
  id: string;
  category: string;
  title: string;
  columns: string[];
  rows: string[][];
  note?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const SizeGuideSchema = new Schema<ISizeGuideDocument>(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    category: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    columns: { type: [String], required: true, default: [] },
    rows: { type: [[String]], required: true, default: [] },
    note: { type: String, default: "", trim: true, maxlength: 600 },
  },
  { timestamps: true, collection: "sizeGuides" }
);

const SizeGuideModel: Model<ISizeGuideDocument> =
  (mongoose.models.SizeGuide as Model<ISizeGuideDocument>) ||
  mongoose.model<ISizeGuideDocument>("SizeGuide", SizeGuideSchema);

export default SizeGuideModel;
