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

const createReportLevelSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(REPORT_LIMITS.MAX_LEVEL_LENGTH)
    .required()
    .messages({
      "any.required": "লেভেলের নাম আবশ্যক",
      "string.empty": "লেভেলের নাম খালি রাখা যাবে না",
      "string.max": "লেভেলের নাম ১৫০ অক্ষরের বেশি হতে পারবে না",
    }),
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
  qaida_quran_level_id: Joi.string().uuid().allow(null, "").optional().default(null),
  qaida_quran: Joi.string().trim().max(REPORT_LIMITS.MAX_LEVEL_LENGTH).allow("", null).default(""),
  surah_memorized: Joi.string().trim().max(500).allow("", null).default(""),
  dua_level_id: Joi.string().uuid().allow(null, "").optional().default(null),
  dua: Joi.string().trim().max(REPORT_LIMITS.MAX_LEVEL_LENGTH).allow("", null).default(""),
  book_id: Joi.string().uuid().allow(null, "").optional().default(null),
  book_ids: Joi.array().items(Joi.string().uuid()).max(50).optional().default([]),
  book_reading: Joi.string().trim().max(1000).allow("", null).default(""),
  remarks: Joi.string().trim().max(500).allow("", null).default(""),
});

export {
  reportPeriodQuerySchema,
  createReportLevelSchema,
  upsertStudentReportSchema,
};
