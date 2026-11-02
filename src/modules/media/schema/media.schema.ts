import { z } from "zod";
import config from "../../../../config/default";

export const mediaCategorySchema = z.enum(["photos", "videos", "audio", "documents"]);
export type MediaCategory = z.infer<typeof mediaCategorySchema>;

export const ALLOWED_MIME_TYPES: Record<MediaCategory, string[]> = {
  photos: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ],
  videos: [
    "video/mp4",
    "video/quicktime",
    "video/x-m4v",
    "video/webm",
  ],
  audio: [
    "audio/m4a",
    "audio/mp4",
    "audio/mpeg",
    "audio/aac",
    "audio/wav",
    "audio/x-m4a",
    "audio/webm",
    "audio/x-wav",
  ],
  documents: [
    "application/pdf",
  ],
};

export const createR2PresignedUrlSchema = z.object({
  body: z
    .object({
      filename: z
        .string({ required_error: "Filename is required" })
        .min(1, "Filename cannot be empty")
        .max(255, "Filename is too long"),
      mimeType: z
        .string({ required_error: "MIME type is required" })
        .min(3, "MIME type is invalid"),
      sizeBytes: z
        .number({ required_error: "Size in bytes is required" })
        .positive("Size must be greater than 0"),
      category: mediaCategorySchema.default("photos"),
      durationSeconds: z.number().positive("Duration must be positive").optional(),
      childId: z.string().optional(),
    })
    .superRefine((val, ctx) => {
      const { category, mimeType, sizeBytes, durationSeconds } = val;
      const limits = config.mediaLimits;

      // 1. Validate MIME type
      const allowed = ALLOWED_MIME_TYPES[category] || [];
      const normalizedMime = mimeType.toLowerCase();
      if (!allowed.some((t) => normalizedMime === t || normalizedMime.startsWith(t))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mimeType"],
          message: `MIME type '${mimeType}' is not permitted for category '${category}'. Allowed: ${allowed.join(", ")}`,
        });
      }

      // 2. Validate category-specific file size & duration limits
      if (category === "photos") {
        if (sizeBytes > limits.photoMaxSizeBytes) {
          const maxMb = Math.round(limits.photoMaxSizeBytes / (1024 * 1024));
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["sizeBytes"],
            message: `Photo size exceeds the maximum limit of ${maxMb}MB`,
          });
        }
      } else if (category === "videos") {
        if (sizeBytes > limits.videoMaxSizeBytes) {
          const maxMb = Math.round(limits.videoMaxSizeBytes / (1024 * 1024));
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["sizeBytes"],
            message: `Video size exceeds the maximum limit of ${maxMb}MB`,
          });
        }
        if (durationSeconds && durationSeconds > limits.videoMaxDurationSeconds) {
          const maxMinutes = Math.round(limits.videoMaxDurationSeconds / 60);
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["durationSeconds"],
            message: `Video duration exceeds the maximum limit of ${maxMinutes} minutes (${limits.videoMaxDurationSeconds}s)`,
          });
        }
      } else if (category === "audio") {
        if (sizeBytes > limits.audioMaxSizeBytes) {
          const maxMb = Math.round(limits.audioMaxSizeBytes / (1024 * 1024));
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["sizeBytes"],
            message: `Audio size exceeds the maximum limit of ${maxMb}MB`,
          });
        }
        if (durationSeconds && durationSeconds > limits.audioMaxDurationSeconds) {
          const maxMinutes = Math.round(limits.audioMaxDurationSeconds / 60);
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["durationSeconds"],
            message: `Audio duration exceeds the maximum limit of ${maxMinutes} minutes (${limits.audioMaxDurationSeconds}s)`,
          });
        }
      }
    }),
});

export type CreateR2PresignedUrlInput = z.infer<typeof createR2PresignedUrlSchema>;

export const confirmR2UploadSchema = z.object({
  body: z.object({
    fileKey: z
      .string({ required_error: "fileKey is required" })
      .min(5, "fileKey is invalid"),
  }),
});

export type ConfirmR2UploadInput = z.infer<typeof confirmR2UploadSchema>;

export const createCloudinarySignatureSchema = z.object({
  body: z.object({
    folder: z.string().optional().default("shindara/avatars"),
    publicId: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

export type CreateCloudinarySignatureInput = z.infer<typeof createCloudinarySignatureSchema>;

export const deleteMediaSchema = z.object({
  body: z.object({
    fileKey: z
      .string({ required_error: "fileKey is required" })
      .min(1, "fileKey cannot be empty"),
  }),
});

export type DeleteMediaInput = z.infer<typeof deleteMediaSchema>;
