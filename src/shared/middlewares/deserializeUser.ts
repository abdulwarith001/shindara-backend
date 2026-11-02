import { NextFunction, Request, Response } from "express";
import { get } from "lodash";
import { verifyJwt } from "../utils/jwt.utils";
import SessionModel from "../../modules/session/model/session.model";
import { reIssueAccessToken } from "../../modules/session/services/session.services";

const deserializeUser = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const accessToken = get(req, "headers.authorization", "").replace(
    /^Bearer\s/,
    ""
  );

  let refreshToken = get(req, "headers.x-refresh");
  refreshToken = Array.isArray(refreshToken) ? refreshToken[0] : refreshToken;

  if (!accessToken) {
    return next();
  }

  const { decoded, expired } = verifyJwt(accessToken);

  if (decoded) {
    const sessionId = get(decoded, "session");
    const session = await SessionModel.findById(sessionId);

    if (!session || !session.valid) {
      return next();
    }

    res.locals.user = decoded;
    return next();
  }

  if (expired && refreshToken) {
    try {
      const newAccessToken = await reIssueAccessToken({ refreshToken });

      if (newAccessToken) {
        res.setHeader("x-access-token", newAccessToken);

        const { decoded: newDecoded } = verifyJwt(newAccessToken);
        res.locals.user = newDecoded;
      }
    } catch {
      // Graceful failover to requireUser
    }
  }

  return next();
};

export default deserializeUser;

