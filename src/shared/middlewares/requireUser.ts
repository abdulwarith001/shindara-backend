import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/customErrors";

const requireUser = (req: Request, res: Response, next: NextFunction) => {
  const user = res.locals.user;

  if (!user) {
    throw new AppError("Authentication required. Please sign in.", 401);
  }

  return next();
};

export default requireUser;

