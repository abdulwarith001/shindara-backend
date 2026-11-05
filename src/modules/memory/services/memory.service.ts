import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AppError } from "../../../shared/utils/customErrors";
import ChildModel from "../../child/model/child.model";
import {
  getArchiveRole,
  resolveKeepsakeRoleContext,
} from "../../child/services/child.service";
import { UserDocument } from "../../user/model/user.model";
import { MemoryModel, MemoryDocument, CapturedBySummary } from "../model/memory.model";
import { MomentModel, MomentDocument } from "../model/moment.model";
import { calculateExactAge } from "../utils/age.util";
import { deleteMediaByUrl } from "../../media/services/media.service";
import {
  CreateMemoryInput,
  CreateMomentInput,
  GetMomentsQuery,
  MergeMemoriesInput,
  UpdateMemoryInput,
  UpdateMomentInput,
} from "../schema/memory.schema";

function roleTitleToSlug(roleTitle: string): string {
  const lower = (roleTitle || "").toLowerCase();
  if (lower === "mother" || lower === "mom") return "mom";
  if (lower === "father" || lower === "dad") return "dad";
  if (lower === "guardian") return "guardian";
  return lower.replace(/\s+/g, "_") || "archivist";
}

function resolveCapturedBy(user: UserDocument, child?: any): CapturedBySummary {
  const uid = String(user._id);
  let roleTitle = String(user.roleLabel || "Archivist").trim();

  if (child) {
    const ctx = resolveKeepsakeRoleContext(child);
    if (ctx.memberRoleLabels[uid]) {
      roleTitle = ctx.memberRoleLabels[uid];
    } else if (uid === ctx.creatorId) {
      roleTitle = ctx.creatorRoleLabel;
    } else if (
      child.relationshipType === "partner" ||
      child.relationshipType === "friend"
    ) {
      roleTitle = ctx.subjectRoleLabel;
    }
  }

  return {
    memberId: user._id as mongoose.Types.ObjectId,
    name: user.name,
    role: roleTitleToSlug(roleTitle),
    roleTitle,
  };
}

async function buildLiveMemberDirectory(
  childId: string | mongoose.Types.ObjectId
): Promise<Map<string, { name: string; roleTitle: string }>> {
  const directory = new Map<string, { name: string; roleTitle: string }>();
  const child = await ChildModel.findById(childId)
    .populate("creator", "name roleLabel")
    .populate("archivistIds", "name roleLabel")
    .populate("contributorIds", "name roleLabel")
    .populate("viewerIds", "name roleLabel")
    .lean();

  if (!child) return directory;

  const ctx = resolveKeepsakeRoleContext(child);
  const allMembers = [
    child.creator,
    ...(Array.isArray(child.archivistIds) ? child.archivistIds : []),
    ...(Array.isArray(child.contributorIds) ? child.contributorIds : []),
    ...(Array.isArray(child.viewerIds) ? child.viewerIds : []),
  ];

  for (const m of allMembers) {
    if (m && typeof m === "object" && (m as any)._id) {
      const mid = String((m as any)._id);
      const roleTitle =
        ctx.memberRoleLabels[mid] ||
        (mid === ctx.creatorId ? ctx.creatorRoleLabel : (m as any).roleLabel) ||
        "Archivist";
      directory.set(mid, {
        name: (m as any).name || "Family",
        roleTitle,
      });
    }
  }

  return directory;
}

function enrichCapturedBy(
  capturedBy: any,
  directory: Map<string, { name: string; roleTitle: string }>
) {
  if (!capturedBy) return capturedBy;
  const memberId = capturedBy.memberId ? String(capturedBy.memberId) : "";
  const live = memberId ? directory.get(memberId) : undefined;
  if (!live) return capturedBy;
  return {
    ...capturedBy,
    name: live.name || capturedBy.name,
    roleTitle: live.roleTitle || capturedBy.roleTitle,
    role: roleTitleToSlug(live.roleTitle || capturedBy.roleTitle),
  };
}

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const AUTO_DATE_CHAPTER_REGEX =
  /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(st|nd|rd|th),\s+\d{4}$/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Create a new Memory chapter/outing (deduplicating auto-created date chapters on the same day)
 */
export async function createMemory(
  user: UserDocument,
  input: CreateMemoryInput["body"]
): Promise<MemoryDocument> {
  const child = await ChildModel.findById(input.childId)
    .populate("creator", "name roleLabel")
    .populate("archivistIds", "name roleLabel");
  if (!child) {
    throw new AppError("Child profile not found", StatusCodes.NOT_FOUND);
  }

  const role = getArchiveRole(child, user._id);
  if (!role) {
    throw new AppError(
      "You do not have access to this child's archive",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "The life archive timeline is preserved as an immutable heirloom. Creating new memories is reserved for family archivists.",
      StatusCodes.FORBIDDEN
    );
  }

  const trimmedTitle = input.title.trim();

  // If this is an auto-generated date chapter (e.g., "November 5th, 2026"),
  // reuse the existing date chapter for this keepsake if one already exists
  if (AUTO_DATE_CHAPTER_REGEX.test(trimmedTitle)) {
    const existingDateMemory = await MemoryModel.findOne({
      childId: child._id,
      title: { $regex: `^\\s*${escapeRegex(trimmedTitle)}\\s*$`, $options: "i" },
    }).sort({ createdAt: -1 });

    if (existingDateMemory) {
      return existingDateMemory;
    }
  }

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const displayDate = formatDisplayDate(occurredAt);
  const capturedBy = resolveCapturedBy(user, child);

  const memory = await MemoryModel.create({
    childId: child._id,
    title: trimmedTitle,
    description: input.description || null,
    locationName: input.locationName || null,
    occurredAt,
    displayDate,
    capturedBy,
    isFavorite: !!input.isFavorite,
    momentsCount: 0,
  });

  return memory;
}

/**
 * Fetch chronological timeline feed for a child with embedded moments
 */
export interface PaginatedMemoriesResult {
  items: Array<MemoryDocument & { moments: MomentDocument[] }>;
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export async function getMemoriesByChild(
  childId: string,
  query?: { search?: string; page?: number; limit?: number }
): Promise<PaginatedMemoriesResult> {
  const filter: any = { childId };
  const search = query?.search;

  if (search && search.trim()) {
    const term = search.trim();
    filter.$or = [
      { title: { $regex: term, $options: "i" } },
      { description: { $regex: term, $options: "i" } },
      { locationName: { $regex: term, $options: "i" } },
    ];
  }

  const page = query?.page || 1;
  const limit = query?.limit || 10;
  const skip = (page - 1) * limit;

  const [total, memories, directory] = await Promise.all([
    MemoryModel.countDocuments(filter),
    MemoryModel.find(filter)
      .sort({ occurredAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    buildLiveMemberDirectory(childId),
  ]);

  const memoryIds = memories.map((m) => m._id);
  const allMoments = await MomentModel.find({ memoryId: { $in: memoryIds } })
    .sort({ createdAt: -1 })
    .lean();

  const momentsByMemoryId = new Map<string, MomentDocument[]>();
  for (const moment of allMoments) {
    const key = String(moment.memoryId);
    if (!momentsByMemoryId.has(key)) {
      momentsByMemoryId.set(key, []);
    }
    momentsByMemoryId.get(key)!.push({
      ...moment,
      capturedBy: enrichCapturedBy(moment.capturedBy, directory),
    } as any);
  }

  const items = memories.map((m) => ({
    ...m,
    capturedBy: enrichCapturedBy(m.capturedBy, directory),
    moments: momentsByMemoryId.get(String(m._id)) || [],
  })) as any;

  return {
    items,
    total,
    page,
    limit,
    hasMore: skip + memories.length < total,
  };
}

/**
 * Fetch single memory by ID with all its moments (latest first)
 */
export async function getMemoryById(
  memoryId: string
): Promise<MemoryDocument & { moments: MomentDocument[] }> {
  const memory = await MemoryModel.findById(memoryId).lean();
  if (!memory) {
    throw new AppError("Memory not found", StatusCodes.NOT_FOUND);
  }

  const [moments, directory] = await Promise.all([
    MomentModel.find({ memoryId: memory._id })
      .sort({ createdAt: -1 })
      .lean(),
    buildLiveMemberDirectory(memory.childId),
  ]);

  return {
    ...memory,
    capturedBy: enrichCapturedBy(memory.capturedBy, directory),
    moments: moments.map((m) => ({
      ...m,
      capturedBy: enrichCapturedBy(m.capturedBy, directory),
    })) as any,
  } as any;
}

/**
 * Delete a memory, all its moments, and purge all attached R2 media
 */
export async function deleteMemory(
  memoryId: string,
  user: UserDocument
): Promise<boolean> {
  const memory = await MemoryModel.findById(memoryId);
  if (!memory) {
    throw new AppError("Memory not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(memory.childId);
  const role = getArchiveRole(child, user._id);
  if (!role || role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "You do not have permission to delete this memory",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "contributor") {
    const authorId = String(memory.capturedBy?.memberId);
    if (authorId !== String(user._id)) {
      throw new AppError(
        "Contributors can only delete memories they personally captured",
        StatusCodes.FORBIDDEN
      );
    }
  }

  const moments = await MomentModel.find({ memoryId: memory._id });

  // Delete all linked R2 media in background
  for (const m of moments) {
    const keyOrUrl = m.mediaKey || m.mediaUrl;
    if (keyOrUrl) {
      void deleteMediaByUrl(keyOrUrl);
    }
  }

  await MomentModel.deleteMany({ memoryId: memory._id });
  await MemoryModel.findByIdAndDelete(memory._id);

  return true;
}

/**
 * Create a new moment attached to a memory
 */
export async function createMoment(
  user: UserDocument,
  memoryId: string,
  input: CreateMomentInput["body"]
): Promise<MomentDocument> {
  const memory = await MemoryModel.findById(memoryId);
  if (!memory) {
    throw new AppError("Memory not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(memory.childId)
    .populate("creator", "name roleLabel")
    .populate("archivistIds", "name roleLabel");
  if (!child) {
    throw new AppError("Child profile not found", StatusCodes.NOT_FOUND);
  }

  const role = getArchiveRole(child, user._id);
  if (!role) {
    throw new AppError(
      "You do not have access to this child's archive",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "The life archive timeline is preserved as an immutable heirloom. Adding moments is reserved for family archivists.",
      StatusCodes.FORBIDDEN
    );
  }

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  const ageAtCapture = calculateExactAge(child.birthDate, occurredAt);
  const capturedBy = resolveCapturedBy(user, child);

  const moment = await MomentModel.create({
    memoryId: memory._id,
    childId: child._id,
    kind: input.kind,
    caption: input.caption || null,
    textBody: input.textBody || null,
    verbatimQuote: input.verbatimQuote || null,
    quoteContext: input.quoteContext || null,
    audioDurationSeconds: input.audioDurationSeconds || null,
    waveformPeaks:
      input.waveformPeaks && input.waveformPeaks.length > 0
        ? input.waveformPeaks
        : input.kind === "audio"
        ? [
            0.35, 0.65, 0.9, 0.55, 0.8, 0.45, 0.85, 0.7, 0.5, 0.95, 0.6,
            0.4, 0.75, 0.55,
          ]
        : [],
    mediaKey: input.mediaKey || null,
    mediaUrl: input.mediaUrl || null,
    mediaSizeBytes: input.mediaSizeBytes || null,
    mediaMimeType: input.mediaMimeType || null,
    mediaWidth: input.mediaWidth || null,
    mediaHeight: input.mediaHeight || null,
    ageAtCapture,
    capturedBy,
    occurredAt,
  });

  // Increment moments count on parent memory
  await MemoryModel.findByIdAndUpdate(memory._id, { $inc: { momentsCount: 1 } });

  return moment;
}

export interface PaginatedMomentsResult {
  items: MomentDocument[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * Fetch moments by filter with pagination
 */
export async function getMoments(
  query: GetMomentsQuery
): Promise<PaginatedMomentsResult> {
  const filter: any = {};
  if (query.memoryId) filter.memoryId = query.memoryId;
  if (query.childId) filter.childId = query.childId;
  if (query.kind) filter.kind = query.kind;
  if (query.search && query.search.trim()) {
    const q = query.search.trim();
    filter.$or = [
      { caption: { $regex: q, $options: "i" } },
      { verbatimQuote: { $regex: q, $options: "i" } },
      { textBody: { $regex: q, $options: "i" } },
      { quoteContext: { $regex: q, $options: "i" } },
    ];
  }

  const page = query.page || 1;
  const limit = query.limit || 10;
  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    MomentModel.countDocuments(filter),
    MomentModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: items as any,
    total,
    page,
    limit,
    hasMore: skip + items.length < total,
  };
}

/**
 * Delete a moment and purge its R2 media
 */
export async function deleteMoment(
  momentId: string,
  user: UserDocument
): Promise<boolean> {
  const moment = await MomentModel.findById(momentId);
  if (!moment) {
    throw new AppError("Moment not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(moment.childId);
  const role = getArchiveRole(child, user._id);
  if (!role || role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "You do not have permission to delete this moment",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "contributor") {
    const authorId = String(moment.capturedBy?.memberId);
    if (authorId !== String(user._id)) {
      throw new AppError(
        "Contributors can only delete moments they personally captured",
        StatusCodes.FORBIDDEN
      );
    }
  }

  const keyOrUrl = moment.mediaKey || moment.mediaUrl;
  if (keyOrUrl) {
    void deleteMediaByUrl(keyOrUrl);
  }

  await MemoryModel.findByIdAndUpdate(moment.memoryId, {
    $inc: { momentsCount: -1 },
  });
  await MomentModel.findByIdAndDelete(moment._id);

  return true;
}

/**
 * Update an existing memory chapter (title, description, locationName, occurredAt)
 */
export async function updateMemory(
  memoryId: string,
  user: UserDocument,
  input: UpdateMemoryInput["body"]
): Promise<MemoryDocument> {
  const memory = await MemoryModel.findById(memoryId);
  if (!memory) {
    throw new AppError("Memory not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(memory.childId);
  const role = getArchiveRole(child, user._id);
  if (!role || role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "You do not have permission to edit this memory",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "contributor") {
    const authorId = String(memory.capturedBy?.memberId);
    if (authorId !== String(user._id)) {
      throw new AppError(
        "Contributors can only edit memories they personally captured",
        StatusCodes.FORBIDDEN
      );
    }
  }

  if (input.title !== undefined) memory.title = input.title;
  if (input.description !== undefined) {
    memory.description = input.description?.trim() || undefined;
  }
  if (input.locationName !== undefined) {
    memory.locationName = input.locationName?.trim() || undefined;
  }
  if (input.isFavorite !== undefined) memory.isFavorite = input.isFavorite;
  if (input.occurredAt !== undefined) {
    memory.occurredAt = new Date(input.occurredAt);
    memory.displayDate = memory.occurredAt.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  await memory.save();
  return memory;
}

/**
 * Update an existing moment (caption, textBody, verbatimQuote, quoteContext)
 */
export async function updateMoment(
  momentId: string,
  user: UserDocument,
  input: UpdateMomentInput["body"]
): Promise<MomentDocument> {
  const moment = await MomentModel.findById(momentId);
  if (!moment) {
    throw new AppError("Moment not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(moment.childId);
  const role = getArchiveRole(child, user._id);
  if (!role || role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "You do not have permission to edit this moment",
      StatusCodes.FORBIDDEN
    );
  }
  if (role === "contributor") {
    const authorId = String(moment.capturedBy?.memberId);
    if (authorId !== String(user._id)) {
      throw new AppError(
        "Contributors can only edit moments they personally captured",
        StatusCodes.FORBIDDEN
      );
    }
  }

  if (input.caption !== undefined) moment.caption = input.caption;
  if (input.textBody !== undefined) moment.textBody = input.textBody;
  if (input.verbatimQuote !== undefined)
    moment.verbatimQuote = input.verbatimQuote;
  if (input.quoteContext !== undefined) moment.quoteContext = input.quoteContext;

  await moment.save();
  return moment;
}

/**
 * Merge multiple source memory chapters into a single target chapter.
 * All moments are transferred, destination chapter title/description is updated,
 * and source chapters are safely removed without deleting their moments or media.
 */
export async function mergeMemories(
  user: UserDocument,
  input: MergeMemoriesInput
): Promise<MemoryDocument & { moments: MomentDocument[] }> {
  const { sourceMemoryIds, targetMemoryId, mergedTitle, mergedDescription } =
    input;

  const targetMemory = await MemoryModel.findById(targetMemoryId);
  if (!targetMemory) {
    throw new AppError("Target chapter not found", StatusCodes.NOT_FOUND);
  }

  const child = await ChildModel.findById(targetMemory.childId);
  if (!child) {
    throw new AppError("Keepsake archive not found", StatusCodes.NOT_FOUND);
  }

  const role = getArchiveRole(child, user._id);
  if (!role || role === "viewer" || role === "beneficiary") {
    throw new AppError(
      "You do not have permission to merge chapters in this keepsake archive",
      StatusCodes.FORBIDDEN
    );
  }

  // Filter out target from source IDs
  const uniqueSourceIds = Array.from(new Set(sourceMemoryIds)).filter(
    (id) => String(id) !== String(targetMemoryId)
  );

  if (uniqueSourceIds.length === 0) {
    throw new AppError(
      "Please select at least one different chapter to merge into this one",
      StatusCodes.BAD_REQUEST
    );
  }

  const sourceMemories = await MemoryModel.find({
    _id: { $in: uniqueSourceIds },
    childId: targetMemory.childId,
  });

  if (sourceMemories.length === 0) {
    throw new AppError(
      "No matching source chapters found in this keepsake archive",
      StatusCodes.NOT_FOUND
    );
  }

  const validSourceObjectIds = sourceMemories.map((m) => m._id);

  // Transfer all moments from source memories to target memory
  await MomentModel.updateMany(
    { memoryId: { $in: validSourceObjectIds } },
    { $set: { memoryId: targetMemory._id } }
  );

  // Update target memory title / description if specified
  if (mergedTitle && mergedTitle.trim()) {
    targetMemory.title = mergedTitle.trim();
  }
  if (mergedDescription !== undefined) {
    targetMemory.description = mergedDescription.trim() || undefined;
  }

  // Recompute momentsCount on target memory
  const totalMoments = await MomentModel.countDocuments({
    memoryId: targetMemory._id,
  });
  targetMemory.momentsCount = totalMoments;

  // If earliest transferred moment occurred earlier, update occurredAt
  const earliestMoment = await MomentModel.findOne({
    memoryId: targetMemory._id,
  })
    .sort({ occurredAt: 1 })
    .select("occurredAt");

  if (
    earliestMoment?.occurredAt &&
    earliestMoment.occurredAt < targetMemory.occurredAt
  ) {
    targetMemory.occurredAt = earliestMoment.occurredAt;
    targetMemory.displayDate = formatDisplayDate(earliestMoment.occurredAt);
  }

  await targetMemory.save();

  // Remove the now-empty source memories (moments & media are preserved!)
  await MemoryModel.deleteMany({ _id: { $in: validSourceObjectIds } });

  // Return updated target memory with moments
  const moments = await MomentModel.find({ memoryId: targetMemory._id }).sort({
    occurredAt: 1,
    createdAt: 1,
  });

  return {
    ...targetMemory.toObject(),
    moments,
  } as any;
}


