import mongoose, { Document, Schema } from "mongoose";
import { UserDocument } from "../../user/model/user.model";

export type RelationshipType =
  | "child"
  | "partner"
  | "friend"
  | "family"
  | "self";

export type ChildGender = "girl" | "boy" | "female" | "male" | "other";

export interface ChildBirthDate {
  year: number;
  monthIndex: number; // 0-indexed (e.g. 0 = January, 6 = July)
  day: number;
  isoDate: string;
}

export interface ChildInput {
  firstName: string;
  relationshipType?: RelationshipType;
  gender: ChildGender;
  subjectRoleLabel?: string | null;
  creatorRoleLabel?: string | null;
  memberRoleLabels?: Record<string, string>;
  birthDate: ChildBirthDate;
  coverVolumeTitle?: string | null;
  avatarUri?: string | null;
  creator: UserDocument["_id"];
  beneficiaryId?: mongoose.Types.ObjectId;
  archivistIds?: mongoose.Types.ObjectId[];
  contributorIds?: mongoose.Types.ObjectId[];
  viewerIds?: mongoose.Types.ObjectId[];
}

export interface ChildDocument extends Document {
  firstName: string;
  relationshipType: RelationshipType;
  gender: ChildGender;
  subjectRoleLabel?: string | null;
  creatorRoleLabel?: string | null;
  memberRoleLabels?: Record<string, string>;
  birthDate: ChildBirthDate;
  coverVolumeTitle?: string | null;
  avatarUri?: string | null;
  creator: mongoose.Types.ObjectId;
  beneficiaryId?: mongoose.Types.ObjectId;
  archivistIds: mongoose.Types.ObjectId[];
  contributorIds: mongoose.Types.ObjectId[];
  viewerIds: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const childSchema = new Schema<ChildDocument>(
  {
    firstName: { type: String, required: true, trim: true },
    relationshipType: {
      type: String,
      enum: ["child", "partner", "friend", "family", "self"],
      required: true,
      default: "child",
    },
    gender: {
      type: String,
      enum: ["girl", "boy", "female", "male", "other"],
      required: true,
      default: "girl",
    },
    subjectRoleLabel: { type: String, trim: true, default: null },
    creatorRoleLabel: { type: String, trim: true, default: null },
    memberRoleLabels: {
      type: Schema.Types.Mixed,
      default: {},
    },
    birthDate: {
      year: { type: Number, required: true },
      monthIndex: { type: Number, required: true, min: 0, max: 11 },
      day: { type: Number, required: true, min: 1, max: 31 },
      isoDate: { type: String, required: true },
    },
    coverVolumeTitle: { type: String, default: null },
    avatarUri: { type: String, default: null },
    creator: { type: Schema.Types.ObjectId, ref: "User", required: true },
    beneficiaryId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    archivistIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    contributorIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    viewerIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  {
    timestamps: true,
  }
);

childSchema.index({ creator: 1 });
childSchema.index({ beneficiaryId: 1 });
childSchema.index({ archivistIds: 1 });
childSchema.index({ contributorIds: 1 });
childSchema.index({ viewerIds: 1 });

const ChildModel = mongoose.model<ChildDocument>("Child", childSchema);

export default ChildModel;

