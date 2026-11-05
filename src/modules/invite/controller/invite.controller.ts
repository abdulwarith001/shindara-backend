import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import {
  cancelInvite,
  claimInviteForExistingUser,
  claimInviteForNewUser,
  createInvite,
  declineInvite,
  findPendingInvitesByInviter,
  lookupInviteByCode,
} from "../services/invite.service";
import {
  CancelInviteInput,
  ClaimExistingInviteInput,
  ClaimNewUserInviteInput,
  DeclineInviteInput,
  GenerateInviteInput,
} from "../schema/invite.schema";

export const generateInviteHandler = asyncHandler(
  async (req: Request<{}, {}, GenerateInviteInput>, res: Response) => {
    const inviterId = res.locals.user._id;
    const inviterName = res.locals.user.name;
    const inviterRole = res.locals.user.roleLabel || "Father";

    const invite = await createInvite(
      inviterId,
      inviterName,
      inviterRole,
      req.body
    );

    return res.status(201).json(
      successResponse(
        { invite },
        "Bearer invite created successfully"
      )
    );
  }
);

export const getPendingInvitesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const inviterId = res.locals.user._id;
    const invites = await findPendingInvitesByInviter(inviterId);

    return res.json(
      successResponse(
        { invites },
        "Pending invites retrieved successfully"
      )
    );
  }
);

export const cancelInviteHandler = asyncHandler(
  async (req: Request<{}, {}, CancelInviteInput>, res: Response) => {
    const userId = res.locals.user._id;
    const invite = await cancelInvite(req.body.code, userId);

    return res.json(
      successResponse(
        { invite },
        "Invite cancelled successfully"
      )
    );
  }
);

export const lookupInviteHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const invite = await lookupInviteByCode(String(req.params.code));

    return res.json(
      successResponse(
        { invite },
        "Invitation details retrieved successfully"
      )
    );
  }
);

export const claimExistingUserHandler = asyncHandler(
  async (req: Request<{}, {}, ClaimExistingInviteInput>, res: Response) => {
    const userId = res.locals.user._id;
    const claimed = await claimInviteForExistingUser(
      req.body.code,
      userId,
      req.body.roleLabel
    );

    return res.json(
      successResponse(
        { invite: claimed.invite, child: claimed.child },
        "Invitation accepted and archive linked successfully"
      )
    );
  }
);

export const claimNewUserHandler = asyncHandler(
  async (req: Request<{}, {}, ClaimNewUserInviteInput>, res: Response) => {
    const result = await claimInviteForNewUser(
      req.body,
      req.get("user-agent") || ""
    );

    return res.status(201).json(
      successResponse(
        result,
        "Profile created and archive joined successfully"
      )
    );
  }
);

export const declineInviteHandler = asyncHandler(
  async (req: Request<{}, {}, DeclineInviteInput>, res: Response) => {
    const userId = res.locals.user?._id ? String(res.locals.user._id) : undefined;
    const result = await declineInvite(req.body.code, userId);

    return res.json(
      successResponse(
        result,
        "Invitation declined successfully"
      )
    );
  }
);

