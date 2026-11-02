import { FilterQuery, UpdateQuery } from "mongoose";
import { get } from "lodash";
import SessionModel, { SessionDocument } from "../model/session.model";
import UserModel from "../../user/model/user.model";
import { signJwt, verifyJwt } from "../../../shared/utils/jwt.utils";
import config from "../../../../config/default";

export async function createSession(
  userId: string,
  userAgent: string = "",
  platform: "ios" | "android" | "web" = "ios"
) {
  const session = await SessionModel.create({
    user: userId,
    userAgent,
    platform,
  });
  return session.toJSON();
}

export async function findSessions(query: FilterQuery<SessionDocument>) {
  return SessionModel.find(query).lean();
}

export async function updateSession(
  query: FilterQuery<SessionDocument>,
  update: UpdateQuery<SessionDocument>
) {
  return SessionModel.updateOne(query, update);
}

export async function reIssueAccessToken({
  refreshToken,
}: {
  refreshToken: string;
}) {
  const { decoded } = verifyJwt(refreshToken);

  if (!decoded || !get(decoded, "session")) return false;

  const session = await SessionModel.findById(get(decoded, "session"));

  if (!session || !session.valid) return false;

  const user = await UserModel.findById(session.user).lean();

  if (!user) return false;

  const accessToken = signJwt(
    {
      _id: user._id,
      name: user.name,
      email: user.email,
      roleLabel: user.roleLabel,
      avatarUrl: user.avatarUrl,
      session: session._id,
    },
    { expiresIn: config.accessTokenTtl as any }
  );

  return accessToken;
}

