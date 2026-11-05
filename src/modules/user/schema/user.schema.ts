import { object, string, z } from "zod";

export const createUserSchema = object({
  body: object({
    name: string().min(1, "Name is required").trim(),
    email: string().email("Valid email is required").toLowerCase().trim(),
    password: string().min(6, "Password must be at least 6 characters"),
    roleLabel: string().min(1).trim().default("Archivist"),
    avatarUrl: string().url().optional(),
  }),
});

export const updateUserProfileSchema = object({
  body: object({
    name: string().min(1).trim().optional(),
    roleLabel: string().min(1).trim().optional(),
    avatarUrl: string().url().optional(),
    childId: string().optional(),
  }),
});

export type CreateUserInput = z.infer<typeof createUserSchema>["body"];
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>["body"];

