import fs from "fs";
import os from "os";
import path from "path";
import { Readable } from "stream";
import { ZipArchive } from "archiver";
import mongoose from "mongoose";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import config from "../../../../config/default";
import logger from "../../../shared/utils/logger";
import { AppError } from "../../../shared/utils/customErrors";
import { StatusCodes } from "http-status-codes";
import ChildModel from "../../child/model/child.model";
import { getArchiveRole } from "../../child/services/child.service";
import { MemoryModel } from "../../memory/model/memory.model";
import { MomentDocument, MomentModel } from "../../memory/model/moment.model";
import { TimeCapsuleDocument, TimeCapsuleModel } from "../../capsule/model/capsule.model";
import { getR2Client } from "../../media/services/media.service";
import { ExportJobDocument, ExportJobModel } from "../model/export.model";

/**
 * Sanitize strings for safe file and directory naming
 */
function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").toLowerCase();
}

/**
 * Format bytes to readable string (e.g. "45.2 MB")
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Generate a fresh presigned R2 download URL for an export job's R2 key.
 */
export async function generateExportDownloadUrl(r2Key: string): Promise<string> {
  const s3 = getR2Client();
  const bucketName = config.r2.bucketName;

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: r2Key,
  });

  // URL valid for 24 hours (86,400 seconds)
  return await getSignedUrl(s3, command, { expiresIn: 86400 });
}

/**
 * Request or retrieve active export job for a child.
 */
export async function requestChildExport({
  childId,
  userId,
}: {
  childId: string;
  userId: string;
}): Promise<ExportJobDocument> {
  const childObjectId = new mongoose.Types.ObjectId(childId);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  // 1. Verify child exists
  const child = await ChildModel.findById(childObjectId);
  if (!child) {
    throw new AppError("Child profile not found", StatusCodes.NOT_FOUND);
  }

  // 1b. Gated: Creators, co-parents, and the archive beneficiary can export the digital heirloom
  const role = getArchiveRole(child, userObjectId);
  if (role !== "creator" && role !== "co_parent" && role !== "beneficiary") {
    throw new AppError(
      "Exporting the digital heirloom vault is reserved for family archivists and the archive beneficiary.",
      StatusCodes.FORBIDDEN
    );
  }

  // 2. Check if there's already an active export in progress or pending
  const activeJob = await ExportJobModel.findOne({
    childId: childObjectId,
    status: { $in: ["pending", "processing"] },
  }).sort({ createdAt: -1 });

  if (activeJob) {
    logger.info(
      { jobId: activeJob._id, childId },
      "Existing export job is already in progress"
    );
    return activeJob;
  }

  // 3. Prepare unique filename
  const cleanFirstName = sanitizeFileName(child.firstName || "child");
  const dateStr = new Date().toISOString().slice(0, 10);
  const zipFileName = `Shindara_Archive_${cleanFirstName}_${dateStr}.zip`;

  // 4. Create new ExportJob record (expires in 7 days)
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const newJob = await ExportJobModel.create({
    childId: childObjectId,
    requestedBy: userObjectId,
    status: "pending",
    progress: 0,
    progressStage: "Queued for archival compilation",
    zipFileName,
    expiresAt,
  });

  logger.info(
    { jobId: newJob._id, childId, zipFileName },
    "Created new export job. Launching background task..."
  );

  // 5. Fire background worker (does not block HTTP response)
  processExportJob(newJob._id.toString()).catch((err) => {
    logger.error(
      { jobId: newJob._id, err: err?.message },
      "Background export job unhandled failure"
    );
  });

  return newJob;
}

/**
 * Get latest export job for a child profile.
 */
export async function getLatestChildExport(
  childId: string
): Promise<ExportJobDocument | null> {
  const childObjectId = new mongoose.Types.ObjectId(childId);
  return await ExportJobModel.findOne({ childId: childObjectId }).sort({
    createdAt: -1,
  });
}

/**
 * Get export job by ID.
 */
export async function getExportJobById(
  jobId: string
): Promise<ExportJobDocument | null> {
  if (!mongoose.Types.ObjectId.isValid(jobId)) return null;
  return await ExportJobModel.findById(jobId);
}

/**
 * Background worker task that compiles the zip archive and uploads to Cloudflare R2.
 */
export async function processExportJob(jobId: string): Promise<void> {
  let tempZipPath = "";

  try {
    const job = await ExportJobModel.findById(jobId);
    if (!job) {
      logger.error({ jobId }, "Export job not found on background start");
      return;
    }

    // Mark as processing
    job.status = "processing";
    job.progress = 5;
    job.progressStage = "Compiling child timeline and memories...";
    await job.save();

    // 1. Fetch child and all related data
    const child = await ChildModel.findById(job.childId);
    if (!child) {
      throw new Error("Target child profile no longer exists");
    }

    const memories = await MemoryModel.find({ childId: job.childId }).sort({
      occurredAt: 1,
    });

    const moments = await MomentModel.find({ childId: job.childId }).sort({
      occurredAt: 1,
    });

    const capsules = await TimeCapsuleModel.find({ childId: job.childId }).sort({
      unlockDate: 1,
    });

    const mediaMoments = moments.filter(
      (m) => Boolean(m.mediaKey) || Boolean(m.mediaUrl)
    );

    job.totalMemories = memories.length;
    job.totalMoments = moments.length;
    job.totalMediaFiles = mediaMoments.length;
    job.progress = 15;
    job.progressStage = `Gathered ${memories.length} memories, ${mediaMoments.length} media files, and ${capsules.length} time capsule letters`;
    await job.save();

    // 2. Set up temporary file and archiver
    tempZipPath = path.join(
      os.tmpdir(),
      `shindara_export_${job._id}_${Date.now()}.zip`
    );
    const outputStream = fs.createWriteStream(tempZipPath);
    const archive = new ZipArchive({
      zlib: { level: 6 }, // Balanced compression speed & ratio
    });

    // Pipe archive to temp file
    const streamFinishPromise = new Promise<void>((resolve, reject) => {
      outputStream.on("close", resolve);
      outputStream.on("error", reject);
      archive.on("error", reject);
    });

    archive.pipe(outputStream);

    const rootFolder = `Shindara_Archive_${sanitizeFileName(
      child.firstName
    )}_${new Date().toISOString().slice(0, 10)}`;

    // 3. Add README.md
    const readmeContent = `# Shindara Life Archive: ${child.firstName}'s Digital Heirloom

**Export Generated:** ${new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })}
**Child:** ${child.firstName}
**Birth Date:** ${child.birthDate.isoDate}
**Total Memories:** ${memories.length}
**Total Moments:** ${moments.length}
**Total Media Attachments:** ${mediaMoments.length}
**Time Capsule Letters:** ${capsules.length}

---

## About This Archive
This archive was preserved using Shindara Life Archive. It contains bit-for-bit uncompressed media, verbatim spoken words, audio recordings, and Markdown sidecars designed to remain readable 20+ years into the future without proprietary software.

### Folder Structure
- \`README.md\`: This guide
- \`archive_manifest.json\`: Full machine-readable export with timeline metadata
- \`vault_letters/\`: Sealed and unlocked milestone letters written for ${child.firstName}
- \`[Year]/[Date]_[MemoryTitle]/\`: Chronological memory directories
  - \`memory.md\`: Story, verbatim quotes, notes to future self, and metadata
  - \`media/\`: Original photos, voice notes (.m4a), and videos (.mp4)

---
*Preserved with love by ${child.firstName}'s family.*
`;
    archive.append(readmeContent, { name: `${rootFolder}/README.md` });

    // 4. Add archive_manifest.json
    const manifestData = {
      archiveVersion: "1.0.0",
      exportedAt: new Date().toISOString(),
      child: {
        id: child._id,
        firstName: child.firstName,
        gender: child.gender,
        birthDate: child.birthDate,
        coverVolumeTitle: child.coverVolumeTitle,
      },
      stats: {
        totalMemories: memories.length,
        totalMoments: moments.length,
        totalMediaFiles: mediaMoments.length,
        totalTimeCapsules: capsules.length,
      },
      timeCapsules: capsules.map((c: TimeCapsuleDocument) => ({
        id: c._id,
        title: c.title,
        milestone: c.milestone,
        unlockDate: c.unlockDate,
        authorName: c.authorName,
        authorRole: c.authorRole,
        isLocked: new Date() < new Date(c.unlockDate),
      })),
      memories: memories.map((m) => ({
        id: m._id,
        title: m.title,
        description: m.description,
        locationName: m.locationName,
        occurredAt: m.occurredAt,
        displayDate: m.displayDate,
        capturedBy: m.capturedBy,
        isFavorite: m.isFavorite,
        momentsCount: m.momentsCount,
      })),
      moments: moments.map((mo) => ({
        id: mo._id,
        memoryId: mo.memoryId,
        kind: mo.kind,
        caption: mo.caption,
        textBody: mo.textBody,
        verbatimQuote: mo.verbatimQuote,
        quoteContext: mo.quoteContext,
        audioDurationSeconds: mo.audioDurationSeconds,
        ageAtCapture: mo.ageAtCapture,
        capturedBy: mo.capturedBy,
        mediaKey: mo.mediaKey,
        mediaUrl: mo.mediaUrl,
        occurredAt: mo.occurredAt,
      })),
    };
    archive.append(JSON.stringify(manifestData, null, 2), {
      name: `${rootFolder}/archive_manifest.json`,
    });

    // 5. Group moments by memoryId
    const momentsByMemoryId = new Map<string, MomentDocument[]>();
    for (const mo of moments) {
      const memId = mo.memoryId.toString();
      if (!momentsByMemoryId.has(memId)) {
        momentsByMemoryId.set(memId, []);
      }
      momentsByMemoryId.get(memId)!.push(mo);
    }

    // 6. Generate Markdown sidecars for each memory
    job.progress = 25;
    job.progressStage = "Generating 20-Year Markdown sidecars...";
    await job.save();

    for (const mem of memories) {
      const memId = mem._id.toString();
      const memMoments = momentsByMemoryId.get(memId) || [];
      const year = new Date(mem.occurredAt).getFullYear().toString();
      const datePrefix = new Date(mem.occurredAt).toISOString().slice(0, 10);
      const cleanTitle = sanitizeFileName(mem.title || "memory");
      const memoryDir = `${rootFolder}/${year}/${datePrefix}_${cleanTitle}`;

      // Build memory.md
      let md = `---
id: "${mem._id}"
title: "${mem.title.replace(/"/g, '\\"')}"
occurredAt: "${new Date(mem.occurredAt).toISOString()}"
displayDate: "${mem.displayDate}"
capturedBy: "${mem.capturedBy.name} (${mem.capturedBy.roleTitle})"
location: "${mem.locationName || "None"}"
momentsCount: ${memMoments.length}
---

# ${mem.title}

${mem.description ? `${mem.description}\n\n` : ""}
**Captured on:** ${mem.displayDate}  
**Author:** ${mem.capturedBy.name} (${mem.capturedBy.roleTitle})  
${mem.locationName ? `**Location:** ${mem.locationName}  \n` : ""}

## Moments

`;

      memMoments.forEach((mo, idx) => {
        md += `### Moment ${idx + 1}: ${mo.kind.toUpperCase()}\n`;
        md += `- **Age at capture:** ${mo.ageAtCapture?.narrative || mo.ageAtCapture?.formatted || "Unknown"}\n`;
        if (mo.caption) md += `- **Caption:** ${mo.caption}\n`;
        if (mo.verbatimQuote) {
          md += `> "${mo.verbatimQuote}"\n`;
          if (mo.quoteContext) md += `*Context: ${mo.quoteContext}*\n`;
        }
        if (mo.textBody) md += `\n${mo.textBody}\n`;
        if (mo.audioDurationSeconds) {
          md += `- **Audio Duration:** ${Math.round(mo.audioDurationSeconds)} seconds\n`;
        }
        if (mo.mediaKey || mo.mediaUrl) {
          const ext = mo.kind === "audio" ? "m4a" : mo.kind === "video" ? "mp4" : "jpg";
          md += `- **Media File:** \`media/moment_${idx + 1}.${ext}\`\n`;
        }
        md += `\n`;
      });

      archive.append(md, { name: `${memoryDir}/memory.md` });
    }

    // 6b. Generate Vault Milestone Letters (Time Capsules)
    for (const cap of capsules) {
      const unlockDate = new Date(cap.unlockDate);
      const unlockIso = unlockDate.toISOString().slice(0, 10);
      const milestoneSlug = sanitizeFileName(cap.milestone || "milestone");
      const titleSlug = sanitizeFileName(cap.title || "letter");
      const letterFileName = `${unlockIso}_${milestoneSlug}_${titleSlug}.md`;
      const zipPath = `${rootFolder}/vault_letters/${letterFileName}`;

      const isUnlocked = new Date() >= unlockDate;
      const statusText = isUnlocked ? "UNLOCKED LETTER" : "SEALED IN VAULT UNTIL MILESTONE";

      let letterMd = `---
id: "${cap._id}"
title: "${cap.title.replace(/"/g, '\\"')}"
milestone: "${cap.milestone}"
unlockDate: "${unlockDate.toISOString()}"
status: "${statusText}"
author: "${cap.authorName} (${cap.authorRole})"
created: "${new Date(cap.createdAt).toISOString()}"
---

# ${cap.title}

> **Milestone:** ${cap.milestone}  
> **Target Unlock Date:** ${unlockDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}  
> **Penned By:** ${cap.authorName} (${cap.authorRole})  
> **Vault Status:** ${statusText}

---

${cap.content || "*[Note: Letter narrative sealed in vault until milestone]*"}

---
*Preserved in Shindara Life Archive with love for ${child.firstName}.*
`;

      archive.append(letterMd, { name: zipPath });
    }

    // 7. Download all media files and append to archive
    const s3 = getR2Client();
    const bucketName = config.r2.bucketName;
    const totalMedia = mediaMoments.length;

    for (let i = 0; i < totalMedia; i++) {
      const mo = mediaMoments[i];
      const mem = memories.find((m) => m._id.toString() === mo.memoryId.toString());
      const year = mem
        ? new Date(mem.occurredAt).getFullYear().toString()
        : "unassigned";
      const datePrefix = mem
        ? new Date(mem.occurredAt).toISOString().slice(0, 10)
        : "date";
      const cleanTitle = sanitizeFileName(mem?.title || "memory");
      const memoryDir = `${rootFolder}/${year}/${datePrefix}_${cleanTitle}`;

      // Determine extension
      let ext = "bin";
      if (mo.mediaMimeType) {
        if (mo.mediaMimeType.includes("jpeg") || mo.mediaMimeType.includes("jpg")) ext = "jpg";
        else if (mo.mediaMimeType.includes("png")) ext = "png";
        else if (mo.mediaMimeType.includes("heic")) ext = "heic";
        else if (mo.mediaMimeType.includes("mp4")) ext = "mp4";
        else if (mo.mediaMimeType.includes("quicktime")) ext = "mov";
        else if (mo.mediaMimeType.includes("audio") || mo.mediaMimeType.includes("m4a")) ext = "m4a";
      } else if (mo.kind === "audio") ext = "m4a";
      else if (mo.kind === "video") ext = "mp4";
      else if (mo.kind === "image") ext = "jpg";

      const mediaFileName = `media/moment_${i + 1}_${mo._id}.${ext}`;
      const zipEntryPath = `${memoryDir}/${mediaFileName}`;

      // Update progress periodically
      const currentPct = Math.min(80, Math.round(30 + ((i + 1) / totalMedia) * 50));
      job.progress = currentPct;
      job.progressStage = `Downloading media asset (${i + 1}/${totalMedia})...`;
      if (i % 3 === 0 || i === totalMedia - 1) {
        await job.save();
      }

      try {
        if (mo.mediaKey) {
          // Fetch directly from Cloudflare R2
          const getCmd = new GetObjectCommand({
            Bucket: bucketName,
            Key: mo.mediaKey,
          });
          const r2Res = await s3.send(getCmd);
          if (r2Res.Body) {
            const readable = r2Res.Body as Readable;
            archive.append(readable, { name: zipEntryPath });
          }
        } else if (mo.mediaUrl) {
          // Fetch from URL (e.g. Cloudinary or web storage)
          const resp = await fetch(mo.mediaUrl);
          if (resp.ok) {
            const arrayBuffer = await resp.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            archive.append(buffer, { name: zipEntryPath });
          } else {
            logger.warn(
              { mediaUrl: mo.mediaUrl, status: resp.status },
              "Failed to download media for archive"
            );
          }
        }
      } catch (mediaErr: any) {
        logger.warn(
          { momentId: mo._id, err: mediaErr?.message },
          "Could not download specific media asset; skipping to preserve archive continuity"
        );
      }
    }

    // 8. Finalize zip stream
    job.progress = 85;
    job.progressStage = "Compressing digital heirloom ZIP package...";
    await job.save();

    await archive.finalize();
    await streamFinishPromise;

    // 9. Upload ZIP to storage
    job.progress = 90;
    job.progressStage = "Finalizing heirloom archive for direct download...";
    await job.save();

    const stats = fs.statSync(tempZipPath);
    const r2Key = `exports/${child._id}/${job._id}/${job.zipFileName}`;

    logger.info(
      { jobId: job._id, zipSize: stats.size, r2Key },
      "Uploading completed zip archive to Cloudflare R2"
    );

    const fileStream = fs.createReadStream(tempZipPath);
    const putCmd = new PutObjectCommand({
      Bucket: bucketName,
      Key: r2Key,
      Body: fileStream,
      ContentType: "application/zip",
      ContentLength: stats.size,
      Metadata: {
        "job-id": job._id.toString(),
        "child-id": child._id.toString(),
        "total-memories": String(memories.length),
      },
    });

    await s3.send(putCmd);

    // 10. Generate Presigned R2 Download URL (valid for 7 days)
    const downloadUrl = await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: bucketName,
        Key: r2Key,
      }),
      { expiresIn: 7 * 24 * 3600 }
    );

    // 11. Mark job completed
    job.status = "completed";
    job.progress = 100;
    job.progressStage = "Heirloom archive complete and ready for download";
    job.r2Key = r2Key;
    job.downloadUrl = downloadUrl;
    job.fileSizeBytes = stats.size;
    job.completedAt = new Date();
    await job.save();

    logger.info(
      { jobId: job._id, r2Key, sizeFormatted: formatBytes(stats.size) },
      "Export job completed successfully"
    );
  } catch (err: any) {
    logger.error({ jobId, err: err?.message, stack: err?.stack }, "Export job failed");
    try {
      const job = await ExportJobModel.findById(jobId);
      if (job) {
        job.status = "failed";
        job.errorMessage =
          err?.message || "Archival compilation encountered an error";
        job.progressStage = "Export compilation failed";
        await job.save();
      }
    } catch {
      // Ignore secondary save errors
    }
  } finally {
    // 12. Clean up temporary disk file
    if (tempZipPath && fs.existsSync(tempZipPath)) {
      try {
        fs.unlinkSync(tempZipPath);
      } catch {
        // Ignore unlink errors
      }
    }
  }
}
