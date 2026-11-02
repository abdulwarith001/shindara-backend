import { NextFunction, Request, Response } from "express";
import { AnyZodObject, ZodError } from "zod";

const validate =
  (schema: AnyZodObject) =>
  (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      return next();
    } catch (e: any) {
      if (e instanceof ZodError) {
        return res.status(400).json({
          status: "fail",
          message: "Validation error",
          errors: e.errors,
        });
      }
      return res.status(400).json({
        status: "fail",
        message: "Invalid request payload",
      });
    }
  };

export default validate;

