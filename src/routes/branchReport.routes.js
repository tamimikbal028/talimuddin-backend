import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validate, validateQuery } from "../middlewares/validate.middleware.js";
import {
  reportPeriodQuerySchema,
  saveMonthlyReportSchema,
  upsertStudentReportSchema,
} from "../validators/branchReport.validator.js";
import branchReportControllers from "../controllers/branchReport.controller.js";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router.get("/months", branchReportControllers.getSavedReportMonths);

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

router
  .route("/")
  .get(
    validateQuery(reportPeriodQuerySchema),
    branchReportControllers.getMonthlyReport
  )
  .put(
    validate(saveMonthlyReportSchema),
    branchReportControllers.saveMonthlyReport
  )
  .delete(
    validateQuery(reportPeriodQuerySchema),
    branchReportControllers.deleteMonthlyReport
  );

export default router;
