import { Router } from "express";
import {
  cancelInviteHandler,
  claimExistingUserHandler,
  claimNewUserHandler,
  declineInviteHandler,
  generateInviteHandler,
  getPendingInvitesHandler,
  lookupInviteHandler,
} from "../controller/invite.controller";
import validate from "../../../shared/middlewares/validateResource";
import {
  cancelInviteSchema,
  claimExistingInviteSchema,
  claimNewUserInviteSchema,
  declineInviteSchema,
  generateInviteSchema,
  lookupInviteSchema,
} from "../schema/invite.schema";
import requireUser from "../../../shared/middlewares/requireUser";

const router = Router();

// 1. Generate one-time bearer invite (Authenticated parent only)
router.post(
  "/generate",
  requireUser,
  validate(generateInviteSchema),
  generateInviteHandler
);

// 2. Get active pending invites created by user (Authenticated parent only)
router.get(
  "/pending",
  requireUser,
  getPendingInvitesHandler
);

// 3. Cancel / revoke pending invite (Authenticated parent only)
router.post(
  "/cancel",
  requireUser,
  validate(cancelInviteSchema),
  cancelInviteHandler
);

// 4. Lookup invite details (Public / Guest accessible)
router.get(
  "/lookup/:code",
  validate(lookupInviteSchema),
  lookupInviteHandler
);

// 5. Claim invite as already-authenticated user
router.post(
  "/claim/existing",
  requireUser,
  validate(claimExistingInviteSchema),
  claimExistingUserHandler
);

// 6. Claim invite as new user (Profile creation with zero child setup friction)
router.post(
  "/claim/new-user",
  validate(claimNewUserInviteSchema),
  claimNewUserHandler
);

// 7. Decline invitation
router.post(
  "/decline",
  validate(declineInviteSchema),
  declineInviteHandler
);

export default router;

