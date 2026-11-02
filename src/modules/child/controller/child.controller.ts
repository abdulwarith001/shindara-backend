import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import {
  createChild,
  deleteChild,
  findChildById,
  findUserChildren,
  updateChild,
} from "../services/child.service";
import { CreateChildInput, UpdateChildInput } from "../schema/child.schema";

export const createChildHandler = asyncHandler(
  async (req: Request<{}, {}, CreateChildInput>, res: Response) => {
    const userId = String(res.locals.user._id);
    const child = await createChild(req.body, userId);

    return res.status(201).json(
      successResponse({ child }, "Child profile created successfully")
    );
  }
);

export const getUserChildrenHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const userId = String(res.locals.user._id);
    const children = await findUserChildren(userId);

    return res.json(
      successResponse({ children }, "Children retrieved successfully")
    );
  }
);

export const getChildHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = String(res.locals.user._id);
    const child = await findChildById(String(req.params.id), userId);

    return res.json(
      successResponse({ child }, "Child profile retrieved successfully")
    );
  }
);

export const updateChildHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = String(res.locals.user._id);
    const updated = await updateChild(
      String(req.params.id),
      userId,
      req.body as UpdateChildInput
    );

    return res.json(
      successResponse({ child: updated }, "Child profile updated successfully")
    );
  }
);

export const deleteChildHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = String(res.locals.user._id);
    await deleteChild(String(req.params.id), userId);

    return res.json(
      successResponse({ success: true }, "Child profile deleted successfully")
    );
  }
);
