import { number, object, string, z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createChildSchema = object({
  body: object({
    firstName: string().min(1, "First name is required").trim(),
    relationshipType: z
      .enum(["child", "partner", "friend", "family", "self"])
      .optional()
      .default("child"),
    gender: z
      .enum(["girl", "boy", "female", "male", "other"])
      .optional()
      .default("girl"),
    subjectRoleLabel: string().trim().nullable().optional(),
    creatorRoleLabel: string().trim().nullable().optional(),
    birthDate: object({
      year: number().int().min(1900).max(2100),
      monthIndex: number().int().min(0).max(11),
      day: number().int().min(1).max(31),
      isoDate: string().min(1, "ISO date string is required"),
    }),
    coverVolumeTitle: string().nullable().optional(),
    avatarUri: string().nullable().optional(),
  }),
});

export const updateChildSchema = object({
  params: object({
    id: string().regex(objectIdRegex, "Invalid child ID format"),
  }),
  body: object({
    firstName: string().min(1).trim().optional(),
    relationshipType: z
      .enum(["child", "partner", "friend", "family", "self"])
      .optional(),
    gender: z.enum(["girl", "boy", "female", "male", "other"]).optional(),
    subjectRoleLabel: string().trim().nullable().optional(),
    creatorRoleLabel: string().trim().nullable().optional(),
    viewerRoleLabel: string().trim().nullable().optional(),
    birthDate: object({
      year: number().int().min(1900).max(2100),
      monthIndex: number().int().min(0).max(11),
      day: number().int().min(1).max(31),
      isoDate: string().min(1),
    }).optional(),
    coverVolumeTitle: string().nullable().optional(),
    avatarUri: string().nullable().optional(),
  }),
});

export const getChildSchema = object({
  params: object({
    id: string().regex(objectIdRegex, "Invalid child ID format"),
  }),
});

export const deleteChildSchema = object({
  params: object({
    id: string().regex(objectIdRegex, "Invalid child ID format"),
  }),
});

export type CreateChildInput = z.infer<typeof createChildSchema>["body"];
export type UpdateChildInput = z.infer<typeof updateChildSchema>["body"];

