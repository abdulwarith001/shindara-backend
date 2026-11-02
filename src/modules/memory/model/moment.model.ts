import mongoose, { Document, Schema } from "mongoose";
import { CapturedBySummary } from "./memory.model";
import { ExactAgeBreakdown } from "../utils/age.util";

export type MomentKind = "quote" | "audio" | "image" | "video" | "text";

export interface MomentInput {
  memoryId: mongoose.Types.ObjectId;
  childId: mongoose.Types.ObjectId;
  kind: MomentKind;
  caption?: string;
  textBody?: string;
  verbatimQuote?: string;
  quoteContext?: string;
  audioDurationSeconds?: number;
  waveformPeaks?: number[];
  mediaKey?: string;
  mediaUrl?: string;
  mediaSizeBytes?: number;
  mediaMimeType?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  ageAtCapture: ExactAgeBreakdown;
  capturedBy: CapturedBySummary;
  occurredAt?: Date;
}

export interface MomentDocument extends Document {
  memoryId: mongoose.Types.ObjectId;
  childId: mongoose.Types.ObjectId;
  kind: MomentKind;
  caption?: string;
  textBody?: string;
  verbatimQuote?: string;
  quoteContext?: string;
  audioDurationSeconds?: number;
  waveformPeaks?: number[];
  mediaKey?: string;
  mediaUrl?: string;
  mediaSizeBytes?: number;
  mediaMimeType?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  ageAtCapture: ExactAgeBreakdown;
  capturedBy: CapturedBySummary;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ageAtCaptureSchema = new Schema<ExactAgeBreakdown>(
  {
    years: { type: Number, required: true },
    months: { type: Number, required: true },
    days: { type: Number, required: true },
    totalDays: { type: Number, required: true },
    formatted: { type: String, required: true },
    narrative: { type: String, required: true },
  },
  { _id: false }
);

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

const momentSchema = new Schema<MomentDocument>(
  {
    memoryId: { type: Schema.Types.ObjectId, ref: "Memory", required: true, index: true },
    childId: { type: Schema.Types.ObjectId, ref: "Child", required: true, index: true },
    kind: {
      type: String,
      enum: ["quote", "audio", "image", "video", "text"],
      required: true,
    },
    caption: { type: String, trim: true, default: null },
    textBody: { type: String, trim: true, default: null },
    verbatimQuote: { type: String, trim: true, default: null },
    quoteContext: { type: String, trim: true, default: null },
    audioDurationSeconds: { type: Number, default: null },
    waveformPeaks: [{ type: Number }],
    mediaKey: { type: String, default: null },
    mediaUrl: { type: String, default: null },
    mediaSizeBytes: { type: Number, default: null },
    mediaMimeType: { type: String, default: null },
    mediaWidth: { type: Number, default: null },
    mediaHeight: { type: Number, default: null },
    ageAtCapture: { type: ageAtCaptureSchema, required: true },
    capturedBy: { type: capturedBySchema, required: true },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
  },
  {
    timestamps: true,
  }
);

momentSchema.index({ childId: 1, kind: 1, occurredAt: -1 });
momentSchema.index({ memoryId: 1, occurredAt: 1 });

export const MomentModel = mongoose.model<MomentDocument>("Moment", momentSchema);

