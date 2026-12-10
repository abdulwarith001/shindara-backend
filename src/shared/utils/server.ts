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
import { renderDeleteAccountHtml, renderPrivacyPolicyHtml } from "./legalPages";

const createServer = () => {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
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

  // Root service health & metadata
  app.get("/", (req, res) => {
    res.status(200).json({
      name: "Shindara Life Archive API",
      status: "online",
      version: "1.0.0",
      description: "20-Year Heirloom Memory & Vault API",
    });
  });

  // Health check
  app.get("/health", (req, res) => {
    res.status(200).json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Public Legal & Play Store Compliance Pages
  app.get("/privacy", (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(renderPrivacyPolicyHtml());
  });

  app.get("/delete-account", (req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(renderDeleteAccountHtml());
  });

  // Apple App Site Association
  app.get(["/.well-known/apple-app-site-association", "/apple-app-site-association"], (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.json({
      applinks: {
        apps: [],
        details: [
          {
            appID: "com.enigmare.shindara",
            paths: ["/join/*"],
          },
        ],
      },
    });
  });

  // Universal Invite Web Landing & Instant App Launch
  app.get("/join/:code", (req, res) => {
    const rawCode = String(req.params.code || "").trim();
    const cleanCode = rawCode.replace(/[^A-Za-z0-9_-]/g, "").toUpperCase();

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Join Archive • Shindara</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..600;1,9..40,400&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: #FAF7F2;
      color: #1A1612;
      font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #EBE5DC;
      border-radius: 28px;
      padding: 40px 28px;
      max-width: 420px;
      width: 100%;
      text-align: center;
      box-shadow: 0 10px 30px rgba(26, 22, 18, 0.04);
    }
    .symbol {
      width: 64px;
      height: 64px;
      margin: 0 auto 20px auto;
      background: #FAF7F2;
      border: 1.5px solid #C5934B;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'Playfair Display', serif;
      font-size: 26px;
      color: #C5934B;
      font-weight: 700;
    }
    h1 {
      font-family: 'Playfair Display', serif;
      font-size: 26px;
      font-weight: 700;
      color: #1A1612;
      margin-bottom: 12px;
      line-height: 1.25;
    }
    p.subtitle {
      font-size: 15px;
      color: #7A7265;
      line-height: 1.5;
      margin-bottom: 24px;
    }
    .code-box {
      background: #FAF7F2;
      border: 1px dashed #D9D2C7;
      border-radius: 16px;
      padding: 14px 20px;
      margin-bottom: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      cursor: pointer;
      user-select: all;
    }
    .code-text {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 2px;
      color: #1A1612;
    }
    .btn-primary {
      display: block;
      width: 100%;
      background: #C5934B;
      color: #FFFFFF;
      font-size: 16px;
      font-weight: 600;
      padding: 16px 24px;
      border-radius: 9999px;
      text-decoration: none;
      transition: background 0.2s ease, transform 0.1s ease;
      box-shadow: 0 4px 14px rgba(197, 147, 75, 0.28);
    }
    .btn-primary:active {
      transform: scale(0.98);
      background: #B3823B;
    }
    .footer-note {
      margin-top: 24px;
      font-size: 13px;
      color: #9C9488;
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="symbol">✦</div>
    <h1>You're invited to Shindara</h1>
    <p class="subtitle">Join this private 20-year archival vault to preserve childhood moments and future milestone memories.</p>

    <div class="code-box" onclick="navigator.clipboard.writeText('${cleanCode}').then(function(){ alert('Invite code copied: ${cleanCode}'); })">
      <span class="code-text">${cleanCode}</span>
    </div>

    <a href="shindara://join/${cleanCode}" class="btn-primary">Open in Shindara App</a>

    <p class="footer-note">Tapping above will launch Shindara on your device. If Shindara isn't installed yet, copy the code above to enter upon setup.</p>
  </div>

  <script>
    if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
      setTimeout(function() {
        window.location.href = "shindara://join/${cleanCode}";
      }, 350);
    }
  </script>
</body>
</html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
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

