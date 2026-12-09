import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validate, validateQuery } from "../middlewares/validate.middleware.js";
import {
  createReportLevelSchema,
  reportPeriodQuerySchema,
  upsertStudentReportSchema,
} from "../validators/branchReport.validator.js";
import branchReportControllers from "../controllers/branchReport.controller.js";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router
  .route("/qaida-quran-levels")
  .get(branchReportControllers.getQaidaQuranLevels)
  .post(
    validate(createReportLevelSchema),
    branchReportControllers.createQaidaQuranLevel
  );

router
  .route("/qaida-quran-levels/:levelId")
  .delete(branchReportControllers.deleteQaidaQuranLevel);

router
  .route("/dua-levels")
  .get(branchReportControllers.getDuaLevels)
  .post(
    validate(createReportLevelSchema),
    branchReportControllers.createDuaLevel
  );

router
  .route("/dua-levels/:levelId")
  .delete(branchReportControllers.deleteDuaLevel);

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
