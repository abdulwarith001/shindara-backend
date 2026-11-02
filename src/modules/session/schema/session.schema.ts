import { object, string, z } from "zod";

export const createSessionSchema = object({
  body: object({
    email: string().email("Valid email is required").toLowerCase().trim(),
    password: string().min(1, "Password is required"),
    platform: z.enum(["ios", "android", "web"]).optional().default("ios"),
  }),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>["body"];

