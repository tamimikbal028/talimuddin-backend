import Joi from "joi";
import { REPORT_LIMITS } from "../constants/report.js";

const reportPeriodQuerySchema = Joi.object({
  year: Joi.number()
    .integer()
    .min(REPORT_LIMITS.MIN_YEAR)
    .max(REPORT_LIMITS.MAX_YEAR)
    .required()
    .messages({
      "any.required": "Report year is required",
      "number.base": "Report year must be a number",
    }),
  month: Joi.number().integer().min(1).max(12).required().messages({
    "any.required": "Report month is required",
    "number.base": "Report month must be a number",
    "number.min": "Report month must be between 1 and 12",
    "number.max": "Report month must be between 1 and 12",
  }),
});

const reportEntrySchema = Joi.object({
  member_id: Joi.string().uuid().allow(null, "").optional().default(null),
  row_order: Joi.number().integer().min(1).optional(),
  admission_no: Joi.string().trim().max(50).allow("", null).default(""),
  student_name: Joi.string().trim().max(150).allow("", null).default(""),
  attendance: Joi.string().trim().max(50).allow("", null).default(""),
  qaida_quran: Joi.string().trim().max(150).allow("", null).default(""),
  surah_memorized: Joi.string().trim().max(500).allow("", null).default(""),
  dua: Joi.string().trim().max(150).allow("", null).default(""),
  other_lessons: Joi.string().trim().max(150).allow("", null).default(""),
  book_id: Joi.string().uuid().allow(null, "").optional().default(null),
  book_reading: Joi.string().trim().max(200).allow("", null).default(""),
  remarks: Joi.string().trim().max(500).allow("", null).default(""),
});

const saveMonthlyReportSchema = Joi.object({
  report_year: Joi.number()
    .integer()
    .min(REPORT_LIMITS.MIN_YEAR)
    .max(REPORT_LIMITS.MAX_YEAR)
    .required(),
  report_month: Joi.number().integer().min(1).max(12).required(),
  group_name: Joi.string().trim().max(100).allow("", null).default(""),
  total_teaching_days: Joi.number()
    .integer()
    .min(0)
    .max(REPORT_LIMITS.MAX_TEACHING_DAYS)
    .default(0),
  teacher_name: Joi.string().trim().max(120).allow("", null).default(""),
  report_date: Joi.string().trim().max(60).allow("", null).default(""),
  supervisor_name: Joi.string().trim().max(120).allow("", null).default(""),
  entries: Joi.array()
    .items(reportEntrySchema)
    .max(REPORT_LIMITS.MAX_ENTRIES)
    .default([]),
});

const upsertStudentReportSchema = Joi.object({
  member_id: Joi.string().uuid().required().messages({
    "any.required": "শিক্ষার্থী নির্বাচন আবশ্যক",
  }),
  report_year: Joi.number()
    .integer()
    .min(REPORT_LIMITS.MIN_YEAR)
    .max(REPORT_LIMITS.MAX_YEAR)
    .required(),
  report_month: Joi.number().integer().min(1).max(12).required(),
  attendance: Joi.string().trim().max(50).allow("", null).default(""),
  qaida_quran: Joi.string().trim().max(150).allow("", null).default(""),
  surah_memorized: Joi.string().trim().max(500).allow("", null).default(""),
  dua: Joi.string().trim().max(150).allow("", null).default(""),
  other_lessons: Joi.string().trim().max(150).allow("", null).default(""),
  book_id: Joi.string().uuid().allow(null, "").optional().default(null),
  book_reading: Joi.string().trim().max(200).allow("", null).default(""),
  remarks: Joi.string().trim().max(500).allow("", null).default(""),
});

export {
  reportPeriodQuerySchema,
  saveMonthlyReportSchema,
  upsertStudentReportSchema,
};
