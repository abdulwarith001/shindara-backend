import { FilterQuery, UpdateQuery } from "mongoose";
import UserModel, { UserDocument, UserInput } from "../model/user.model";
import ChildModel from "../../child/model/child.model";
import { AppError } from "../../../shared/utils/customErrors";
import { deleteMediaByUrl } from "../../media/services/media.service";

export async function createUser(input: UserInput) {
  const existing = await UserModel.findOne({ email: input.email.toLowerCase() });
  if (existing) {
    throw new AppError("An account with this email address already exists.", 409);
  }
  return UserModel.create(input);
}

export async function findUser(query: FilterQuery<UserDocument>) {
  return UserModel.findOne(query).lean();
}

export async function findUserById(id: string) {
  return UserModel.findById(id).select("-password").lean();
}

export async function updateUser(
  query: FilterQuery<UserDocument>,
  update: UpdateQuery<UserDocument> & { childId?: string }
) {
  // If updating avatar, safely purge previous stale avatar from storage
  if (update.avatarUrl !== undefined) {
    const existing = await UserModel.findOne(query).select("avatarUrl").lean();
    if (existing?.avatarUrl && existing.avatarUrl !== update.avatarUrl) {
      await deleteMediaByUrl(existing.avatarUrl);
    }
  }

  const { childId, ...userUpdate } = update as any;

  const updatedUser = await UserModel.findOneAndUpdate(query, userUpdate, {
    new: true,
  })
    .select("-password")
    .lean();

  // If a roleLabel was updated and childId is provided, also sync this user's per-keepsake role
  if (updatedUser && userUpdate.roleLabel && childId) {
    const child = await ChildModel.findById(childId);
    if (child) {
      const uid = String(updatedUser._id);
      const currentMap: Record<string, string> =
        child.memberRoleLabels && typeof child.memberRoleLabels === "object"
          ? { ...child.memberRoleLabels }
          : {};
      currentMap[uid] = String(userUpdate.roleLabel).trim();
      child.memberRoleLabels = currentMap;
      if (String(child.creator) === uid) {
        child.creatorRoleLabel = String(userUpdate.roleLabel).trim();
      } else if (
        child.relationshipType === "partner" ||
        child.relationshipType === "friend"
      ) {
        child.subjectRoleLabel = String(userUpdate.roleLabel).trim();
      }
      child.markModified("memberRoleLabels");
      await child.save();
    }
  }

  return updatedUser;
}

export async function validatePassword({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const user = await UserModel.findOne({ email: email.toLowerCase() });

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isValid = await user.comparePassword(password);

  if (!isValid) {
    throw new AppError("Invalid email or password", 401);
  }

  return user.toJSON();
}

