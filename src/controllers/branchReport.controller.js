import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import branchReportServices from "../services/branchReport.service.js";

const upsertStudentMonthlyReport = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { report } = await branchReportServices.upsertStudentMonthlyReportService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { report },
        "শিক্ষার্থীর মাসিক রিপোর্ট সংরক্ষণ করা হয়েছে"
      )
    );

  return response;
});

const getStudentReportHistory = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const userId = req.user.id;

  const { reports } =
    await branchReportServices.getStudentReportHistoryService(
      branchId,
      userId,
      memberId
    );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { reports },
        "Student report history fetched successfully"
      )
    );

  return response;
});

const deleteStudentMonthlyReport = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const userId = req.user.id;
  const { year, month } = req.query;

  const { deleted } =
    await branchReportServices.deleteStudentMonthlyReportService(
      branchId,
      userId,
      memberId,
      { year, month }
    );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { deleted },
        "শিক্ষার্থীর মাসিক রিপোর্ট মুছে ফেলা হয়েছে"
      )
    );

  return response;
});

const branchReportControllers = {
  upsertStudentMonthlyReport,
  getStudentReportHistory,
  deleteStudentMonthlyReport,
};

export default branchReportControllers;
