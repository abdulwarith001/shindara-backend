import { Router } from "express";
import requireUser from "../../../shared/middlewares/requireUser";
import validate from "../../../shared/middlewares/validateResource";
import {
  createCapsuleHandler,
  getCapsulesForChildHandler,
  getCapsuleByIdHandler,
  updateCapsuleHandler,
  deleteCapsuleHandler,
} from "../controller/capsule.controller";
import {
  createCapsuleSchema,
  updateCapsuleSchema,
} from "../schema/capsule.schema";

const router = Router();

// Require authenticated user for all vault capsule endpoints
router.use(requireUser);

router.post("/:childId", validate(createCapsuleSchema), createCapsuleHandler);
router.get("/child/:childId", getCapsulesForChildHandler);
router.get("/:id", getCapsuleByIdHandler);
router.patch("/:id", validate(updateCapsuleSchema), updateCapsuleHandler);
router.delete("/:id", deleteCapsuleHandler);

export default router;

