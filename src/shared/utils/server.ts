import express from "express";
import cors from "cors";
import helmet from "helmet";
import userRoutes from "../../modules/user/routes/user.routes";
import sessionRoutes from "../../modules/session/routes/session.routes";
import inviteRoutes from "../../modules/invite/routes/invite.routes";
import childRoutes from "../../modules/child/routes/child.routes";
import mediaRoutes from "../../modules/media/routes/media.routes";
import memoryRoutes from "../../modules/memory/routes/memory.routes";
import exportRoutes from "../../modules/export/routes/export.routes";
import capsuleRoutes from "../../modules/capsule/routes/capsule.routes";
import deserializeUser from "../middlewares/deserializeUser";

const createServer = () => {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: "*",
      credentials: true,
      exposedHeaders: ["x-access-token", "x-refresh-token"],
    })
  );

  app.set("trust proxy", 1);

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Global user deserialization from JWT access/refresh headers
  app.use(deserializeUser);

  // Health check
  app.get("/health", (req, res) => {
    res.status(200).json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // API Routes
  app.use("/api/user", userRoutes);
  app.use("/api/session", sessionRoutes);
  app.use("/api/invite", inviteRoutes);
  app.use("/api/child", childRoutes);
  app.use("/api/media", mediaRoutes);
  app.use("/api/memory", memoryRoutes);
  app.use("/api/export", exportRoutes);
  app.use("/api/capsule", capsuleRoutes);

  return app;
};

export default createServer;

