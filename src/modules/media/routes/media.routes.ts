import { Router } from "express";
import {
  confirmR2UploadHandler,
  createCloudinarySignatureHandler,
  createR2PresignedUrlHandler,
  deleteMediaHandler,
  getMediaConfigHandler,
} from "../controller/media.controller";
import validate from "../../../shared/middlewares/validateResource";
import requireUser from "../../../shared/middlewares/requireUser";
import {
  confirmR2UploadSchema,
  createCloudinarySignatureSchema,
  createR2PresignedUrlSchema,
  deleteMediaSchema,
} from "../schema/media.schema";

const router = Router();

// All media endpoints require authenticated user
router.use(requireUser);

// Media configuration & limits
router.get("/config", getMediaConfigHandler);

// Cloudflare R2 direct edge endpoints (Heavy Media)
router.post("/r2/presign", validate(createR2PresignedUrlSchema), createR2PresignedUrlHandler);
router.post("/r2/confirm", validate(confirmR2UploadSchema), confirmR2UploadHandler);

// Delete media asset from storage (R2 or Cloudinary)
router.delete("/", validate(deleteMediaSchema), deleteMediaHandler);

// Cloudinary signature endpoint (Fast UI / Avatars)
router.post("/cloudinary/sign", validate(createCloudinarySignatureSchema), createCloudinarySignatureHandler);

export default router;

