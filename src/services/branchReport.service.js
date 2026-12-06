import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { REPORT_TABLES } from "../constants/report.js";

const handleReportTableError = (error, fallbackMessage) => {
  if (error?.code === "42P01") {
    throw new ApiError(
      500,
      "Report tables are not set up in the database yet. Please run add_branch_monthly_reports.sql in Supabase."
    );
  }
  throw new ApiError(500, error?.message || fallbackMessage);
};

// Verify branch exists and user has management access (Branch Admin, Moderator, or App Admin)
const requireBranchManagement = async (branchId, userId) => {
  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .select("id, name, is_deleted")
    .eq("id", branchId)
    .maybeSingle();

  if (branchError || !branch || branch.is_deleted) {
    throw new ApiError(404, "Branch not found or has been deleted");
  }

  const { data: user } = await supabase
    .from("users")
    .select("user_type")
    .eq("id", userId)
    .maybeSingle();

  const isAppAdmin = user?.user_type === "ADMIN";

  const { data: membership } = await supabase
    .from("branch_memberships")
    .select("is_admin, is_moderator")
    .eq("branch_id", branchId)
    .eq("user_id", userId)
    .eq("is_deleted", false)
    .maybeSingle();

  const isAdmin = membership?.is_admin === true;
  const isModerator = membership?.is_moderator === true;

  if (!isAdmin && !isAppAdmin && !isModerator) {
    throw new ApiError(
      403,
      "Only branch administrators, moderators, or app administrators can access branch reports"
    );
  }

  const access = { branch, isAdmin, isAppAdmin, isModerator };
  return access;
};

// Fetch active branch students sorted by serial_no ascending (nulls last), then created_at
const fetchBranchStudents = async (branchId) => {
  const { data: rows, error } = await supabase
    .from("branch_memberships")
    .select(
      "id, user_id, serial_no, name, created_at, user:users!user_id(id, full_name)"
    )
    .eq("branch_id", branchId)
    .eq("is_deleted", false)
    .eq("is_admin", false)
    .eq("is_moderator", false)
    .order("serial_no", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  if (error) {
    throw new ApiError(500, error.message || "Failed to fetch branch students");
  }

  const students = (rows || []).map((row) => {
    const isManual = !row.user_id;
    const studentName = isManual
      ? row.name || "Unnamed Student"
      : row.user?.full_name || row.name || "Unnamed Student";
    const admissionNo =
      row.serial_no !== null && row.serial_no !== undefined
        ? String(row.serial_no)
        : "";

    return {
      member_id: row.id,
      admission_no: admissionNo,
      student_name: studentName,
    };
  });

  return students;
};

const getMonthlyReportService = async (branchId, userId, { year, month }) => {
  await requireBranchManagement(branchId, userId);

  const reportYear = Number(year);
  const reportMonth = Number(month);

  const { data: reportRow, error: reportErr } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .select("*")
    .eq("branch_id", branchId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .maybeSingle();

  if (reportErr) {
    handleReportTableError(reportErr, "Failed to fetch monthly report");
  }

  let entries = [];
  if (reportRow) {
    const { data: entryRows, error: entriesErr } = await supabase
      .from(REPORT_TABLES.ENTRIES)
      .select("*")
      .eq("report_id", reportRow.id)
      .order("row_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (entriesErr) {
      handleReportTableError(entriesErr, "Failed to fetch report entries");
    }

    entries = entryRows || [];
  }

  const students = await fetchBranchStudents(branchId);

  const result = {
    report: reportRow || null,
    entries,
    students,
  };
  return result;
};

const getSavedReportMonthsService = async (branchId, userId) => {
  await requireBranchManagement(branchId, userId);

  const { data: rows, error } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .select(
      "id, report_year, report_month, group_name, total_teaching_days, updated_at"
    )
    .eq("branch_id", branchId)
    .order("report_year", { ascending: false })
    .order("report_month", { ascending: false });

  if (error) {
    handleReportTableError(error, "Failed to fetch saved report months");
  }

  const months = rows || [];
  return { months };
};

const saveMonthlyReportService = async (branchId, userId, payload) => {
  await requireBranchManagement(branchId, userId);

  const reportYear = Number(payload.report_year);
  const reportMonth = Number(payload.report_month);

  const { data: existingReport, error: existingErr } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .select("id, created_by")
    .eq("branch_id", branchId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .maybeSingle();

  if (existingErr) {
    handleReportTableError(existingErr, "Failed to check existing report");
  }

  const reportHeaderData = {
    branch_id: branchId,
    report_year: reportYear,
    report_month: reportMonth,
    group_name: (payload.group_name || "").trim(),
    total_teaching_days: Number(payload.total_teaching_days) || 0,
    teacher_name: (payload.teacher_name || "").trim(),
    report_date: (payload.report_date || "").trim(),
    supervisor_name: (payload.supervisor_name || "").trim(),
    created_by: existingReport?.created_by || userId,
    updated_by: userId,
  };

  let savedReport = null;
  if (existingReport) {
    const { data: updated, error: updateErr } = await supabase
      .from(REPORT_TABLES.REPORTS)
      .update(reportHeaderData)
      .eq("id", existingReport.id)
      .select("*")
      .single();

    if (updateErr) {
      handleReportTableError(updateErr, "Failed to update monthly report");
    }
    savedReport = updated;
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from(REPORT_TABLES.REPORTS)
      .insert(reportHeaderData)
      .select("*")
      .single();

    if (insertErr) {
      handleReportTableError(insertErr, "Failed to create monthly report");
    }
    savedReport = inserted;
  }

  // Replace entries cleanly for this report
  const { error: deleteErr } = await supabase
    .from(REPORT_TABLES.ENTRIES)
    .delete()
    .eq("report_id", savedReport.id);

  if (deleteErr) {
    handleReportTableError(deleteErr, "Failed to update report entries");
  }

  const rawEntries = Array.isArray(payload.entries) ? payload.entries : [];
  const rowsToInsert = rawEntries
    .filter((entry) => {
      const hasContent =
        Boolean(entry.member_id) ||
        Boolean((entry.admission_no || "").trim()) ||
        Boolean((entry.student_name || "").trim()) ||
        Boolean((entry.attendance || "").trim()) ||
        Boolean((entry.qaida_quran || "").trim()) ||
        Boolean((entry.surah_memorized || "").trim()) ||
        Boolean((entry.dua || "").trim()) ||
        Boolean((entry.other_lessons || "").trim()) ||
        Boolean((entry.book_reading || "").trim()) ||
        Boolean((entry.remarks || "").trim());
      return hasContent;
    })
    .map((entry, idx) => ({
      report_id: savedReport.id,
      branch_id: branchId,
      member_id: entry.member_id || null,
      row_order: idx + 1,
      admission_no: (entry.admission_no || "").trim(),
      student_name: (entry.student_name || "").trim(),
      attendance: (entry.attendance || "").trim(),
      qaida_quran: (entry.qaida_quran || "").trim(),
      surah_memorized: (entry.surah_memorized || "").trim(),
      dua: (entry.dua || "").trim(),
      other_lessons: (entry.other_lessons || "").trim(),
      book_reading: (entry.book_reading || "").trim(),
      remarks: (entry.remarks || "").trim(),
    }));

  let savedEntries = [];
  if (rowsToInsert.length > 0) {
    const { data: insertedEntries, error: entriesInsertErr } = await supabase
      .from(REPORT_TABLES.ENTRIES)
      .insert(rowsToInsert)
      .select("*")
      .order("row_order", { ascending: true });

    if (entriesInsertErr) {
      handleReportTableError(
        entriesInsertErr,
        "Failed to save monthly report entries"
      );
    }

    savedEntries = insertedEntries || [];
  }

  const result = {
    report: savedReport,
    entries: savedEntries,
  };
  return result;
};

const deleteMonthlyReportService = async (
  branchId,
  userId,
  { year, month }
) => {
  await requireBranchManagement(branchId, userId);

  const reportYear = Number(year);
  const reportMonth = Number(month);

  const { error } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .delete()
    .eq("branch_id", branchId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth);

  if (error) {
    handleReportTableError(error, "Failed to delete monthly report");
  }

  const result = { deleted: true };
  return result;
};

const branchReportServices = {
  getMonthlyReportService,
  getSavedReportMonthsService,
  saveMonthlyReportService,
  deleteMonthlyReportService,
};

export default branchReportServices;
