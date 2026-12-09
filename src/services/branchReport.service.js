import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { REPORT_TABLES } from "../constants/report.js";
import { LIBRARY_TABLES } from "../constants/library.js";

const handleReportTableError = (error, fallbackMessage) => {
  if (error?.code === "42P01" || error?.code === "42703") {
    throw new ApiError(
      500,
      "Report tables or columns are not up to date in the database. Please run sql_code_folder/migrations/002_add_branch_library_and_reports.sql in Supabase."
    );
  }
  throw new ApiError(500, error?.message || fallbackMessage);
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

const getMonthlyReportService = async (branchId, userId, { year, month }) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can access branch reports"
  );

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
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can access branch reports"
  );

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
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can save branch reports"
  );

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
        Boolean(entry.book_id) ||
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
      book_id: entry.book_id || null,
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

const upsertStudentMonthlyReportService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can add or edit student reports"
  );

  const reportYear = Number(payload.report_year);
  const reportMonth = Number(payload.report_month);
  const memberId = payload.member_id;

  // Verify target student belongs to this branch
  const { data: memberRow, error: memberErr } = await supabase
    .from("branch_memberships")
    .select(
      "id, user_id, serial_no, name, is_deleted, user:users!user_id(id, full_name)"
    )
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

  // Ensure parent monthly report exists
  let { data: parentReport, error: reportFetchErr } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .select("*")
    .eq("branch_id", branchId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .maybeSingle();

  if (reportFetchErr) {
    handleReportTableError(reportFetchErr, "Failed to fetch monthly report");
  }

  if (!parentReport) {
    const { data: createdReport, error: createReportErr } = await supabase
      .from(REPORT_TABLES.REPORTS)
      .insert({
        branch_id: branchId,
        report_year: reportYear,
        report_month: reportMonth,
        created_by: userId,
        updated_by: userId,
      })
      .select("*")
      .single();

    if (createReportErr) {
      handleReportTableError(createReportErr, "Failed to initialize monthly report");
    }
    parentReport = createdReport;
  }

  const isManual = !memberRow.user_id;
  const studentName = isManual
    ? memberRow.name || "Unnamed Student"
    : memberRow.user?.full_name || memberRow.name || "Unnamed Student";
  const admissionNo =
    memberRow.serial_no !== null && memberRow.serial_no !== undefined
      ? String(memberRow.serial_no)
      : "";

  const { data: existingEntry, error: existingEntryErr } = await supabase
    .from(REPORT_TABLES.ENTRIES)
    .select("id, row_order")
    .eq("report_id", parentReport.id)
    .eq("member_id", memberId)
    .maybeSingle();

  if (existingEntryErr) {
    handleReportTableError(existingEntryErr, "Failed to check existing student report");
  }

  let nextOrder = existingEntry?.row_order;
  if (!nextOrder) {
    const { count } = await supabase
      .from(REPORT_TABLES.ENTRIES)
      .select("id", { count: "exact", head: true })
      .eq("report_id", parentReport.id);
    nextOrder = (count ?? 0) + 1;
  }

  const entryData = {
    report_id: parentReport.id,
    branch_id: branchId,
    member_id: memberId,
    row_order: nextOrder,
    admission_no: admissionNo,
    student_name: studentName,
    attendance: (payload.attendance || "").trim(),
    qaida_quran: (payload.qaida_quran || "").trim(),
    surah_memorized: (payload.surah_memorized || "").trim(),
    dua: (payload.dua || "").trim(),
    other_lessons: (payload.other_lessons || "").trim(),
    book_id: resolvedBookId,
    book_reading: resolvedBookTitle,
    remarks: (payload.remarks || "").trim(),
  };

  let savedEntry = null;
  if (existingEntry) {
    const { data: updatedEntry, error: updateEntryErr } = await supabase
      .from(REPORT_TABLES.ENTRIES)
      .update(entryData)
      .eq("id", existingEntry.id)
      .select("*")
      .single();

    if (updateEntryErr) {
      handleReportTableError(updateEntryErr, "Failed to update student report");
    }
    savedEntry = updatedEntry;
  } else {
    const { data: insertedEntry, error: insertEntryErr } = await supabase
      .from(REPORT_TABLES.ENTRIES)
      .insert(entryData)
      .select("*")
      .single();

    if (insertEntryErr) {
      handleReportTableError(insertEntryErr, "Failed to save student report");
    }
    savedEntry = insertedEntry;
  }

  const result = {
    report: parentReport,
    entry: savedEntry,
  };
  return result;
};

const getStudentReportHistoryService = async (branchId, userId, memberId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can view student report history"
  );

  const { data: rows, error } = await supabase
    .from(REPORT_TABLES.ENTRIES)
    .select(
      `
      *,
      report:branch_monthly_reports!report_id(
        id,
        report_year,
        report_month,
        group_name,
        total_teaching_days,
        teacher_name,
        report_date,
        supervisor_name
      ),
      book:branch_library_books!book_id(
        id,
        title,
        author
      )
    `
    )
    .eq("branch_id", branchId)
    .eq("member_id", memberId);

  if (error) {
    handleReportTableError(error, "Failed to fetch student report history");
  }

  const reports = (rows || []).sort((a, b) => {
    const yearDiff =
      (b.report?.report_year ?? 0) - (a.report?.report_year ?? 0);
    if (yearDiff !== 0) return yearDiff;
    return (b.report?.report_month ?? 0) - (a.report?.report_month ?? 0);
  });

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

  const { data: parentReport, error: reportErr } = await supabase
    .from(REPORT_TABLES.REPORTS)
    .select("id")
    .eq("branch_id", branchId)
    .eq("report_year", reportYear)
    .eq("report_month", reportMonth)
    .maybeSingle();

  if (reportErr) {
    handleReportTableError(reportErr, "Failed to find monthly report");
  }

  if (!parentReport) {
    return { deleted: false };
  }

  const { error: deleteErr } = await supabase
    .from(REPORT_TABLES.ENTRIES)
    .delete()
    .eq("report_id", parentReport.id)
    .eq("member_id", memberId);

  if (deleteErr) {
    handleReportTableError(deleteErr, "Failed to delete student report entry");
  }

  const result = { deleted: true };
  return result;
};

const deleteMonthlyReportService = async (
  branchId,
  userId,
  { year, month }
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can delete branch reports"
  );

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
  upsertStudentMonthlyReportService,
  getStudentReportHistoryService,
  deleteStudentMonthlyReportService,
  deleteMonthlyReportService,
};

export default branchReportServices;
