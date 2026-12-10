import authRouter from "./auth.routes.js";
import branchRouter from "./branch.routes.js";
import noticeRouter from "./notice.routes.js";
import fileUploadRouter from "./common/fileUpload.routes.js";

import { FEATURE_FLAGS } from "../constants/featureFlags.js";

const healthHandler = (_req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};

const registerRoutes = (app) => {
  // 0. Lightweight Health Check Routes (used by uptime monitors to reduce cold starts)
  app.get("/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  // 1. Always Registered Routes
  app.use("/api/v1/auth", authRouter);

  // 2. Profile & Social Features (Controlled by FEATURE_FLAGS.PROFILE)
  if (FEATURE_FLAGS.PROFILE) {
    app.use("/api/v1/uploads", fileUploadRouter);
  }

  // 3. Other Modular Features (Controlled by their respective flags)
  FEATURE_FLAGS.BRANCH && app.use("/api/v1/branches", branchRouter);
  FEATURE_FLAGS.NOTICE && app.use("/api/v1/notices", noticeRouter);
};

export default registerRoutes;
