import { Router } from "express";
import requireUser from "../../../shared/middlewares/requireUser";
import validate from "../../../shared/middlewares/validateResource";
import {
  createMemoryHandler,
  createMomentHandler,
  deleteMemoryHandler,
  deleteMomentHandler,
  getMemoriesHandler,
  getMemoryByIdHandler,
  getMomentsHandler,
  mergeMemoriesHandler,
  updateMemoryHandler,
  updateMomentHandler,
} from "../controller/memory.controller";
import {
  createMemorySchema,
  createMomentSchema,
  getMemoriesSchema,
  getMomentsSchema,
  mergeMemoriesSchema,
  updateMemorySchema,
  updateMomentSchema,
} from "../schema/memory.schema";

const router = Router();

// Require authenticated archivist for all memory endpoints
router.use(requireUser);

// Memory routes
router.post("/", validate(createMemorySchema), createMemoryHandler);
router.get("/", validate(getMemoriesSchema), getMemoriesHandler);

// Cross-memory moment queries, updates & deletion
router.post("/merge", validate(mergeMemoriesSchema), mergeMemoriesHandler);
router.get("/moments", validate(getMomentsSchema), getMomentsHandler);
router.patch(
  "/moments/:momentId",
  validate(updateMomentSchema),
  updateMomentHandler
);
router.delete("/moments/:momentId", deleteMomentHandler);

// Specific memory routes
router.get("/:id", getMemoryByIdHandler);
router.patch("/:id", validate(updateMemorySchema), updateMemoryHandler);
router.delete("/:id", deleteMemoryHandler);
router.post("/:id/moments", validate(createMomentSchema), createMomentHandler);

export default router;

