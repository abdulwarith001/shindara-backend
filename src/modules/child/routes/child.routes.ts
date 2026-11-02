import { Router } from "express";
import {
  createChildHandler,
  deleteChildHandler,
  getChildHandler,
  getUserChildrenHandler,
  updateChildHandler,
} from "../controller/child.controller";
import validate from "../../../shared/middlewares/validateResource";
import requireUser from "../../../shared/middlewares/requireUser";
import {
  createChildSchema,
  deleteChildSchema,
  getChildSchema,
  updateChildSchema,
} from "../schema/child.schema";

const router = Router();

// All child endpoints require authenticated user
router.use(requireUser);

router.post("/", validate(createChildSchema), createChildHandler);
router.get("/", getUserChildrenHandler);
router.get("/:id", validate(getChildSchema), getChildHandler);
router.patch("/:id", validate(updateChildSchema), updateChildHandler);
router.delete("/:id", validate(deleteChildSchema), deleteChildHandler);

export default router;

