import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import {
  createMemory,
  createMoment,
  deleteMemory,
  deleteMoment,
  getMemoriesByChild,
  getMemoryById,
  getMoments,
  mergeMemories,
  updateMemory,
  updateMoment,
} from "../services/memory.service";
import {
  CreateMemoryInput,
  CreateMomentInput,
  GetMemoriesQuery,
  GetMomentsQuery,
} from "../schema/memory.schema";

export const createMemoryHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const memory = await createMemory(res.locals.user, req.body);
    return res.status(201).json(successResponse(memory, "Memory created successfully"));
  }
);

export const getMemoriesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const childId = String(req.query.childId);
    const search = req.query.search ? String(req.query.search) : undefined;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 10;
    const result = await getMemoriesByChild(childId, { search, page, limit });
    return res.status(200).json(successResponse(result, "Memories retrieved successfully"));
  }
);

export const getMemoryByIdHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const memory = await getMemoryById(String(req.params.id));
    return res.status(200).json(successResponse(memory, "Memory retrieved successfully"));
  }
);

export const deleteMemoryHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteMemory(String(req.params.id), res.locals.user);
    return res.status(200).json(successResponse({ success: true }, "Memory deleted successfully"));
  }
);

export const createMomentHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const moment = await createMoment(res.locals.user, String(req.params.id), req.body);
    return res.status(201).json(successResponse(moment, "Moment added to memory successfully"));
  }
);

export const getMomentsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const moments = await getMoments(req.query as any);
    return res.status(200).json(successResponse(moments, "Moments retrieved successfully"));
  }
);

export const deleteMomentHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteMoment(String(req.params.momentId), res.locals.user);
    return res.status(200).json(successResponse({ success: true }, "Moment deleted successfully"));
  }
);

export const updateMemoryHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const memory = await updateMemory(String(req.params.id), res.locals.user, req.body);
    return res.status(200).json(successResponse(memory, "Memory updated successfully"));
  }
);

export const updateMomentHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const moment = await updateMoment(String(req.params.momentId), res.locals.user, req.body);
    return res.status(200).json(successResponse(moment, "Moment updated successfully"));
  }
);

export const mergeMemoriesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const memory = await mergeMemories(res.locals.user, req.body);
    return res.status(200).json(successResponse(memory, "Chapters merged successfully"));
  }
);
