import bcrypt from "bcrypt";
import mongoose, { Document, Schema } from "mongoose";
import config from "../../../../config/default";

export type UserRoleLabel =
  | "Father"
  | "Mother"
  | "Guardian"
  | "Co-Parent"
  | "Family"
  | "Boyfriend"
  | "Girlfriend"
  | "Husband"
  | "Wife"
  | "Fiancé"
  | "Fiancée"
  | "Partner"
  | "Best Friend"
  | "Close Friend"
  | "Friend"
  | "Author"
  | "Myself"
  | "Archivist"
  | "Daughter"
  | "Son"
  | "Child"
  | string;

export interface UserInput {
  name: string;
  email: string;
  password: string;
  roleLabel: UserRoleLabel;
  avatarUrl?: string;
}

export interface UserDocument extends UserInput, Document {
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },
    roleLabel: {
      type: String,
      trim: true,
      default: "Archivist",
    },
    avatarUrl: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

userSchema.pre<UserDocument>("save", async function (next) {
  if (!this.isModified("password")) {
    return next();
  }

  const salt = await bcrypt.genSalt(config.saltWorkFactor);
  const hash = await bcrypt.hash(this.password, salt);
  this.password = hash;
  return next();
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  const user = this as UserDocument;
  return bcrypt.compare(candidatePassword, user.password).catch(() => false);
};

const UserModel = mongoose.model<UserDocument>("User", userSchema);

export default UserModel;

