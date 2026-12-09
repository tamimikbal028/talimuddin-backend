import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validate, validateQuery } from "../middlewares/validate.middleware.js";
import {
  reportPeriodQuerySchema,
  upsertStudentReportSchema,
} from "../validators/branchReport.validator.js";
import branchReportControllers from "../controllers/branchReport.controller.js";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router.put(
  "/student",
  validate(upsertStudentReportSchema),
  branchReportControllers.upsertStudentMonthlyReport
);

router
  .route("/student/:memberId")
  .get(branchReportControllers.getStudentReportHistory)
  .delete(
    validateQuery(reportPeriodQuerySchema),
    branchReportControllers.deleteStudentMonthlyReport
  );

export default router;
