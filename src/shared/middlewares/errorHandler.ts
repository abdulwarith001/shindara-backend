import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/customErrors";
import logger from "../utils/logger";

const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      status: err.statusCode >= 400 && err.statusCode < 500 ? "fail" : "error",
      message: err.message,
    });
  }

  // MongoDB duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(409).json({
      status: "fail",
      message: `An account with this ${field} already exists.`,
    });
  }

  logger.error(err, "Unhandled Application Error");

  return res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
};

export default errorHandler;

