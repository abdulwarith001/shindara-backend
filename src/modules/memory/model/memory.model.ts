import mongoose, { Document, Schema } from "mongoose";

export interface CapturedBySummary {
  memberId: mongoose.Types.ObjectId;
  name: string;
  role: "dad" | "mom" | "guardian";
  roleTitle: "Father" | "Mother" | "Guardian";
}

export interface MemoryInput {
  childId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  locationName?: string;
  occurredAt?: Date;
  displayDate?: string;
  capturedBy: CapturedBySummary;
  isFavorite?: boolean;
}

export interface MemoryDocument extends Document {
  childId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  locationName?: string;
  occurredAt: Date;
  displayDate: string;
  capturedBy: CapturedBySummary;
  isFavorite: boolean;
  momentsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const capturedBySchema = new Schema<CapturedBySummary>(
  {
    memberId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    role: {
      type: String,
      enum: ["dad", "mom", "guardian"],
      required: true,
      default: "dad",
    },
    roleTitle: {
      type: String,
      enum: ["Father", "Mother", "Guardian"],
      required: true,
      default: "Father",
    },
  },
  { _id: false }
);

const memorySchema = new Schema<MemoryDocument>(
  {
    childId: { type: Schema.Types.ObjectId, ref: "Child", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: null },
    locationName: { type: String, trim: true, default: null },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
    displayDate: { type: String, required: true },
    capturedBy: { type: capturedBySchema, required: true },
    isFavorite: { type: Boolean, default: false },
    momentsCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

memorySchema.index({ childId: 1, occurredAt: -1, createdAt: -1 });

export const MemoryModel = mongoose.model<MemoryDocument>("Memory", memorySchema);

