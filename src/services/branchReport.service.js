import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { REPORT_TABLES } from "../constants/report.js";
import { LIBRARY_TABLES } from "../constants/library.js";

const REPORT_SELECT_WITH_RELATIONS = `
  *,
  book:branch_library_books!book_id(id, title, author),
  qaida_quran_level:branch_qaida_quran_levels!qaida_quran_level_id(id, name),
  dua_level:branch_dua_levels!dua_level_id(id, name)
`;

const handleReportTableError = (error, fallbackMessage, duplicateMessage) => {
  if (error?.code === "42P01" || error?.code === "42703") {
    throw new ApiError(
      500,
      "Report tables or columns are not up to date in the database. Please run sql_code_folder/migrations/006_add_branch_report_levels.sql in Supabase."
    );
  }
  if (error?.code === "23505") {
    throw new ApiError(
      409,
      duplicateMessage || "এই নামের লেভেল ইতোমধ্যেই এই শাখায় আছে"
    );
  }
  throw new ApiError(500, error?.message || fallbackMessage);
};

// Shared helpers for branch-scoped report level tables (Kaida/Quran & Dua)
const listBranchLevels = async (tableName, branchId, userId, entityLabel) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    `Only branch admins or app admins can access branch ${entityLabel}`
  );

  const { data: rows, error } = await supabase
    .from(tableName)
    .select("*")
    .eq("branch_id", branchId)
    .order("name", { ascending: true });

  if (error) {
    handleReportTableError(error, `Failed to fetch ${entityLabel}`);
  }

  return rows || [];
};

const createBranchLevel = async (
  tableName,
  branchId,
  userId,
  name,
  duplicateMessage,
  entityLabel
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    `Only branch admins or app admins can create branch ${entityLabel}`
  );

  const { data: row, error } = await supabase
    .from(tableName)
    .insert({
      branch_id: branchId,
      name: name.trim(),
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) {
    handleReportTableError(
      error,
      `Failed to create ${entityLabel}`,
      duplicateMessage
    );
  }

  return row;
};

const deleteBranchLevel = async (
  tableName,
  branchId,
  userId,
  levelId,
  notFoundMessage,
  entityLabel
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    `Only branch admins or app admins can delete branch ${entityLabel}`
  );

  const { data: deletedRow, error } = await supabase
    .from(tableName)
    .delete()
    .eq("id", levelId)
    .eq("branch_id", branchId)
    .select("id")
    .maybeSingle();

  if (error) {
    handleReportTableError(error, `Failed to delete ${entityLabel}`);
  }
  if (!deletedRow) {
    throw new ApiError(404, notFoundMessage);
  }

  return true;
};

const resolveBranchLevelId = async (
  tableName,
  branchId,
  levelId,
  fallbackText,
  notFoundMessage
) => {
  if (!levelId) {
    return {
      resolvedLevelId: null,
      resolvedLevelName: (fallbackText || "").trim(),
    };
  }

  const { data: levelRow, error } = await supabase
    .from(tableName)
    .select("id, name")
    .eq("id", levelId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (error) {
    handleReportTableError(error, "Failed to verify branch report level");
  }
  if (!levelRow) {
    throw new ApiError(404, notFoundMessage);
  }

  return {
    resolvedLevelId: levelRow.id,
    resolvedLevelName: levelRow.name,
  };
};

const resolveBooksReading = async (
  branchId,
  rawBookIds,
  legacyBookId,
  fallbackTitle
) => {
  const inputIds =
    Array.isArray(rawBookIds) && rawBookIds.length > 0
      ? rawBookIds
      : legacyBookId
        ? [legacyBookId]
        : [];

  const uniqueIds = [...new Set(inputIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return {
      resolvedBookIds: [],
      resolvedPrimaryBookId: null,
      resolvedBookReading: (fallbackTitle || "").trim(),
    };
  }

  const { data: books, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .select("id, title")
    .eq("branch_id", branchId)
    .in("id", uniqueIds);

  if (error) {
    handleReportTableError(error, "Failed to verify library books");
  }

  const bookMap = new Map((books || []).map((b) => [b.id, b.title]));
  const missing = uniqueIds.find((id) => !bookMap.has(id));
  if (missing) {
    throw new ApiError(404, "Selected library book not found in this branch");
  }

  const orderedTitles = uniqueIds.map((id) => bookMap.get(id)).filter(Boolean);

  return {
    resolvedBookIds: uniqueIds,
    resolvedPrimaryBookId: uniqueIds[0] || null,
    resolvedBookReading: orderedTitles.join(", "),
  };
};

const attachBooksToReports = async (branchId, rows) => {
  const reportList = Array.isArray(rows) ? rows : [];
  if (reportList.length === 0) return [];

  const allIds = new Set();
  reportList.forEach((r) => {
    const ids =
      Array.isArray(r.book_ids) && r.book_ids.length > 0
        ? r.book_ids
        : r.book_id
          ? [r.book_id]
          : [];
    ids.forEach((id) => id && allIds.add(id));
  });

  let bookById = new Map();
  if (allIds.size > 0) {
    const { data: bookRows } = await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .select("id, title, author")
      .eq("branch_id", branchId)
      .in("id", Array.from(allIds));

    bookById = new Map((bookRows || []).map((b) => [b.id, b]));
  }

  return reportList.map((r) => {
    const ids =
      Array.isArray(r.book_ids) && r.book_ids.length > 0
        ? r.book_ids
        : r.book_id
          ? [r.book_id]
          : [];
    const books = ids.map((id) => bookById.get(id)).filter(Boolean);
    return {
      ...r,
      qaida_quran: r.qaida_quran_level?.name || r.qaida_quran || "",
      dua: r.dua_level?.name || r.dua || "",
      book_ids: ids,
      books,
    };
  });
};

// Kaida / Quran Levels
const getQaidaQuranLevelsService = async (branchId, userId) => {
  const levels = await listBranchLevels(
    REPORT_TABLES.QAIDA_QURAN_LEVELS,
    branchId,
    userId,
    "qaida/quran levels"
  );
  const result = { levels };
  return result;
};

const createQaidaQuranLevelService = async (branchId, userId, payload) => {
  const level = await createBranchLevel(
    REPORT_TABLES.QAIDA_QURAN_LEVELS,
    branchId,
    userId,
    payload.name,
    "এই নামের কায়দা/কুরআন লেভেল ইতোমধ্যেই আছে",
    "qaida/quran level"
  );
  const result = { level };
  return result;
};

const deleteQaidaQuranLevelService = async (branchId, userId, levelId) => {
  const deleted = await deleteBranchLevel(
    REPORT_TABLES.QAIDA_QURAN_LEVELS,
    branchId,
    userId,
    levelId,
    "কায়দা/কুরআন লেভেল পাওয়া যায়নি",
    "qaida/quran level"
  );
  const result = { deleted };
  return result;
};

// Dua Levels
const getDuaLevelsService = async (branchId, userId) => {
  const levels = await listBranchLevels(
    REPORT_TABLES.DUA_LEVELS,
    branchId,
    userId,
    "dua levels"
  );
  const result = { levels };
  return result;
};

const createDuaLevelService = async (branchId, userId, payload) => {
  const level = await createBranchLevel(
    REPORT_TABLES.DUA_LEVELS,
    branchId,
    userId,
    payload.name,
    "এই নামের দুআ লেভেল ইতোমধ্যেই আছে",
    "dua level"
  );
  const result = { level };
  return result;
};

const deleteDuaLevelService = async (branchId, userId, levelId) => {
  const deleted = await deleteBranchLevel(
    REPORT_TABLES.DUA_LEVELS,
    branchId,
    userId,
    levelId,
    "দুআ লেভেল পাওয়া যায়নি",
    "dua level"
  );
  const result = { deleted };
  return result;
};

const upsertStudentMonthlyReportService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can add or edit student reports"
  );

  const reportYear = Number(payload.report_year);
  const reportMonth = Number(payload.report_month);
  const memberId = payload.member_id;

  const { data: memberRow, error: memberErr } = await supabase
    .from("branch_memberships")
    .select("id, is_deleted")
    .eq("id", memberId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (memberErr || !memberRow || memberRow.is_deleted) {
    throw new ApiError(404, "Student not found in this branch");
  }

  const [qaidaResolution, duaResolution, bookResolution] = await Promise.all([
    resolveBranchLevelId(
      REPORT_TABLES.QAIDA_QURAN_LEVELS,
      branchId,
      payload.qaida_quran_level_id || null,
      payload.qaida_quran,
      "নির্বাচিত কায়দা/কুরআন লেভেল এই শাখায় পাওয়া যায়নি"
    ),
    resolveBranchLevelId(
      REPORT_TABLES.DUA_LEVELS,
      branchId,
      payload.dua_level_id || null,
      payload.dua,
      "নির্বাচিত দুআ লেভেল এই শাখায় পাওয়া যায়নি"
    ),
    resolveBooksReading(
      branchId,
      payload.book_ids,
      payload.book_id || null,
      payload.book_reading
    ),
  ]);

  const { data: existingReport, error: existingErr } = await supabase
    .from(REPORT_TABLES.STUDENT_REPORTS)
    .select("id, created_by")
    .eq("branch_id", branchId)
    .eq("member_id", memberId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .maybeSingle();

  if (existingErr) {
    handleReportTableError(existingErr, "Failed to check existing student report");
  }

  const reportPayload = {
    branch_id: branchId,
    member_id: memberId,
    report_year: reportYear,
    report_month: reportMonth,
    attendance: (payload.attendance || "").trim(),
    qaida_quran_level_id: qaidaResolution.resolvedLevelId,
    qaida_quran: qaidaResolution.resolvedLevelName,
    surah_memorized: (payload.surah_memorized || "").trim(),
    dua_level_id: duaResolution.resolvedLevelId,
    dua: duaResolution.resolvedLevelName,
    book_id: bookResolution.resolvedPrimaryBookId,
    book_ids: bookResolution.resolvedBookIds,
    book_reading: bookResolution.resolvedBookReading,
    remarks: (payload.remarks || "").trim(),
    created_by: existingReport?.created_by || userId,
    updated_by: userId,
  };

  let savedReport = null;
  if (existingReport) {
    const { data: updated, error: updateErr } = await supabase
      .from(REPORT_TABLES.STUDENT_REPORTS)
      .update(reportPayload)
      .eq("id", existingReport.id)
      .select(REPORT_SELECT_WITH_RELATIONS)
      .single();

    if (updateErr) {
      handleReportTableError(updateErr, "Failed to update student report");
    }
    savedReport = updated;
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from(REPORT_TABLES.STUDENT_REPORTS)
      .insert(reportPayload)
      .select(REPORT_SELECT_WITH_RELATIONS)
      .single();

    if (insertErr) {
      handleReportTableError(insertErr, "Failed to save student report");
    }
    savedReport = inserted;
  }

  const enriched = await attachBooksToReports(branchId, [savedReport]);
  const result = { report: enriched[0] };
  return result;
};

const getStudentReportHistoryService = async (branchId, userId, memberId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can view student report history"
  );

  const { data: rows, error } = await supabase
    .from(REPORT_TABLES.STUDENT_REPORTS)
    .select(REPORT_SELECT_WITH_RELATIONS)
    .eq("branch_id", branchId)
    .eq("member_id", memberId)
    .order("report_year", { ascending: false })
    .order("report_month", { ascending: false });

  if (error) {
    handleReportTableError(error, "Failed to fetch student report history");
  }

  const reports = await attachBooksToReports(branchId, rows || []);
  const result = { reports };
  return result;
};

const deleteStudentMonthlyReportService = async (
  branchId,
  userId,
  memberId,
  { year, month }
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can delete student reports"
  );

  const reportYear = Number(year);
  const reportMonth = Number(month);

  const { data: deletedRow, error: deleteErr } = await supabase
    .from(REPORT_TABLES.STUDENT_REPORTS)
    .delete()
    .eq("branch_id", branchId)
    .eq("member_id", memberId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .select("id")
    .maybeSingle();

  if (deleteErr) {
    handleReportTableError(deleteErr, "Failed to delete student report");
  }
  if (!deletedRow) {
    throw new ApiError(404, "Student monthly report not found");
  }

  const result = { deleted: true };
  return result;
};

const branchReportServices = {
  getQaidaQuranLevelsService,
  createQaidaQuranLevelService,
  deleteQaidaQuranLevelService,
  getDuaLevelsService,
  createDuaLevelService,
  deleteDuaLevelService,
  upsertStudentMonthlyReportService,
  getStudentReportHistoryService,
  deleteStudentMonthlyReportService,
};

export default branchReportServices;
