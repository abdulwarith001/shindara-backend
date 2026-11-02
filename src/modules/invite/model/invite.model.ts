import mongoose, { Document, Schema } from "mongoose";
import { UserDocument } from "../../user/model/user.model";

export interface InviteDocument extends Document {
  code: string;
  inviter: UserDocument["_id"];
  inviterName: string;
  inviterRole: string;
  childIds: mongoose.Types.ObjectId[];
  childName: string;
  childBirthYear: number;
  role: "Co-Parent" | "Family" | "Contributor" | "Viewer" | "Beneficiary";
  status: "pending" | "claimed" | "declined" | "expired";
  claimedBy?: UserDocument["_id"];
  claimedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const inviteSchema = new Schema<InviteDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    inviter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    inviterName: { type: String, required: true },
    inviterRole: { type: String, required: true, default: "Father" },
    childIds: [{ type: Schema.Types.ObjectId, ref: "Child" }],
    childName: { type: String, required: true, default: "Child" },
    childBirthYear: { type: Number, required: true, default: 2026 },
    role: {
      type: String,
      enum: ["Co-Parent", "Family", "Contributor", "Viewer", "Beneficiary"],
      default: "Co-Parent",
    },
    status: {
      type: String,
      enum: ["pending", "claimed", "declined", "expired"],
      default: "pending",
    },
    claimedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    claimedAt: { type: Date, default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
    },
  },
  {
    timestamps: true,
  }
);

inviteSchema.index({ status: 1 });

const InviteModel = mongoose.model<InviteDocument>("Invite", inviteSchema);

export default InviteModel;

