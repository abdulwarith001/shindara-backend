import { z } from "zod";

export const createMemorySchema = z.object({
  body: z.object({
    childId: z
      .string({ required_error: "childId is required" })
      .min(1, "childId cannot be empty"),
    title: z
      .string({ required_error: "title is required" })
      .min(1, "title cannot be empty")
      .max(120, "title must be 120 characters or less"),
    description: z.string().max(1000).optional(),
    locationName: z.string().max(120).optional(),
    occurredAt: z.string().datetime().optional(),
    isFavorite: z.boolean().optional(),
  }),
});

export type CreateMemoryInput = z.infer<typeof createMemorySchema>;

export const getMemoriesSchema = z.object({
  query: z.object({
    childId: z
      .string({ required_error: "childId query parameter is required" })
      .min(1, "childId cannot be empty"),
    search: z.string().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
  }),
});

export type GetMemoriesQuery = z.infer<typeof getMemoriesSchema>["query"];

export const createMomentSchema = z.object({
  params: z.object({
    id: z
      .string({ required_error: "memoryId parameter is required" })
      .min(1, "memoryId cannot be empty"),
  }),
  body: z.object({
    kind: z.enum(["quote", "audio", "image", "video", "text"], {
      required_error: "kind is required",
    }),
    caption: z.string().max(1000).optional(),
    textBody: z.string().max(5000).optional(),
    verbatimQuote: z.string().max(1000).optional(),
    quoteContext: z.string().max(1000).optional(),
    audioDurationSeconds: z.number().positive().optional(),
    waveformPeaks: z.array(z.number()).optional(),
    mediaKey: z.string().optional(),
    mediaUrl: z.string().url().optional(),
    mediaSizeBytes: z.number().positive().optional(),
    mediaMimeType: z.string().optional(),
    mediaWidth: z.number().positive().optional(),
    mediaHeight: z.number().positive().optional(),
    occurredAt: z.string().datetime().optional(),
  }),
});

export type CreateMomentInput = z.infer<typeof createMomentSchema>;

export const getMomentsSchema = z.object({
  query: z.object({
    memoryId: z.string().optional(),
    childId: z.string().optional(),
    kind: z.enum(["quote", "audio", "image", "video", "text"]).optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
  }),
});

export type GetMomentsQuery = z.infer<typeof getMomentsSchema>["query"];

export const updateMemorySchema = z.object({
  params: z.object({
    id: z.string().min(1, "Memory ID is required"),
  }),
  body: z.object({
    title: z.string().min(1).max(120).optional(),
    description: z.string().max(1000).nullable().optional(),
    locationName: z.string().max(120).nullable().optional(),
    occurredAt: z.string().datetime().optional(),
    isFavorite: z.boolean().optional(),
  }),
});

export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;

export const updateMomentSchema = z.object({
  params: z
    .object({
      momentId: z.string().min(1, "Moment ID is required").optional(),
      id: z.string().min(1, "Moment ID is required").optional(),
    })
    .refine((p) => Boolean(p.momentId || p.id), {
      message: "Moment ID is required",
    }),
  body: z.object({
    caption: z.string().max(1000).optional(),
    textBody: z.string().max(5000).optional(),
    verbatimQuote: z.string().max(1000).optional(),
    quoteContext: z.string().max(1000).optional(),
    occurredAt: z.string().datetime().optional(),
  }),
});

export type UpdateMomentInput = z.infer<typeof updateMomentSchema>;

export const mergeMemoriesSchema = z.object({
  body: z.object({
    sourceMemoryIds: z
      .array(z.string().min(1, "Source chapter ID cannot be empty"))
      .min(1, "At least one source chapter ID is required"),
    targetMemoryId: z
      .string({ required_error: "targetMemoryId is required" })
      .min(1, "targetMemoryId cannot be empty"),
    mergedTitle: z.string().max(120).optional(),
    mergedDescription: z.string().max(1000).optional(),
  }),
});

export type MergeMemoriesInput = z.infer<typeof mergeMemoriesSchema>["body"];

