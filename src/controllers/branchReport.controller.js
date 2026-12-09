import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import branchReportServices from "../services/branchReport.service.js";

const getQaidaQuranLevels = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { levels } = await branchReportServices.getQaidaQuranLevelsService(
    branchId,
    userId
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { levels },
        "Kaida/Quran levels fetched successfully"
      )
    );
  return response;
});

const createQaidaQuranLevel = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { level } = await branchReportServices.createQaidaQuranLevelService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(
      new ApiResponse(201, { level }, "কায়দা/কুরআন লেভেল তৈরি করা হয়েছে")
    );
  return response;
});

const deleteQaidaQuranLevel = AsyncHandler(async (req, res) => {
  const { branchId, levelId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchReportServices.deleteQaidaQuranLevelService(
    branchId,
    userId,
    levelId
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(200, { deleted }, "কায়দা/কুরআন লেভেল মুছে ফেলা হয়েছে")
    );
  return response;
});

const getDuaLevels = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { levels } = await branchReportServices.getDuaLevelsService(
    branchId,
    userId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { levels }, "Dua levels fetched successfully"));
  return response;
});

const createDuaLevel = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { level } = await branchReportServices.createDuaLevelService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { level }, "দুআ লেভেল তৈরি করা হয়েছে"));
  return response;
});

const deleteDuaLevel = AsyncHandler(async (req, res) => {
  const { branchId, levelId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchReportServices.deleteDuaLevelService(
    branchId,
    userId,
    levelId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "দুআ লেভেল মুছে ফেলা হয়েছে"));
  return response;
});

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
  getQaidaQuranLevels,
  createQaidaQuranLevel,
  deleteQaidaQuranLevel,
  getDuaLevels,
  createDuaLevel,
  deleteDuaLevel,
  upsertStudentMonthlyReport,
  getStudentReportHistory,
  deleteStudentMonthlyReport,
};

export default branchReportControllers;
