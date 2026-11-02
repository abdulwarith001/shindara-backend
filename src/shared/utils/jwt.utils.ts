import jwt from "jsonwebtoken";
import config from "../../../config/default";

const privateKey = (config.privateKey || "").replace(/\\n/g, "\n");
const publicKey = (config.publicKey || "").replace(/\\n/g, "\n");

export function signJwt(object: Object, options?: jwt.SignOptions) {
  return jwt.sign(object, privateKey, {
    ...(options && options),
    algorithm: "RS256",
  });
}

export function verifyJwt(token: string) {
  try {
    const decoded = jwt.verify(token, publicKey, {
      algorithms: ["RS256"],
    });

    return {
      valid: true,
      expired: false,
      decoded,
    };
  } catch (error: any) {
    const isExpired = error.name === "TokenExpiredError";
    return {
      valid: false,
      expired: isExpired,
      decoded: null,
    };
  }
}

export async function generateSessionTokens(user: any, sessionId: any) {
  const accessToken = signJwt(
    {
      ...user,
      session: sessionId,
    },
    {
      expiresIn: config.accessTokenTtl as any,
    }
  );

  const refreshToken = signJwt(
    {
      ...user,
      session: sessionId,
    },
    {
      expiresIn: config.refreshTokenTtl as any,
    }
  );

  return { accessToken, refreshToken };
}
