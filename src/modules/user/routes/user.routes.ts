import { Router } from "express";
import {
  getCurrentUserHandler,
  registerUserHandler,
  updateProfileHandler,
} from "../controller/user.controller";
import validate from "../../../shared/middlewares/validateResource";
import {
  createUserSchema,
  updateUserProfileSchema,
} from "../schema/user.schema";
import requireUser from "../../../shared/middlewares/requireUser";

const router = Router();

router.post("/register", validate(createUserSchema), registerUserHandler);
router.get("/me", requireUser, getCurrentUserHandler);
router.patch("/profile", requireUser, validate(updateUserProfileSchema), updateProfileHandler);

export default router;

