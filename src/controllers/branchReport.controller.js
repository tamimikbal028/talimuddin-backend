import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import branchReportServices from "../services/branchReport.service.js";

const getMonthlyReport = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;
  const { year, month } = req.query;

  const { report, entries, students } =
    await branchReportServices.getMonthlyReportService(branchId, userId, {
      year,
      month,
    });

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { report, entries, students },
        "Monthly report fetched successfully"
      )
    );

  return response;
});

const getSavedReportMonths = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { months } =
    await branchReportServices.getSavedReportMonthsService(branchId, userId);

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { months },
        "Saved report months fetched successfully"
      )
    );

  return response;
});

const saveMonthlyReport = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { report, entries } =
    await branchReportServices.saveMonthlyReportService(
      branchId,
      userId,
      req.body
    );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { report, entries },
        "Monthly report saved successfully"
      )
    );

  return response;
});

const deleteMonthlyReport = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;
  const { year, month } = req.query;

  const { deleted } = await branchReportServices.deleteMonthlyReportService(
    branchId,
    userId,
    { year, month }
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(200, { deleted }, "Monthly report deleted successfully")
    );

  return response;
});

const branchReportControllers = {
  getMonthlyReport,
  getSavedReportMonths,
  saveMonthlyReport,
  deleteMonthlyReport,
};

export default branchReportControllers;
