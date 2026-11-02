import { Request, Response } from "express";
import asyncHandler from "../../../shared/utils/asyncHandler";
import { successResponse } from "../../../shared/utils/response";
import {
  confirmR2Upload,
  deleteMediaByUrl,
  generateCloudinarySignature,
  generateR2PresignedUrl,
} from "../services/media.service";
import {
  ConfirmR2UploadInput,
  CreateCloudinarySignatureInput,
  CreateR2PresignedUrlInput,
  DeleteMediaInput,
  ALLOWED_MIME_TYPES,
} from "../schema/media.schema";
import config from "../../../../config/default";

export const getMediaConfigHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    return res.status(200).json(
      successResponse(
        {
          limits: config.mediaLimits,
          allowedMimeTypes: ALLOWED_MIME_TYPES,
        },
        "Media configuration retrieved successfully"
      )
    );
  }
);

export const createR2PresignedUrlHandler = asyncHandler(
  async (req: Request<{}, {}, CreateR2PresignedUrlInput["body"]>, res: Response) => {
    const userId = String(res.locals.user._id);
    const result = await generateR2PresignedUrl({
      ...req.body,
      userId,
    });

    return res.status(200).json(
      successResponse(result, "Presigned R2 upload URL generated successfully")
    );
  }
);

export const confirmR2UploadHandler = asyncHandler(
  async (req: Request<{}, {}, ConfirmR2UploadInput["body"]>, res: Response) => {
    const result = await confirmR2Upload(req.body.fileKey);

    return res.status(200).json(
      successResponse(result, "R2 upload verified successfully")
    );
  }
);

export const createCloudinarySignatureHandler = asyncHandler(
  async (req: Request<{}, {}, CreateCloudinarySignatureInput["body"]>, res: Response) => {
    const result = generateCloudinarySignature(req.body);

    return res.status(200).json(
      successResponse(result, "Cloudinary upload signature generated successfully")
    );
  }
);

export const deleteMediaHandler = asyncHandler(
  async (req: Request<{}, {}, DeleteMediaInput["body"]>, res: Response) => {
    const deleted = await deleteMediaByUrl(req.body.fileKey);

    return res.status(200).json(
      successResponse({ success: deleted }, "Media asset deleted successfully")
    );
  }
);

