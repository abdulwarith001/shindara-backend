import { Router } from "express";
import {
  createSessionHandler,
  deleteSessionHandler,
  getUserSessionsHandler,
} from "../controller/session.controller";
import validate from "../../../shared/middlewares/validateResource";
import { createSessionSchema } from "../schema/session.schema";
import requireUser from "../../../shared/middlewares/requireUser";

const router = Router();

router.post("/create", validate(createSessionSchema), createSessionHandler);
router.get("/list", requireUser, getUserSessionsHandler);
router.delete("/delete", requireUser, deleteSessionHandler);

export default router;

