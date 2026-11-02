import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import { createUser, findUserById, updateUser } from "../services/user.service";
import { createSession } from "../../session/services/session.services";
import { generateSessionTokens } from "../../../shared/utils/jwt.utils";
import { CreateUserInput, UpdateUserProfileInput } from "../schema/user.schema";

export const registerUserHandler = asyncHandler(
  async (req: Request<{}, {}, CreateUserInput>, res: Response) => {
    const user = await createUser(req.body);

    const session = await createSession(
      String(user._id),
      req.get("user-agent") || "",
      "ios"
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

    return res.status(201).json(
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
        "User registered successfully"
      )
    );
  }
);

export const getCurrentUserHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = res.locals.user._id;
    const user = await findUserById(userId);

    return res.json(
      successResponse(
        { user },
        "Current user fetched successfully"
      )
    );
  }
);

export const updateProfileHandler = asyncHandler(
  async (req: Request<{}, {}, UpdateUserProfileInput>, res: Response) => {
    const userId = res.locals.user._id;
    const updated = await updateUser({ _id: userId }, req.body);

    return res.json(
      successResponse(
        { user: updated },
        "Profile updated successfully"
      )
    );
  }
);

