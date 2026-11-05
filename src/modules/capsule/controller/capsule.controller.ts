import { Request, Response } from "express";
import {
  createCapsule,
  getCapsulesForChild,
  getCapsuleById,
  updateCapsule,
  deleteCapsule,
} from "../services/capsule.service";
import { CreateCapsuleInput, UpdateCapsuleInput } from "../schema/capsule.schema";

export async function createCapsuleHandler(
  req: Request<{ childId: string }, {}, CreateCapsuleInput>,
  res: Response
) {
  try {
    const rawChildId = req.params.childId;
    const childId = Array.isArray(rawChildId) ? rawChildId[0] : rawChildId;
    const user = res.locals.user;

    if (!user?._id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const authorName = user.name || "Family Member";
    const authorRole = user.roleLabel || user.roleTitle || user.role || "Archivist";

    const capsule = await createCapsule(
      childId,
      String(user._id),
      authorName,
      authorRole,
      req.body
    );

    res.status(201).json({
      message: "Letter sealed successfully in vault",
      data: capsule,
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({
      message: err.message || "Failed to seal letter in vault",
    });
  }
}

export async function getCapsulesForChildHandler(
  req: Request<{ childId: string }>,
  res: Response
) {
  try {
    const rawChildId = req.params.childId;
    const childId = Array.isArray(rawChildId) ? rawChildId[0] : rawChildId;
    const user = res.locals.user;

    if (!user?._id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const capsules = await getCapsulesForChild(childId, String(user._id));

    res.status(200).json({
      data: capsules,
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({
      message: err.message || "Failed to retrieve time capsule notes",
    });
  }
}

export async function getCapsuleByIdHandler(
  req: Request<{ id: string }>,
  res: Response
) {
  try {
    const rawId = req.params.id;
    const capsuleId = Array.isArray(rawId) ? rawId[0] : rawId;
    const user = res.locals.user;

    if (!user?._id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const capsule = await getCapsuleById(capsuleId, String(user._id));

    res.status(200).json({
      data: capsule,
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({
      message: err.message || "Failed to retrieve time capsule note",
    });
  }
}

export async function updateCapsuleHandler(
  req: Request<{ id: string }, {}, UpdateCapsuleInput>,
  res: Response
) {
  try {
    const rawId = req.params.id;
    const capsuleId = Array.isArray(rawId) ? rawId[0] : rawId;
    const user = res.locals.user;

    if (!user?._id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const updated = await updateCapsule(capsuleId, String(user._id), req.body);

    res.status(200).json({
      message: "Time capsule note updated successfully",
      data: updated,
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({
      message: err.message || "Failed to update time capsule note",
    });
  }
}

export async function deleteCapsuleHandler(
  req: Request<{ id: string }>,
  res: Response
) {
  try {
    const rawId = req.params.id;
    const capsuleId = Array.isArray(rawId) ? rawId[0] : rawId;
    const user = res.locals.user;

    if (!user?._id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    const result = await deleteCapsule(capsuleId, String(user._id));

    res.status(200).json({
      message: "Time capsule note deleted from vault",
      data: result,
    });
  } catch (err: any) {
    res.status(err.statusCode || 500).json({
      message: err.message || "Failed to delete time capsule note",
    });
  }
}

