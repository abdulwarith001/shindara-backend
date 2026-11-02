import { object, string, z } from "zod";

export const generateInviteSchema = object({
  body: object({
    childIds: z.array(string()).min(1, "At least one child must be selected"),
    childName: string().min(1, "Child name is required"),
    childBirthYear: z.number().int().optional().default(2026),
    role: z.enum(["Co-Parent", "Family", "Contributor", "Viewer", "Beneficiary"]).default("Co-Parent"),
  }),
});

export const lookupInviteSchema = object({
  params: object({
    code: string().min(4, "Invite code is required").toUpperCase().trim(),
  }),
});

export const claimExistingInviteSchema = object({
  body: object({
    code: string().min(4, "Invite code is required").toUpperCase().trim(),
  }),
});

export const claimNewUserInviteSchema = object({
  body: object({
    code: string().min(4, "Invite code is required").toUpperCase().trim(),
    name: string().min(1, "Full name is required").trim(),
    email: string().email("Valid email is required").toLowerCase().trim(),
    password: string().min(6, "Password must be at least 6 characters"),
    roleLabel: z
      .enum(["Father", "Mother", "Guardian", "Co-Parent", "Family", "Daughter", "Son", "Child"])
      .default("Mother"),
  }),
});

export const declineInviteSchema = object({
  body: object({
    code: string().min(4, "Invite code is required").toUpperCase().trim(),
  }),
});

export const cancelInviteSchema = object({
  body: object({
    code: string().min(4, "Invite code is required").toUpperCase().trim(),
  }),
});

export type GenerateInviteInput = z.infer<typeof generateInviteSchema>["body"];
export type ClaimExistingInviteInput = z.infer<typeof claimExistingInviteSchema>["body"];
export type ClaimNewUserInviteInput = z.infer<typeof claimNewUserInviteSchema>["body"];
export type DeclineInviteInput = z.infer<typeof declineInviteSchema>["body"];
export type CancelInviteInput = z.infer<typeof cancelInviteSchema>["body"];

