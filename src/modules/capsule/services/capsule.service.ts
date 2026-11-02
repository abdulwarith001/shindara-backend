import mongoose from "mongoose";
import TimeCapsuleModel, { TimeCapsuleDocument } from "../model/capsule.model";
import ChildModel from "../../child/model/child.model";
import { getArchiveRole } from "../../child/services/child.service";
import { AppError } from "../../../shared/utils/customErrors";
import { CreateCapsuleInput, UpdateCapsuleInput } from "../schema/capsule.schema";

export async function createCapsule(
  childId: string,
  userId: string,
  authorName: string,
  authorRole: string,
  input: CreateCapsuleInput
) {
  const child = await ChildModel.findById(childId);
  if (!child) {
    throw new AppError("Child archive not found", 404);
  }

  const role = getArchiveRole(child, userId);
  if (!role || role === "viewer") {
    throw new AppError(
      "Family viewers cannot seal notes into the vault. Co-parent or contributor access is required.",
      403
    );
  }

  const unlockDate = new Date(input.unlockDate);
  if (isNaN(unlockDate.getTime())) {
    throw new AppError("Invalid unlock date format", 400);
  }

  const capsule = await TimeCapsuleModel.create({
    childId: child._id,
    authorId: new mongoose.Types.ObjectId(userId),
    authorName,
    authorRole,
    title: input.title.trim(),
    milestone: input.milestone.trim(),
    unlockDate,
    content: input.content.trim(),
    mediaUrl: input.mediaUrl || null,
    mediaKey: input.mediaKey || null,
    mediaType: input.mediaType || null,
  });

  return capsule;
}

export async function getCapsulesForChild(childId: string, userId: string) {
  const child = await ChildModel.findById(childId);
  if (!child) {
    throw new AppError("Child archive not found", 404);
  }

  const role = getArchiveRole(child, userId);
  if (!role) {
    throw new AppError("You do not have permission to view this child's vault", 403);
  }

  const capsules = await TimeCapsuleModel.find({ childId: child._id }).sort({
    unlockDate: 1,
    createdAt: -1,
  });

  const now = new Date();

  return capsules.map((cap) => {
    const isLocked = now < cap.unlockDate;
    const isAuthor = String(cap.authorId) === String(userId);

    // Vault Secrecy Rule: If locked and caller is not the author, hide content and media
    const shouldHideContent = isLocked && !isAuthor;

    return {
      _id: cap._id,
      childId: cap.childId,
      authorId: cap.authorId,
      authorName: cap.authorName,
      authorRole: cap.authorRole,
      title: cap.title,
      milestone: cap.milestone,
      unlockDate: cap.unlockDate,
      content: shouldHideContent ? null : cap.content,
      mediaUrl: shouldHideContent ? null : cap.mediaUrl,
      mediaKey: shouldHideContent ? null : cap.mediaKey,
      mediaType: shouldHideContent ? null : cap.mediaType,
      isLocked,
      isAuthor,
      unlockedAt: cap.unlockedAt || (isLocked ? null : cap.unlockDate),
      createdAt: cap.createdAt,
      updatedAt: cap.updatedAt,
    };
  });
}

export async function getCapsuleById(capsuleId: string, userId: string) {
  const capsule = await TimeCapsuleModel.findById(capsuleId);
  if (!capsule) {
    throw new AppError("Time capsule note not found", 404);
  }

  const child = await ChildModel.findById(capsule.childId);
  if (!child) {
    throw new AppError("Associated child archive not found", 404);
  }

  const role = getArchiveRole(child, userId);
  if (!role) {
    throw new AppError("You do not have access to this time capsule note", 403);
  }

  const now = new Date();
  const isLocked = now < capsule.unlockDate;
  const isAuthor = String(capsule.authorId) === String(userId);
  const shouldHideContent = isLocked && !isAuthor;

  return {
    _id: capsule._id,
    childId: capsule.childId,
    authorId: capsule.authorId,
    authorName: capsule.authorName,
    authorRole: capsule.authorRole,
    title: capsule.title,
    milestone: capsule.milestone,
    unlockDate: capsule.unlockDate,
    content: shouldHideContent ? null : capsule.content,
    mediaUrl: shouldHideContent ? null : capsule.mediaUrl,
    mediaKey: shouldHideContent ? null : capsule.mediaKey,
    mediaType: shouldHideContent ? null : capsule.mediaType,
    isLocked,
    isAuthor,
    unlockedAt: capsule.unlockedAt || (isLocked ? null : capsule.unlockDate),
    createdAt: capsule.createdAt,
    updatedAt: capsule.updatedAt,
  };
}

export async function updateCapsule(
  capsuleId: string,
  userId: string,
  input: UpdateCapsuleInput
) {
  const capsule = await TimeCapsuleModel.findById(capsuleId);
  if (!capsule) {
    throw new AppError("Time capsule note not found", 404);
  }

  if (String(capsule.authorId) !== String(userId)) {
    throw new AppError("Only the author who sealed this note can edit it", 403);
  }

  if (input.title !== undefined) capsule.title = input.title.trim();
  if (input.milestone !== undefined) capsule.milestone = input.milestone.trim();
  if (input.unlockDate !== undefined) {
    const d = new Date(input.unlockDate);
    if (isNaN(d.getTime())) throw new AppError("Invalid unlock date format", 400);
    capsule.unlockDate = d;
  }
  if (input.content !== undefined) capsule.content = input.content.trim();
  if (input.mediaUrl !== undefined) capsule.mediaUrl = input.mediaUrl;
  if (input.mediaKey !== undefined) capsule.mediaKey = input.mediaKey;
  if (input.mediaType !== undefined) capsule.mediaType = input.mediaType;

  await capsule.save();
  return capsule;
}

export async function deleteCapsule(capsuleId: string, userId: string) {
  const capsule = await TimeCapsuleModel.findById(capsuleId);
  if (!capsule) {
    throw new AppError("Time capsule note not found", 404);
  }

  const child = await ChildModel.findById(capsule.childId);
  const role = getArchiveRole(child, userId);
  const isAuthor = String(capsule.authorId) === String(userId);
  const isPrivileged = role === "creator" || role === "co_parent";

  if (!isAuthor && !isPrivileged) {
    throw new AppError(
      "You do not have permission to delete this sealed note",
      403
    );
  }

  await capsule.deleteOne();
  return { success: true };
}

