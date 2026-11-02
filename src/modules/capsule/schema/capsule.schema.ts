import { z } from "zod";

export const createCapsuleSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: "Letter title is required" })
      .min(1, "Letter title cannot be empty")
      .max(120, "Letter title cannot exceed 120 characters"),
    milestone: z
      .string({ required_error: "Unlock milestone is required" })
      .min(1, "Milestone cannot be empty")
      .max(80, "Milestone cannot exceed 80 characters"),
    unlockDate: z
      .string({ required_error: "Unlock date is required" })
      .refine(
        (val) => !isNaN(Date.parse(val)),
        "Invalid ISO date format for unlock date"
      ),
    content: z
      .string({ required_error: "Letter narrative is required" })
      .min(1, "Letter narrative cannot be empty")
      .max(10000, "Letter cannot exceed 10,000 characters"),
    mediaUrl: z.string().url().optional().nullable(),
    mediaKey: z.string().optional().nullable(),
    mediaType: z.enum(["image", "audio"]).optional().nullable(),
  }),
});

export const updateCapsuleSchema = z.object({
  params: z.object({
    id: z.string({ required_error: "Capsule ID is required" }),
  }),
  body: z.object({
    title: z.string().min(1).max(120).optional(),
    milestone: z.string().min(1).max(80).optional(),
    unlockDate: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), "Invalid ISO date format")
      .optional(),
    content: z.string().min(1).max(10000).optional(),
    mediaUrl: z.string().url().optional().nullable(),
    mediaKey: z.string().optional().nullable(),
    mediaType: z.enum(["image", "audio"]).optional().nullable(),
  }),
});

export type CreateCapsuleInput = z.infer<typeof createCapsuleSchema>["body"];
export type UpdateCapsuleInput = z.infer<typeof updateCapsuleSchema>["body"];

