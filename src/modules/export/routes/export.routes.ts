import { Router } from "express";
import requireUser from "../../../shared/middlewares/requireUser";
import {
  downloadExportHandler,
  getExportStatusHandler,
  requestExportHandler,
} from "../controller/export.controller";

const router = Router();

// Downloading via signed redirect (can be requested by authenticated user or browser)
router.get("/:jobId/download", downloadExportHandler);

// Protected routes
router.use(requireUser);

router.post("/:childId", requestExportHandler);
router.get("/:childId/status", getExportStatusHandler);

export default router;

