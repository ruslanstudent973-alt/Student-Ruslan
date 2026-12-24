import mongoose, { Schema, type Model } from "mongoose";

export interface IOrderMessageDocument {
  id: string;
  orderId: string;
  clientMessageId?: string;
  senderRole: "customer" | "admin";
  senderId: string;
  senderName: string;
  text: string;
  imageUrl?: string;
  readByAdmin: boolean;
  readByCustomer: boolean;
  createdAtMs: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const OrderMessageSchema = new Schema<IOrderMessageDocument>(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true },
    orderId: { type: String, required: true, index: true, trim: true },
    clientMessageId: { type: String, default: "", trim: true },
    senderRole: {
      type: String,
      enum: ["customer", "admin"],
      required: true,
    },
    senderId: { type: String, required: true, trim: true },
    senderName: { type: String, default: "Foydalanuvchi", trim: true, maxlength: 120 },
    text: { type: String, default: "", trim: true, maxlength: 2000 },
    imageUrl: { type: String, default: "", trim: true, maxlength: 2048 },
    readByAdmin: { type: Boolean, default: false, index: true },
    readByCustomer: { type: Boolean, default: false, index: true },
    createdAtMs: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: "orderMessages" }
);

OrderMessageSchema.index({ orderId: 1, createdAtMs: 1 });
OrderMessageSchema.index(
  { orderId: 1, clientMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { clientMessageId: { $type: "string", $gt: "" } },
  }
);

const OrderMessageModel: Model<IOrderMessageDocument> =
  (mongoose.models.OrderMessage as Model<IOrderMessageDocument>) ||
  mongoose.model<IOrderMessageDocument>("OrderMessage", OrderMessageSchema);

export default OrderMessageModel;
