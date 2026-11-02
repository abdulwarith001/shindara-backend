import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v2 as cloudinary } from "cloudinary";
import { nanoid } from "nanoid";
import { AppError } from "../../../shared/utils/customErrors";
import { StatusCodes } from "http-status-codes";
import config from "../../../../config/default";
import logger from "../../../shared/utils/logger";
import { MediaCategory } from "../schema/media.schema";

let s3ClientInstance: S3Client | null = null;

export function getR2Client(): S3Client {
  if (s3ClientInstance) return s3ClientInstance;

  const { accountId, accessKeyId, secretAccessKey } = config.r2;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new AppError(
      "Cloudflare R2 is not configured. Please supply R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY in your environment.",
      StatusCodes.SERVICE_UNAVAILABLE
    );
  }

  s3ClientInstance = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return s3ClientInstance;
}

function ensureCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = config.cloudinary;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(
      "Cloudinary is not configured. Please supply CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in your environment.",
      StatusCodes.SERVICE_UNAVAILABLE
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

/**
 * Generate an S3 v3 presigned PUT URL for direct client-to-R2 streaming.
 */
export async function generateR2PresignedUrl({
  filename,
  mimeType,
  sizeBytes,
  category,
  userId,
  childId,
  durationSeconds,
}: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: MediaCategory;
  userId: string;
  childId?: string;
  durationSeconds?: number;
}) {
  const s3 = getR2Client();
  const bucketName = config.r2.bucketName;

  // Sanitize filename and create unique, organized path
  const sanitized = filename.replace(/[^a-zA-Z0-9.-]/g, "_").toLowerCase();
  const yearMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-10"
  const uniqueId = nanoid(10);
  const targetChildId = childId || "unassigned";

  // Structure: children/{childId}/{category}/{YYYY-MM}/{uniqueId}-{filename}
  const fileKey = `children/${targetChildId}/${category}/${yearMonth}/${uniqueId}-${sanitized}`;

  const metadata: Record<string, string> = {
    "uploaded-by": userId,
    "child-id": targetChildId,
    category,
  };
  if (durationSeconds) {
    metadata["duration-seconds"] = String(Math.round(durationSeconds));
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: fileKey,
    ContentType: mimeType,
    ContentLength: sizeBytes,
    Metadata: metadata,
  });

  // URL expires in 15 minutes (900 seconds)
  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

  const publicUrl = config.r2.publicDomain
    ? `${config.r2.publicDomain.replace(/\/$/, "")}/${fileKey}`
    : `https://${config.r2.bucketName}.${config.r2.accountId}.r2.cloudflarestorage.com/${fileKey}`;

  logger.info({ fileKey, category, userId }, "Generated R2 presigned upload URL");

  return {
    uploadUrl,
    fileKey,
    publicUrl,
    expiresIn: 900,
    headers: {
      "Content-Type": mimeType,
    },
  };
}

/**
 * Confirm an upload by verifying that the object actually exists in Cloudflare R2
 * via a fast, zero-bandwidth HEAD request.
 */
export async function confirmR2Upload(fileKey: string) {
  const s3 = getR2Client();
  const bucketName = config.r2.bucketName;

  try {
    const headCommand = new HeadObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
    });

    const response = await s3.send(headCommand);

    const publicUrl = config.r2.publicDomain
      ? `${config.r2.publicDomain.replace(/\/$/, "")}/${fileKey}`
      : `https://${config.r2.bucketName}.${config.r2.accountId}.r2.cloudflarestorage.com/${fileKey}`;

    return {
      fileKey,
      publicUrl,
      sizeBytes: response.ContentLength || 0,
      mimeType: response.ContentType || "application/octet-stream",
      metadata: response.Metadata || {},
    };
  } catch (err: any) {
    if (err?.name === "NotFound" || err?.$metadata?.httpStatusCode === 404) {
      throw new AppError(
        `File not found in storage at key '${fileKey}'. Ensure the client PUT completed successfully before confirming.`,
        StatusCodes.NOT_FOUND
      );
    }
    throw err;
  }
}

/**
 * Generate a Cloudinary API signature for high-speed direct client-to-Cloudinary upload.
 * The client posts directly to https://api.cloudinary.com/v1_1/<cloud_name>/image/upload
 */
export function generateCloudinarySignature({
  folder = "shindara/avatars",
  publicId,
  tags = [],
}: {
  folder?: string;
  publicId?: string;
  tags?: string[];
}) {
  ensureCloudinaryConfigured();

  const timestamp = Math.round(new Date().getTime() / 1000);
  const paramsToSign: Record<string, any> = {
    folder,
    timestamp,
  };

  if (publicId) {
    paramsToSign.public_id = publicId;
  }

  if (tags && tags.length > 0) {
    paramsToSign.tags = tags.join(",");
  }

  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    config.cloudinary.apiSecret
  );

  return {
    signature,
    timestamp,
    apiKey: config.cloudinary.apiKey,
    cloudName: config.cloudinary.cloudName,
    folder,
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudinary.cloudName}/image/upload`,
  };
}

/**
 * Safely delete an existing media asset from storage (Cloudinary or Cloudflare R2)
 * using its public URL or fileKey. Ensures zero stale/orphan files remain in storage.
 */
export async function deleteMediaByUrl(mediaUrl?: string | null): Promise<boolean> {
  if (!mediaUrl || typeof mediaUrl !== "string") return false;

  const trimmed = mediaUrl.trim();
  if (!trimmed) return false;

  try {
    // 1. Cloudinary assets
    if (trimmed.includes("res.cloudinary.com") || trimmed.includes("cloudinary.com")) {
      ensureCloudinaryConfigured();
      // Extract public_id: https://res.cloudinary.com/<cloud>/image/upload/(v12345/)?(folder/name).(ext)
      const matches = trimmed.match(/\/upload\/(?:v\d+\/)?([^\.]+)/);
      if (matches && matches[1]) {
        const publicId = matches[1];
        logger.info({ publicId }, "Purging stale Cloudinary media asset");
        await cloudinary.uploader.destroy(publicId);
        return true;
      }
    }

    // 2. Cloudflare R2 assets
    const r2Domain = config.r2.publicDomain ? config.r2.publicDomain.replace(/https?:\/\//, "") : "";
    if (
      trimmed.includes("r2.cloudflarestorage.com") ||
      (r2Domain && trimmed.includes(r2Domain)) ||
      trimmed.startsWith("children/")
    ) {
      const s3 = getR2Client();
      let fileKey = trimmed;
      if (trimmed.startsWith("http")) {
        const urlObj = new URL(trimmed);
        fileKey = urlObj.pathname.replace(/^\//, "");
      }
      logger.info({ fileKey }, "Purging stale Cloudflare R2 media asset");
      await s3.send(
        new DeleteObjectCommand({
          Bucket: config.r2.bucketName,
          Key: fileKey,
        })
      );
      return true;
    }
  } catch (err: any) {
    logger.warn({ err: err?.message, mediaUrl: trimmed }, "Failed to delete stale media from storage provider");
  }

  return false;
}
