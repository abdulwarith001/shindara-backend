import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { AppError } from "../../../shared/utils/customErrors";
import {
  generateExportDownloadUrl,
  getExportJobById,
  getLatestChildExport,
  requestChildExport,
} from "../services/export.service";

/**
 * Initiate an export job for a child.
 * POST /api/export/:childId
 */
export async function requestExportHandler(req: Request, res: Response) {
  const userId = res.locals.user?._id;
  const rawChildId = req.params.childId;
  const childId = Array.isArray(rawChildId) ? rawChildId[0] : rawChildId;

  if (!userId) {
    throw new AppError("Authentication required", StatusCodes.UNAUTHORIZED);
  }
  if (!childId) {
    throw new AppError("Child ID is required", StatusCodes.BAD_REQUEST);
  }

  const job = await requestChildExport({ childId, userId });

  return res.status(StatusCodes.ACCEPTED).json({
    success: true,
    message: "Archival export job queued in background",
    data: job,
  });
}

/**
 * Get latest export status for a child.
 * GET /api/export/:childId/status
 */
export async function getExportStatusHandler(req: Request, res: Response) {
  const rawChildId = req.params.childId;
  const childId = Array.isArray(rawChildId) ? rawChildId[0] : rawChildId;

  if (!childId) {
    throw new AppError("Child ID is required", StatusCodes.BAD_REQUEST);
  }

  const job = await getLatestChildExport(childId);

  // If completed and r2Key is present, ensure fresh download URL
  if (job && job.status === "completed" && job.r2Key) {
    try {
      job.downloadUrl = await generateExportDownloadUrl(job.r2Key);
    } catch {
      // Keep existing URL if fresh signing fails
    }
  }

  return res.status(StatusCodes.OK).json({
    success: true,
    data: job,
  });
}

/**
 * Download the generated export archive.
 * GET /api/export/:jobId/download
 */
export async function downloadExportHandler(req: Request, res: Response) {
  const rawJobId = req.params.jobId;
  const jobId = Array.isArray(rawJobId) ? rawJobId[0] : rawJobId;

  if (!jobId) {
    throw new AppError("Job ID is required", StatusCodes.BAD_REQUEST);
  }

  const job = await getExportJobById(jobId);

  if (!job) {
    throw new AppError("Export job not found", StatusCodes.NOT_FOUND);
  }

  if (job.status !== "completed" || !job.r2Key) {
    throw new AppError(
      `Export archive is not ready yet. Current status: ${job.status}`,
      StatusCodes.CONFLICT
    );
  }

  const freshDownloadUrl = await generateExportDownloadUrl(job.r2Key);

  // Redirect client to Cloudflare R2 presigned download stream
  return res.redirect(freshDownloadUrl);
}
