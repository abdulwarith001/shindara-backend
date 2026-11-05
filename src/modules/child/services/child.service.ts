import mongoose from "mongoose";
import ChildModel, {
  ChildDocument,
  ChildGender,
  ChildInput,
} from "../model/child.model";
import UserModel from "../../user/model/user.model";
import { AppError } from "../../../shared/utils/customErrors";
import { UpdateChildInput } from "../schema/child.schema";
import { deleteMediaByUrl } from "../../media/services/media.service";

export type ArchiveAccessRole =
  | "creator"
  | "co_parent"
  | "contributor"
  | "viewer"
  | "beneficiary";

const PARTNER_ROLES = new Set([
  "Boyfriend",
  "Girlfriend",
  "Husband",
  "Wife",
  "Fiancé",
  "Fiancée",
  "Partner",
]);

const FRIEND_ROLES = new Set(["Best Friend", "Close Friend", "Friend"]);
const CHILD_PARENT_ROLES = new Set([
  "Father",
  "Mother",
  "Guardian",
  "Co-Parent",
  "Family",
]);

export function getReciprocalPartnerRole(
  subjectRole?: string | null,
  subjectGender?: string | null
): string {
  const normalized = (subjectRole || "").trim();
  switch (normalized) {
    case "Girlfriend":
      return "Boyfriend";
    case "Boyfriend":
      return "Girlfriend";
    case "Wife":
      return "Husband";
    case "Husband":
      return "Wife";
    case "Fiancée":
      return "Fiancé";
    case "Fiancé":
      return "Fiancée";
    case "Partner":
      return "Partner";
    default:
      if (subjectGender === "girl" || subjectGender === "female") {
        return "Boyfriend";
      }
      if (subjectGender === "boy" || subjectGender === "male") {
        return "Girlfriend";
      }
      return "Partner";
  }
}

export function inferGenderFromRole(
  roleLabel?: string | null,
  fallbackGender: ChildGender = "girl"
): ChildGender {
  const normalized = (roleLabel || "").trim();
  if (
    normalized === "Girlfriend" ||
    normalized === "Wife" ||
    normalized === "Fiancée" ||
    normalized === "Mother" ||
    normalized === "Daughter"
  ) {
    return "girl";
  }
  if (
    normalized === "Boyfriend" ||
    normalized === "Husband" ||
    normalized === "Fiancé" ||
    normalized === "Father" ||
    normalized === "Son"
  ) {
    return "boy";
  }
  if (normalized === "Partner") {
    return "other";
  }
  return fallbackGender;
}

export function inferDefaultSubjectRole(
  relationshipType?: string | null,
  gender?: string | null,
  explicitSubjectRole?: string | null
): string {
  if (explicitSubjectRole && explicitSubjectRole.trim()) {
    return explicitSubjectRole.trim();
  }
  const rel = relationshipType || "child";
  if (rel === "partner") {
    if (gender === "girl" || gender === "female") return "Girlfriend";
    if (gender === "boy" || gender === "male") return "Boyfriend";
    return "Partner";
  }
  if (rel === "friend") {
    return "Best Friend";
  }
  if (rel === "self") {
    return "Myself";
  }
  if (gender === "girl" || gender === "female") return "Daughter";
  if (gender === "boy" || gender === "male") return "Son";
  return "Child";
}

/**
 * Resolve every member's contextual role in a keepsake + subject & creator roles
 */
export function resolveKeepsakeRoleContext(child: any): {
  creatorId: string;
  creatorObj: any;
  joinedCounterpart: any;
  subjectRoleLabel: string;
  creatorRoleLabel: string;
  memberRoleLabels: Record<string, string>;
} {
  const creatorObj =
    child.creator && typeof child.creator === "object" && child.creator._id
      ? child.creator
      : null;
  const creatorId = creatorObj
    ? String(creatorObj._id)
    : String(child.creator || "");

  const rel = child.relationshipType || "child";
  const rawMap: Record<string, string> =
    child.memberRoleLabels && typeof child.memberRoleLabels === "object"
      ? { ...child.memberRoleLabels }
      : {};

  // Find first non-creator co-archivist or contributor (the joined partner/friend/co-parent)
  const allCollaborators = [
    ...(Array.isArray(child.archivistIds) ? child.archivistIds : []),
    ...(Array.isArray(child.contributorIds) ? child.contributorIds : []),
  ];
  const joinedCounterpart =
    allCollaborators.find((m: any) => {
      const mid = m?._id ? String(m._id) : String(m);
      return mid && mid !== creatorId;
    }) || null;
  const joinedCounterpartId = joinedCounterpart?._id
    ? String(joinedCounterpart._id)
    : joinedCounterpart
    ? String(joinedCounterpart)
    : "";

  let subjectRoleLabel = inferDefaultSubjectRole(
    rel,
    child.gender,
    child.subjectRoleLabel
  );

  // If a partner/friend joined and set a specific role in memberRoleLabels, reflect it
  if (
    (rel === "partner" || rel === "friend") &&
    joinedCounterpartId &&
    rawMap[joinedCounterpartId]
  ) {
    subjectRoleLabel = rawMap[joinedCounterpartId];
  } else if (
    rel === "partner" &&
    !child.subjectRoleLabel &&
    joinedCounterpart?.roleLabel &&
    PARTNER_ROLES.has(joinedCounterpart.roleLabel)
  ) {
    subjectRoleLabel = joinedCounterpart.roleLabel;
  } else if (
    rel === "friend" &&
    !child.subjectRoleLabel &&
    joinedCounterpart?.roleLabel &&
    FRIEND_ROLES.has(joinedCounterpart.roleLabel)
  ) {
    subjectRoleLabel = joinedCounterpart.roleLabel;
  }

  let creatorRoleLabel =
    rawMap[creatorId] || (child.creatorRoleLabel || "").trim();

  if (!creatorRoleLabel) {
    if (rel === "partner") {
      if (
        creatorObj?.roleLabel &&
        PARTNER_ROLES.has(creatorObj.roleLabel) &&
        creatorObj.roleLabel !== "Partner"
      ) {
        creatorRoleLabel = creatorObj.roleLabel;
      } else {
        creatorRoleLabel = getReciprocalPartnerRole(
          subjectRoleLabel,
          child.gender
        );
      }
    } else if (rel === "friend") {
      creatorRoleLabel =
        creatorObj?.roleLabel && FRIEND_ROLES.has(creatorObj.roleLabel)
          ? creatorObj.roleLabel
          : "Best Friend";
    } else if (rel === "self") {
      creatorRoleLabel = "Author";
    } else {
      creatorRoleLabel =
        creatorObj?.roleLabel && CHILD_PARENT_ROLES.has(creatorObj.roleLabel)
          ? creatorObj.roleLabel
          : "Father";
    }
  }

  if (creatorId) {
    rawMap[creatorId] = creatorRoleLabel;
  }
  if (joinedCounterpartId && !rawMap[joinedCounterpartId]) {
    if (rel === "partner" || rel === "friend") {
      rawMap[joinedCounterpartId] = subjectRoleLabel;
    } else if (
      joinedCounterpart?.roleLabel &&
      CHILD_PARENT_ROLES.has(joinedCounterpart.roleLabel)
    ) {
      rawMap[joinedCounterpartId] = joinedCounterpart.roleLabel;
    } else {
      rawMap[joinedCounterpartId] =
        creatorRoleLabel === "Father" ? "Mother" : "Father";
    }
  }

  return {
    creatorId,
    creatorObj,
    joinedCounterpart,
    subjectRoleLabel,
    creatorRoleLabel,
    memberRoleLabels: rawMap,
  };
}

/**
 * Format a keepsake document for a specific viewer so Partner & Friend keepsakes
 * dynamically flip name, photo, gender, and role badge between the two people.
 */
export function formatKeepsakeForViewer(child: any, viewerUserId: string) {
  const uid = String(viewerUserId);
  const role = getArchiveRole(child, uid);
  const rel = child.relationshipType || "child";

  const {
    creatorId,
    creatorObj,
    joinedCounterpart,
    subjectRoleLabel,
    creatorRoleLabel,
    memberRoleLabels,
  } = resolveKeepsakeRoleContext(child);

  // Enrich populated member arrays so every member carries their contextual role in THIS keepsake
  const enrichMemberList = (list: any[]) => {
    if (!Array.isArray(list)) return list;
    return list.map((m: any) => {
      if (!m || typeof m !== "object" || !m._id) return m;
      const mid = String(m._id);
      const contextualRole = memberRoleLabels[mid] || m.roleLabel;
      return {
        ...m,
        roleLabel: contextualRole,
      };
    });
  };

  let displayFirstName = child.firstName;
  let displayAvatarUri = child.avatarUri || null;
  let displayGender: ChildGender = child.gender;
  let displaySubjectRoleLabel = subjectRoleLabel;
  let viewerRoleLabel =
    memberRoleLabels[uid] ||
    (uid === creatorId ? creatorRoleLabel : subjectRoleLabel);

  if (rel === "partner" || rel === "friend") {
    const isViewerCreator = uid === creatorId;
    if (isViewerCreator) {
      // Creator views their partner/friend
      const counterpartObj =
        joinedCounterpart &&
        typeof joinedCounterpart === "object" &&
        joinedCounterpart._id
          ? joinedCounterpart
          : null;
      const counterpartId = counterpartObj ? String(counterpartObj._id) : "";

      displayFirstName = counterpartObj?.name || child.firstName;
      displayAvatarUri =
        child.avatarUri || counterpartObj?.avatarUrl || null;
      displaySubjectRoleLabel =
        (counterpartId && memberRoleLabels[counterpartId]) || subjectRoleLabel;
      displayGender = inferGenderFromRole(
        displaySubjectRoleLabel,
        child.gender
      );
      viewerRoleLabel = memberRoleLabels[uid] || creatorRoleLabel;
    } else {
      // Invited Partner / Friend views the Creator!
      displayFirstName = creatorObj?.name || child.firstName;
      displayAvatarUri = creatorObj?.avatarUrl || child.avatarUri || null;
      displaySubjectRoleLabel =
        memberRoleLabels[creatorId] || creatorRoleLabel;
      const oppositeFallback: ChildGender =
        child.gender === "girl" || child.gender === "female"
          ? "boy"
          : child.gender === "boy" || child.gender === "male"
          ? "girl"
          : "other";
      displayGender = inferGenderFromRole(
        displaySubjectRoleLabel,
        oppositeFallback
      );
      viewerRoleLabel = memberRoleLabels[uid] || subjectRoleLabel;
    }
  } else if (rel === "self") {
    displaySubjectRoleLabel = "Myself";
    viewerRoleLabel = memberRoleLabels[uid] || "Author";
  }

  return {
    ...child,
    firstName: displayFirstName,
    originalFirstName: child.firstName,
    gender: displayGender,
    avatarUri: displayAvatarUri,
    subjectRoleLabel: displaySubjectRoleLabel,
    creatorRoleLabel,
    viewerRoleLabel,
    memberRoleLabels,
    archivistIds: enrichMemberList(child.archivistIds),
    contributorIds: enrichMemberList(child.contributorIds),
    viewerIds: enrichMemberList(child.viewerIds),
    userAccessRole: role,
    isReadOnly: role === "viewer" || role === "beneficiary",
  };
}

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
  input: Omit<
    ChildInput,
    "creator" | "archivistIds" | "contributorIds" | "viewerIds"
  >,
  userId: string
) {
  const creatorObjectId = new mongoose.Types.ObjectId(userId);
  const creatorUser = await UserModel.findById(userId).lean();
  const rel = input.relationshipType || "child";

  const resolvedSubjectRole = inferDefaultSubjectRole(
    rel,
    input.gender,
    input.subjectRoleLabel
  );

  let resolvedCreatorRole = (input.creatorRoleLabel || "").trim();
  if (!resolvedCreatorRole) {
    if (rel === "partner") {
      resolvedCreatorRole = getReciprocalPartnerRole(
        resolvedSubjectRole,
        input.gender
      );
    } else if (rel === "friend") {
      resolvedCreatorRole = "Best Friend";
    } else if (rel === "self") {
      resolvedCreatorRole = "Author";
    } else {
      resolvedCreatorRole =
        creatorUser?.roleLabel &&
        CHILD_PARENT_ROLES.has(String(creatorUser.roleLabel))
          ? String(creatorUser.roleLabel)
          : "Father";
    }
  }

  const memberRoleLabels: Record<string, string> = {
    [String(userId)]: resolvedCreatorRole,
  };

  const created = await ChildModel.create({
    ...input,
    subjectRoleLabel: resolvedSubjectRole,
    creatorRoleLabel: resolvedCreatorRole,
    memberRoleLabels,
    creator: creatorObjectId,
    archivistIds: [creatorObjectId],
    contributorIds: [],
    viewerIds: [],
  });

  // Also sync creator's global roleLabel if it was a generic placeholder
  if (
    creatorUser &&
    (!creatorUser.roleLabel ||
      creatorUser.roleLabel === "Archivist" ||
      creatorUser.roleLabel === "Co-Parent" ||
      creatorUser.roleLabel === "Partner")
  ) {
    await UserModel.findByIdAndUpdate(userId, {
      roleLabel: resolvedCreatorRole,
    });
  }

  const populated = await ChildModel.findById(created._id)
    .populate("creator", "name email roleLabel avatarUrl")
    .populate("beneficiaryId", "name email roleLabel avatarUrl")
    .populate("archivistIds", "name email roleLabel avatarUrl")
    .populate("contributorIds", "name email roleLabel avatarUrl")
    .populate("viewerIds", "name email roleLabel avatarUrl")
    .lean();

  return formatKeepsakeForViewer(populated || created.toJSON(), userId);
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
    .populate("creator", "name email roleLabel avatarUrl")
    .populate("beneficiaryId", "name email roleLabel avatarUrl")
    .populate("archivistIds", "name email roleLabel avatarUrl")
    .populate("contributorIds", "name email roleLabel avatarUrl")
    .populate("viewerIds", "name email roleLabel avatarUrl")
    .sort({ createdAt: -1 })
    .lean();

  return children.map((c) => formatKeepsakeForViewer(c, userId));
}

export async function findChildById(childId: string, userId: string) {
  const child = await ChildModel.findById(childId)
    .populate("creator", "name email roleLabel avatarUrl")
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

  return formatKeepsakeForViewer(child, userId);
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

  const isCreator = String(child.creator) === String(userId);
  const currentMap: Record<string, string> =
    child.memberRoleLabels && typeof child.memberRoleLabels === "object"
      ? { ...child.memberRoleLabels }
      : {};

  if (update.firstName !== undefined) {
    if (
      (child.relationshipType === "partner" ||
        child.relationshipType === "friend") &&
      !isCreator
    ) {
      // If the joined partner edits the counterpart's name, update creator's name or keepsake name safely
      await UserModel.findByIdAndUpdate(child.creator, {
        name: update.firstName,
      });
    } else {
      child.firstName = update.firstName;
    }
  }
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

  // Handle subjectRoleLabel & viewerRoleLabel updates
  if (update.subjectRoleLabel !== undefined && update.subjectRoleLabel) {
    const cleanSubjectRole = update.subjectRoleLabel.trim();
    if (isCreator) {
      child.subjectRoleLabel = cleanSubjectRole;
      child.gender = inferGenderFromRole(cleanSubjectRole, child.gender);
      // If a partner/friend has joined, also update their role in memberRoleLabels
      const counterpartId = (child.archivistIds || [])
        .map((id) => String(id))
        .find((id) => id !== String(child.creator));
      if (counterpartId) {
        currentMap[counterpartId] = cleanSubjectRole;
      }
      // If creator hasn't explicitly set a custom viewerRoleLabel in this request and is on a partner keepsake, update reciprocal
      if (
        !update.viewerRoleLabel &&
        !update.creatorRoleLabel &&
        (child.relationshipType === "partner" ||
          update.relationshipType === "partner")
      ) {
        const reciprocal = getReciprocalPartnerRole(
          cleanSubjectRole,
          child.gender
        );
        child.creatorRoleLabel = reciprocal;
        currentMap[String(child.creator)] = reciprocal;
      }
    } else {
      // Joined partner is updating how they view the creator's role
      child.creatorRoleLabel = cleanSubjectRole;
      currentMap[String(child.creator)] = cleanSubjectRole;
    }
  }

  if (update.creatorRoleLabel !== undefined && update.creatorRoleLabel) {
    child.creatorRoleLabel = update.creatorRoleLabel.trim();
    currentMap[String(child.creator)] = update.creatorRoleLabel.trim();
  }

  if (update.viewerRoleLabel !== undefined && update.viewerRoleLabel) {
    const cleanViewerRole = update.viewerRoleLabel.trim();
    currentMap[String(userId)] = cleanViewerRole;
    if (isCreator) {
      child.creatorRoleLabel = cleanViewerRole;
    } else if (
      child.relationshipType === "partner" ||
      child.relationshipType === "friend"
    ) {
      child.subjectRoleLabel = cleanViewerRole;
    }
  }

  child.memberRoleLabels = currentMap;
  child.markModified("memberRoleLabels");

  await child.save();

  const populated = await ChildModel.findById(child._id)
    .populate("creator", "name email roleLabel avatarUrl")
    .populate("beneficiaryId", "name email roleLabel avatarUrl")
    .populate("archivistIds", "name email roleLabel avatarUrl")
    .populate("contributorIds", "name email roleLabel avatarUrl")
    .populate("viewerIds", "name email roleLabel avatarUrl")
    .lean();

  return formatKeepsakeForViewer(populated || child.toJSON(), userId);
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
  role: "co_parent" | "contributor" | "viewer" | "beneficiary" = "co_parent",
  memberRoleLabel?: string
): Promise<void> {
  const childObjectId =
    typeof childId === "string" ? new mongoose.Types.ObjectId(childId) : childId;
  const userObjectId =
    typeof userId === "string" ? new mongoose.Types.ObjectId(userId) : userId;

  const childDoc = await ChildModel.findById(childObjectId);
  const currentMap: Record<string, string> =
    childDoc?.memberRoleLabels && typeof childDoc.memberRoleLabels === "object"
      ? { ...childDoc.memberRoleLabels }
      : {};

  if (childDoc) {
    const uid = String(userObjectId);
    const rel = childDoc.relationshipType || "child";
    const defaultSubjectRole = inferDefaultSubjectRole(
      rel,
      childDoc.gender,
      childDoc.subjectRoleLabel
    );
    const chosenRole =
      memberRoleLabel && memberRoleLabel.trim()
        ? memberRoleLabel.trim()
        : rel === "partner" || rel === "friend"
        ? defaultSubjectRole
        : undefined;

    if (chosenRole) {
      currentMap[uid] = chosenRole;
      if (rel === "partner" || rel === "friend") {
        childDoc.subjectRoleLabel = chosenRole;
      }
    }
    // Ensure creator also has their reciprocal role recorded
    const creatorId = String(childDoc.creator);
    if (!currentMap[creatorId]) {
      const creatorRole =
        childDoc.creatorRoleLabel ||
        (rel === "partner"
          ? getReciprocalPartnerRole(
              chosenRole || defaultSubjectRole,
              childDoc.gender
            )
          : rel === "friend"
          ? "Best Friend"
          : "Father");
      currentMap[creatorId] = creatorRole;
      childDoc.creatorRoleLabel = creatorRole;
    }
  }

  if (role === "beneficiary") {
    await ChildModel.findByIdAndUpdate(childObjectId, {
      $set: {
        beneficiaryId: userObjectId,
        memberRoleLabels: currentMap,
      },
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
    $set: {
      memberRoleLabels: currentMap,
      ...(childDoc?.subjectRoleLabel
        ? { subjectRoleLabel: childDoc.subjectRoleLabel }
        : {}),
      ...(childDoc?.creatorRoleLabel
        ? { creatorRoleLabel: childDoc.creatorRoleLabel }
        : {}),
    },
    $addToSet: { [targetField]: userObjectId },
  });
}

export async function addArchivistToChild(
  childId: string | mongoose.Types.ObjectId,
  userId: string | mongoose.Types.ObjectId
): Promise<void> {
  return addMemberToChild(childId, userId, "co_parent");
}
