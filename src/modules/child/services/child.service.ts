import mongoose from "mongoose";
import ChildModel, { ChildDocument, ChildInput } from "../model/child.model";
import { AppError } from "../../../shared/utils/customErrors";
import { UpdateChildInput } from "../schema/child.schema";
import { deleteMediaByUrl } from "../../media/services/media.service";

export type ArchiveAccessRole =
  | "creator"
  | "co_parent"
  | "contributor"
  | "viewer"
  | "beneficiary";

/**
 * Determine the user's effective access tier for a specific child archive
 */
export function getArchiveRole(
  child: any,
  userId: string | mongoose.Types.ObjectId
): ArchiveAccessRole | null {
  if (!child || !userId) return null;
  const uid = String(userId);
  const creatorId = child.creator?._id
    ? String(child.creator._id)
    : String(child.creator);

  if (creatorId === uid) return "creator";

  // Check if user is the grown child beneficiary
  const beneficiaryId = child.beneficiaryId?._id
    ? String(child.beneficiaryId._id)
    : String(child.beneficiaryId);
  if (beneficiaryId && beneficiaryId === uid) return "beneficiary";

  const isCoParent = (child.archivistIds || []).some((id: any) => {
    const cid = id?._id ? String(id._id) : String(id);
    return cid === uid;
  });
  if (isCoParent) return "co_parent";

  const isContributor = (child.contributorIds || []).some((id: any) => {
    const cid = id?._id ? String(id._id) : String(id);
    return cid === uid;
  });
  if (isContributor) return "contributor";

  const isViewer = (child.viewerIds || []).some((id: any) => {
    const cid = id?._id ? String(id._id) : String(id);
    return cid === uid;
  });
  if (isViewer) return "viewer";

  return null;
}

export async function createChild(
  input: Omit<ChildInput, "creator" | "archivistIds" | "contributorIds" | "viewerIds">,
  userId: string
) {
  const creatorObjectId = new mongoose.Types.ObjectId(userId);
  return ChildModel.create({
    ...input,
    creator: creatorObjectId,
    archivistIds: [creatorObjectId],
    contributorIds: [],
    viewerIds: [],
  });
}

export async function findUserChildren(userId: string) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const children = await ChildModel.find({
    $or: [
      { creator: userObjectId },
      { beneficiaryId: userObjectId },
      { archivistIds: userObjectId },
      { contributorIds: userObjectId },
      { viewerIds: userObjectId },
    ],
  })
    .populate("beneficiaryId", "name email roleLabel avatarUrl")
    .populate("archivistIds", "name email roleLabel avatarUrl")
    .populate("contributorIds", "name email roleLabel avatarUrl")
    .populate("viewerIds", "name email roleLabel avatarUrl")
    .sort({ createdAt: -1 })
    .lean();

  return children.map((c) => {
    const role = getArchiveRole(c, userId);
    return {
      ...c,
      userAccessRole: role,
      isReadOnly: role === "viewer" || role === "beneficiary",
    };
  });
}

export async function findChildById(childId: string, userId: string) {
  const child = await ChildModel.findById(childId)
    .populate("beneficiaryId", "name email roleLabel avatarUrl")
    .populate("archivistIds", "name email roleLabel avatarUrl")
    .populate("contributorIds", "name email roleLabel avatarUrl")
    .populate("viewerIds", "name email roleLabel avatarUrl")
    .lean();

  if (!child) {
    throw new AppError("Child archive not found", 404);
  }

  const role = getArchiveRole(child, userId);
  if (!role) {
    throw new AppError("You do not have access to this child's archive", 403);
  }

  return {
    ...child,
    userAccessRole: role,
    isReadOnly: role === "viewer" || role === "beneficiary",
  };
}

export async function updateChild(
  childId: string,
  userId: string,
  update: UpdateChildInput
) {
  const child = await ChildModel.findById(childId);
  if (!child) {
    throw new AppError("Child archive not found", 404);
  }

  const role = getArchiveRole(child, userId);
  if (role !== "creator" && role !== "co_parent") {
    throw new AppError(
      "Only co-parents and the archive creator can modify child archive settings",
      403
    );
  }

  if (update.firstName !== undefined) child.firstName = update.firstName;
  if (update.relationshipType !== undefined)
    child.relationshipType = update.relationshipType;
  if (update.gender !== undefined) child.gender = update.gender;
  if (update.birthDate !== undefined) child.birthDate = update.birthDate;
  if (update.coverVolumeTitle !== undefined)
    child.coverVolumeTitle = update.coverVolumeTitle;
  if (update.avatarUri !== undefined) {
    if (child.avatarUri && child.avatarUri !== update.avatarUri) {
      await deleteMediaByUrl(child.avatarUri);
    }
    child.avatarUri = update.avatarUri;
  }

  await child.save();
  return {
    ...child.toJSON(),
    userAccessRole: role,
    isReadOnly: false,
  };
}

export async function deleteChild(childId: string, userId: string) {
  const child = await ChildModel.findById(childId);
  if (!child) {
    throw new AppError("Child archive not found", 404);
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  if (!child.creator.equals(userObjectId)) {
    throw new AppError("Only the archive creator can delete a child profile", 403);
  }

  if (child.avatarUri) {
    await deleteMediaByUrl(child.avatarUri);
  }

  await ChildModel.findByIdAndDelete(childId);
  return true;
}

export async function addMemberToChild(
  childId: string | mongoose.Types.ObjectId,
  userId: string | mongoose.Types.ObjectId,
  role: "co_parent" | "contributor" | "viewer" | "beneficiary" = "co_parent"
): Promise<void> {
  const childObjectId =
    typeof childId === "string" ? new mongoose.Types.ObjectId(childId) : childId;
  const userObjectId =
    typeof userId === "string" ? new mongoose.Types.ObjectId(userId) : userId;

  if (role === "beneficiary") {
    await ChildModel.findByIdAndUpdate(childObjectId, {
      $set: { beneficiaryId: userObjectId },
      $addToSet: { viewerIds: userObjectId },
    });
    return;
  }

  const targetField =
    role === "viewer"
      ? "viewerIds"
      : role === "contributor"
      ? "contributorIds"
      : "archivistIds";

  await ChildModel.findByIdAndUpdate(childObjectId, {
    $addToSet: { [targetField]: userObjectId },
  });
}

export async function addArchivistToChild(
  childId: string | mongoose.Types.ObjectId,
  userId: string | mongoose.Types.ObjectId
): Promise<void> {
  return addMemberToChild(childId, userId, "co_parent");
}
