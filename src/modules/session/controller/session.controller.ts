import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import { validatePassword } from "../../user/services/user.service";
import {
  createSession,
  findSessions,
  updateSession,
} from "../services/session.services";
import { generateSessionTokens } from "../../../shared/utils/jwt.utils";
import { CreateSessionInput } from "../schema/session.schema";

export const createSessionHandler = asyncHandler(
  async (req: Request<{}, {}, CreateSessionInput>, res: Response) => {
    const user = await validatePassword(req.body);

    const session = await createSession(
      String(user._id),
      req.get("user-agent") || "",
      req.body.platform || "ios"
    );

    const { accessToken, refreshToken } = await generateSessionTokens(
      {
        _id: user._id,
        name: user.name,
        email: user.email,
        roleLabel: user.roleLabel,
        avatarUrl: user.avatarUrl,
      },
      session._id
    );

    return res.json(
      successResponse(
        {
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            roleLabel: user.roleLabel,
            avatarUrl: user.avatarUrl,
          },
          accessToken,
          refreshToken,
        },
        "Session created successfully"
      )
    );
  }
);

export const getUserSessionsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = res.locals.user._id;
    const sessions = await findSessions({ user: userId, valid: true });

    return res.json(
      successResponse(
        { sessions },
        "Active sessions fetched successfully"
      )
    );
  }
);

export const deleteSessionHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const sessionId = res.locals.user.session;
    await updateSession({ _id: sessionId }, { valid: false });

    return res.json(
      successResponse(
        { accessToken: null, refreshToken: null },
        "Session terminated successfully"
      )
    );
  }
);

