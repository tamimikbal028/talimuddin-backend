import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { REPORT_TABLES } from "../constants/report.js";
import { LIBRARY_TABLES } from "../constants/library.js";

const handleReportTableError = (error, fallbackMessage) => {
  if (error?.code === "42P01" || error?.code === "42703") {
    throw new ApiError(
      500,
      "Report table is not up to date in the database. Please run sql_code_folder/migrations/002_add_branch_library_and_reports.sql in Supabase."
    );
  }
  throw new ApiError(500, error?.message || fallbackMessage);
};

const resolveBookReading = async (branchId, bookId, fallbackTitle) => {
  if (!bookId) {
    return {
      resolvedBookId: null,
      resolvedBookTitle: (fallbackTitle || "").trim(),
    };
  }

  const { data: book, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .select("id, title")
    .eq("id", bookId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (error) {
    handleReportTableError(error, "Failed to verify library book");
  }

  if (!book) {
    throw new ApiError(404, "Selected library book not found in this branch");
  }

  return {
    resolvedBookId: book.id,
    resolvedBookTitle: book.title,
  };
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

  const { resolvedBookId, resolvedBookTitle } = await resolveBookReading(
    branchId,
    payload.book_id || null,
    payload.book_reading
  );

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
    qaida_quran: (payload.qaida_quran || "").trim(),
    surah_memorized: (payload.surah_memorized || "").trim(),
    dua: (payload.dua || "").trim(),
    book_id: resolvedBookId,
    book_reading: resolvedBookTitle,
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
      .select(
        `
        *,
        book:branch_library_books!book_id(id, title, author)
      `
      )
      .single();

    if (updateErr) {
      handleReportTableError(updateErr, "Failed to update student report");
    }
    savedReport = updated;
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from(REPORT_TABLES.STUDENT_REPORTS)
      .insert(reportPayload)
      .select(
        `
        *,
        book:branch_library_books!book_id(id, title, author)
      `
      )
      .single();

    if (insertErr) {
      handleReportTableError(insertErr, "Failed to save student report");
    }
    savedReport = inserted;
  }

  const result = { report: savedReport };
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
    .select(
      `
      *,
      book:branch_library_books!book_id(id, title, author)
    `
    )
    .eq("branch_id", branchId)
    .eq("member_id", memberId)
    .order("report_year", { ascending: false })
    .order("report_month", { ascending: false });

  if (error) {
    handleReportTableError(error, "Failed to fetch student report history");
  }

  const reports = rows || [];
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

  const result = { deleted: Boolean(deletedRow) };
  return result;
};

const branchReportServices = {
  upsertStudentMonthlyReportService,
  getStudentReportHistoryService,
  deleteStudentMonthlyReportService,
};

export default branchReportServices;
