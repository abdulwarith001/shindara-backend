import mongoose, { Document, Schema } from "mongoose";

export type ExportStatus = "pending" | "processing" | "completed" | "failed";

export interface ExportJobDocument extends Document {
  childId: mongoose.Types.ObjectId;
  requestedBy: mongoose.Types.ObjectId;
  status: ExportStatus;
  progress: number;
  progressStage: string;
  totalMemories: number;
  totalMoments: number;
  totalMediaFiles: number;
  zipFileName: string;
  r2Key?: string | null;
  downloadUrl?: string | null;
  fileSizeBytes?: number;
  errorMessage?: string | null;
  completedAt?: Date | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const exportJobSchema = new Schema<ExportJobDocument>(
  {
    childId: {
      type: Schema.Types.ObjectId,
      ref: "Child",
      required: true,
      index: true,
    },
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "completed", "failed"],
      default: "pending",
      index: true,
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    progressStage: {
      type: String,
      default: "Queued for archival compilation",
    },
    totalMemories: {
      type: Number,
      default: 0,
    },
    totalMoments: {
      type: Number,
      default: 0,
    },
    totalMediaFiles: {
      type: Number,
      default: 0,
    },
    zipFileName: {
      type: String,
      required: true,
    },
    r2Key: {
      type: String,
      default: null,
    },
    downloadUrl: {
      type: String,
      default: null,
    },
    fileSizeBytes: {
      type: Number,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to quickly find the latest export for a child
exportJobSchema.index({ childId: 1, createdAt: -1 });

export const ExportJobModel = mongoose.model<ExportJobDocument>(
  "ExportJob",
  exportJobSchema
);

