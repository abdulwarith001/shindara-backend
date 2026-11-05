import mongoose from "mongoose";
import InviteModel from "../model/invite.model";
import UserModel from "../../user/model/user.model";
import ChildModel from "../../child/model/child.model";
import { createSession } from "../../session/services/session.services";
import { generateSessionTokens } from "../../../shared/utils/jwt.utils";
import { AppError } from "../../../shared/utils/customErrors";
import {
  ClaimNewUserInviteInput,
  GenerateInviteInput,
} from "../schema/invite.schema";
import {
  addArchivistToChild,
  addMemberToChild,
  formatKeepsakeForViewer,
  inferDefaultSubjectRole,
  resolveKeepsakeRoleContext,
} from "../../child/services/child.service";

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const segment1 = Array.from({ length: 4 }, () =>
    chars.charAt(Math.floor(Math.random() * chars.length))
  ).join("");
  const segment2 = Array.from({ length: 4 }, () =>
    chars.charAt(Math.floor(Math.random() * chars.length))
  ).join("");
  return `SHIN-${segment1}-${segment2}`;
}

export async function createInvite(
  inviterId: string,
  inviterName: string,
  inviterRole: string,
  input: GenerateInviteInput
) {
  const childObjectIds = input.childIds.map(
    (id) => new mongoose.Types.ObjectId(id)
  );

  // Strictly enforce: Inviter must be either creator or co-parent (in archivistIds) for all specified children
  const children = await ChildModel.find({ _id: { $in: childObjectIds } });
  if (children.length !== childObjectIds.length) {
    throw new AppError("One or more selected children could not be found.", 404);
  }

  const inviterObjectId = new mongoose.Types.ObjectId(inviterId);
  for (const child of children) {
    const isCreator =
      child.creator?.equals?.(inviterObjectId) || String(child.creator) === inviterId;
    const isArchivist = child.archivistIds?.some(
      (id) => (id.equals && id.equals(inviterObjectId)) || String(id) === inviterId
    );

    if (!isCreator && !isArchivist) {
      throw new AppError(
        `You do not have permission to invite co-parents to ${child.firstName}’s archive. You can only invite to children you created or co-parent.`,
        403
      );
    }
  }

  let code = generateInviteCode();
  let exists = await InviteModel.findOne({ code });

  // Retry up to 3 times in case of code collision
  let attempts = 0;
  while (exists && attempts < 3) {
    code = generateInviteCode();
    exists = await InviteModel.findOne({ code });
    attempts++;
  }

  const firstChild = children[0];
  let resolvedInviterRole = inviterRole;
  if (firstChild) {
    const ctx = resolveKeepsakeRoleContext(firstChild);
    resolvedInviterRole =
      ctx.memberRoleLabels[String(inviterId)] ||
      ctx.creatorRoleLabel ||
      inviterRole;
  }

  const invite = await InviteModel.create({
    code,
    inviter: inviterObjectId,
    inviterName,
    inviterRole: resolvedInviterRole,
    childIds: childObjectIds,
    childName: input.childName,
    childBirthYear: input.childBirthYear || 2026,
    role: input.role,
    status: "pending",
  });

  return invite.toJSON();
}

export async function lookupInviteByCode(code: string) {
  const invite = await InviteModel.findOne({ code: code.toUpperCase() }).lean();

  if (!invite) {
    throw new AppError("Invitation not found. Please verify the link or code.", 404);
  }

  if (invite.status !== "pending") {
    throw new AppError(
      `This invitation has already been ${invite.status}.`,
      410
    );
  }

  if (invite.expiresAt && new Date() > new Date(invite.expiresAt)) {
    throw new AppError("This invitation link has expired.", 410);
  }

  let relationshipType: string = "child";
  let targetGender: string = "girl";
  let suggestedRoleLabel: string = "Mother";
  let contextualInviterRole: string = invite.inviterRole || "Father";

  if (invite.childIds && invite.childIds.length > 0) {
    const firstChild = await ChildModel.findById(invite.childIds[0])
      .populate("creator", "name email roleLabel avatarUrl")
      .lean();
    if (firstChild) {
      relationshipType = firstChild.relationshipType || "child";
      targetGender = firstChild.gender || "girl";
      const ctx = resolveKeepsakeRoleContext(firstChild);
      const inviterIdStr = invite.inviter ? String(invite.inviter) : ctx.creatorId;
      contextualInviterRole =
        ctx.memberRoleLabels[inviterIdStr] ||
        ctx.creatorRoleLabel ||
        invite.inviterRole;

      if (relationshipType === "partner" || relationshipType === "friend") {
        suggestedRoleLabel =
          ctx.subjectRoleLabel ||
          inferDefaultSubjectRole(
            relationshipType,
            targetGender,
            firstChild.subjectRoleLabel
          );
      } else {
        if (invite.role === "Beneficiary") {
          suggestedRoleLabel =
            targetGender === "girl" || targetGender === "female"
              ? "Daughter"
              : targetGender === "boy" || targetGender === "male"
              ? "Son"
              : "Child";
        } else {
          suggestedRoleLabel =
            contextualInviterRole === "Father" ? "Mother" : "Father";
        }
      }
    }
  }

  return {
    code: invite.code,
    inviterName: invite.inviterName,
    inviterRole: contextualInviterRole,
    childName: invite.childName,
    childBirthYear: invite.childBirthYear,
    role: invite.role,
    relationshipType,
    targetGender,
    suggestedRoleLabel,
    status: invite.status,
    expiresAt: invite.expiresAt,
  };
}

export async function claimInviteForExistingUser(
  code: string,
  userId: string,
  roleLabel?: string
) {
  const existingInvite = await InviteModel.findOne({
    code: code.toUpperCase(),
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (!existingInvite) {
    throw new AppError(
      "Unable to claim invitation. It may be invalid, expired, or already claimed.",
      400
    );
  }

  // Guard: Inviter cannot accept their own invite
  if (existingInvite.inviter && String(existingInvite.inviter) === String(userId)) {
    throw new AppError(
      "You cannot accept an invitation you created yourself. Share this link with your loved one instead.",
      400
    );
  }

  existingInvite.status = "claimed";
  existingInvite.claimedBy = new mongoose.Types.ObjectId(userId);
  existingInvite.claimedAt = new Date();
  await existingInvite.save();

  // Determine membership access role
  const targetRole: "co_parent" | "contributor" | "viewer" | "beneficiary" =
    existingInvite.role === "Co-Parent"
      ? "co_parent"
      : existingInvite.role === "Beneficiary"
      ? "beneficiary"
      : existingInvite.role === "Contributor"
      ? "contributor"
      : "viewer";

  // Grant access to all associated children
  let claimedChild = null;
  if (existingInvite.childIds && existingInvite.childIds.length > 0) {
    for (const childId of existingInvite.childIds) {
      await addMemberToChild(childId, userId, targetRole, roleLabel);
    }
    const rawChild = await ChildModel.findById(existingInvite.childIds[0])
      .populate("creator", "name email roleLabel avatarUrl")
      .populate("beneficiaryId", "name email roleLabel avatarUrl")
      .populate("archivistIds", "name email roleLabel avatarUrl")
      .populate("contributorIds", "name email roleLabel avatarUrl")
      .populate("viewerIds", "name email roleLabel avatarUrl")
      .lean();
    if (rawChild) {
      claimedChild = formatKeepsakeForViewer(rawChild, userId);
    }
  }

  return { invite: existingInvite.toJSON(), child: claimedChild };
}

export async function claimInviteForNewUser(
  input: ClaimNewUserInviteInput,
  userAgent: string = ""
) {
  const invite = await InviteModel.findOne({
    code: input.code.toUpperCase(),
    status: "pending",
    expiresAt: { $gt: new Date() },
  });

  if (!invite) {
    throw new AppError(
      "Unable to claim invitation. It may be invalid, expired, or already claimed.",
      400
    );
  }

  // Check if an account already exists with this email
  const existingUser = await UserModel.findOne({
    email: input.email.toLowerCase(),
  });
  if (existingUser) {
    throw new AppError(
      "An account with this email address already exists. Please sign in to accept.",
      409
    );
  }

  // Create new Co-Archivist User
  const newUser = await UserModel.create({
    name: input.name,
    email: input.email.toLowerCase(),
    password: input.password,
    roleLabel: input.roleLabel || "Mother",
  });

  // Mark invite claimed atomically
  invite.status = "claimed";
  invite.claimedBy = newUser._id as mongoose.Types.ObjectId;
  invite.claimedAt = new Date();
  await invite.save();

  // Determine membership access role
  const targetRole: "co_parent" | "contributor" | "viewer" | "beneficiary" =
    invite.role === "Co-Parent"
      ? "co_parent"
      : invite.role === "Beneficiary"
      ? "beneficiary"
      : invite.role === "Contributor"
      ? "contributor"
      : "viewer";

  // Grant access to all associated children
  let claimedChild = null;
  if (invite.childIds && invite.childIds.length > 0) {
    for (const childId of invite.childIds) {
      await addMemberToChild(
        childId,
        newUser._id,
        targetRole,
        input.roleLabel
      );
    }
    const rawChild = await ChildModel.findById(invite.childIds[0])
      .populate("creator", "name email roleLabel avatarUrl")
      .populate("beneficiaryId", "name email roleLabel avatarUrl")
      .populate("archivistIds", "name email roleLabel avatarUrl")
      .populate("contributorIds", "name email roleLabel avatarUrl")
      .populate("viewerIds", "name email roleLabel avatarUrl")
      .lean();
    if (rawChild) {
      claimedChild = formatKeepsakeForViewer(rawChild, String(newUser._id));
    }
  }

  // Create session and tokens
  const session = await createSession(
    String(newUser._id),
    userAgent,
    "ios"
  );

  const { accessToken, refreshToken } = await generateSessionTokens(
    {
      _id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      roleLabel: newUser.roleLabel,
      avatarUrl: newUser.avatarUrl,
    },
    session._id
  );

  return {
    user: {
      _id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      roleLabel: newUser.roleLabel,
      avatarUrl: newUser.avatarUrl,
    },
    invite: {
      code: invite.code,
      childName: invite.childName,
      role: invite.role,
    },
    child: claimedChild,
    accessToken,
    refreshToken,
  };
}

export async function declineInvite(code: string, userId?: string) {
  const existingInvite = await InviteModel.findOne({
    code: code.toUpperCase(),
    status: "pending",
  });

  if (!existingInvite) {
    throw new AppError("Invitation not found or cannot be declined.", 404);
  }

  // Guard: Inviter cannot decline their own invite
  if (userId && existingInvite.inviter && String(existingInvite.inviter) === String(userId)) {
    throw new AppError(
      "You cannot decline an invitation you created yourself. Revoke it from Co-Parents & Family settings instead.",
      400
    );
  }

  existingInvite.status = "declined";
  await existingInvite.save();

  return {
    code: existingInvite.code,
    childName: existingInvite.childName,
    status: existingInvite.status,
  };
}

export async function findPendingInvitesByInviter(inviterId: string) {
  const inviterObjectId = new mongoose.Types.ObjectId(inviterId);
  return InviteModel.find({
    inviter: inviterObjectId,
    status: "pending",
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();
}

export async function cancelInvite(code: string, userId: string) {
  const inviterObjectId = new mongoose.Types.ObjectId(userId);
  const invite = await InviteModel.findOneAndUpdate(
    {
      code: code.toUpperCase(),
      inviter: inviterObjectId,
      status: "pending",
    },
    {
      status: "expired",
    },
    { new: true }
  ).lean();

  if (!invite) {
    throw new AppError("Invitation not found or cannot be cancelled.", 404);
  }

  return invite;
}

