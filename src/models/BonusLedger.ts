import mongoose, { Schema, type Model } from "mongoose";

export interface IBonusLedgerDocument {
  id: string;
  userId: string;
  dayKey: string; // YYYY-MM-DD in Asia/Tashkent
  streakDay: number; // 1..7
  amount: number;
  currency?: "SKIDKA_BALL";
  type: "daily_checkin" | "bonus_used" | "bonus_refund";
  note: string;
  createdAtMs: number;
  createdAt?: Date;
}

const BonusLedgerSchema = new Schema<IBonusLedgerDocument>(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    userId: { type: String, required: true, index: true, trim: true },
    dayKey: { type: String, required: true, index: true, trim: true },
    streakDay: { type: Number, default: 1, min: 1, max: 7 },
    amount: { type: Number, required: true },
    currency: { type: String, default: "SKIDKA_BALL" },
    type: {
      type: String,
      enum: ["daily_checkin", "bonus_used", "bonus_refund"],
      required: true,
    },
    note: { type: String, default: "", trim: true, maxlength: 240 },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: "bonusLedger" }
);

// Guarantees strictly one daily check-in claim per user per Tashkent day
BonusLedgerSchema.index(
  { userId: 1, dayKey: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "daily_checkin" },
  }
);

const BonusLedgerModel: Model<IBonusLedgerDocument> =
  (mongoose.models.BonusLedger as Model<IBonusLedgerDocument>) ||
  mongoose.model<IBonusLedgerDocument>("BonusLedger", BonusLedgerSchema);

export default BonusLedgerModel;
