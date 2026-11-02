import mongoose, { Document, Schema } from "mongoose";

export interface TimeCapsuleInput {
  childId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  authorName: string;
  authorRole: string;
  title: string;
  milestone: string;
  unlockDate: Date;
  content: string;
  mediaUrl?: string | null;
  mediaKey?: string | null;
  mediaType?: "image" | "audio" | null;
}

export interface TimeCapsuleDocument extends TimeCapsuleInput, Document {
  isLocked: boolean;
  unlockedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const timeCapsuleSchema = new Schema<TimeCapsuleDocument>(
  {
    childId: {
      type: Schema.Types.ObjectId,
      ref: "Child",
      required: true,
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    authorRole: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    milestone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    unlockDate: {
      type: Date,
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 10000,
    },
    mediaUrl: {
      type: String,
      default: null,
    },
    mediaKey: {
      type: String,
      default: null,
    },
    mediaType: {
      type: String,
      enum: ["image", "audio", null],
      default: null,
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

timeCapsuleSchema.virtual("isLocked").get(function (this: TimeCapsuleDocument) {
  return new Date() < this.unlockDate;
});

timeCapsuleSchema.set("toJSON", { virtuals: true });
timeCapsuleSchema.set("toObject", { virtuals: true });

const TimeCapsuleModel = mongoose.model<TimeCapsuleDocument>(
  "TimeCapsule",
  timeCapsuleSchema
);

export { TimeCapsuleModel };
export default TimeCapsuleModel;

