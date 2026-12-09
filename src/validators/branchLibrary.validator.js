import Joi from "joi";
import { LIBRARY_LIMITS } from "../constants/library.js";

const isoDatePattern = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const createLibraryCategorySchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(LIBRARY_LIMITS.MAX_CATEGORY_LENGTH)
    .required()
    .messages({
      "any.required": "ক্যাটাগরির নাম আবশ্যক",
      "string.empty": "ক্যাটাগরির নাম খালি রাখা যাবে না",
      "string.max": "ক্যাটাগরির নাম ১০০ অক্ষরের বেশি হতে পারবে না",
    }),
});

const createLibraryAuthorSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(LIBRARY_LIMITS.MAX_AUTHOR_LENGTH)
    .required()
    .messages({
      "any.required": "লেখকের নাম আবশ্যক",
      "string.empty": "লেখকের নাম খালি রাখা যাবে না",
      "string.max": "লেখকের নাম ১৫০ অক্ষরের বেশি হতে পারবে না",
    }),
});

const createBookSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(1)
    .max(LIBRARY_LIMITS.MAX_TITLE_LENGTH)
    .required()
    .messages({
      "any.required": "বইয়ের নাম আবশ্যক",
      "string.empty": "বইয়ের নাম খালি রাখা যাবে না",
      "string.max": "বইয়ের নাম ২০০ অক্ষরের বেশি হতে পারবে না",
    }),
  book_code: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_BOOK_CODE_LENGTH)
    .allow("", null)
    .default(""),
  shelf_location: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_SHELF_LENGTH)
    .allow("", null)
    .default(""),
  price: Joi.number().min(0).max(1000000).optional().default(0),
  total_copies: Joi.number().integer().min(0).max(10000).optional().default(1),
  author_id: Joi.string().uuid().allow("", null).optional().default(null),
  author: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_AUTHOR_LENGTH)
    .allow("", null)
    .default(""),
  category_id: Joi.string().uuid().allow("", null).optional().default(null),
  category: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_CATEGORY_LENGTH)
    .allow("", null)
    .default(""),
  description: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_DESCRIPTION_LENGTH)
    .allow("", null)
    .default(""),
});

const updateBookSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(1)
    .max(LIBRARY_LIMITS.MAX_TITLE_LENGTH)
    .optional()
    .messages({
      "string.empty": "বইয়ের নাম খালি রাখা যাবে না",
      "string.max": "বইয়ের নাম ২০০ অক্ষরের বেশি হতে পারবে না",
    }),
  book_code: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_BOOK_CODE_LENGTH)
    .allow("", null)
    .optional(),
  shelf_location: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_SHELF_LENGTH)
    .allow("", null)
    .optional(),
  price: Joi.number().min(0).max(1000000).optional(),
  total_copies: Joi.number().integer().min(0).max(10000).optional(),
  author_id: Joi.string().uuid().allow("", null).optional(),
  author: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_AUTHOR_LENGTH)
    .allow("", null)
    .optional(),
  category_id: Joi.string().uuid().allow("", null).optional(),
  category: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_CATEGORY_LENGTH)
    .allow("", null)
    .optional(),
  description: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_DESCRIPTION_LENGTH)
    .allow("", null)
    .optional(),
});

const createBookIssueSchema = Joi.object({
  book_id: Joi.string().uuid().required().messages({
    "any.required": "বই নির্বাচন আবশ্যক",
  }),
  member_id: Joi.string().uuid().allow("", null).optional().default(null),
  borrower_name: Joi.string().trim().max(150).allow("", null).default(""),
  borrower_phone: Joi.string().trim().max(30).allow("", null).default(""),
  copies_count: Joi.number()
    .integer()
    .min(1)
    .max(LIBRARY_LIMITS.MAX_COPIES_PER_ISSUE)
    .optional()
    .default(1),
  issue_date: Joi.string().pattern(isoDatePattern).optional(),
  due_date: Joi.string().pattern(isoDatePattern).required().messages({
    "any.required": "ফেরত দেওয়ার তারিখ আবশ্যক",
    "string.pattern.base": "সঠিক তারিখ (YYYY-MM-DD) দিন",
  }),
  notes: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_NOTES_LENGTH)
    .allow("", null)
    .default(""),
});

const markBookLostSchema = Joi.object({
  fine_amount: Joi.number().min(0).max(1000000).allow(null).optional(),
  notes: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_NOTES_LENGTH)
    .allow("", null)
    .optional()
    .default(""),
});

const collectIssueFineSchema = Joi.object({
  fine_amount: Joi.number().min(0).max(1000000).allow(null).optional(),
  notes: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_NOTES_LENGTH)
    .allow("", null)
    .optional()
    .default(""),
});

const returnBookIssueSchema = Joi.object({
  refund_fine: Joi.boolean().optional().default(false),
  notes: Joi.string()
    .trim()
    .max(LIBRARY_LIMITS.MAX_NOTES_LENGTH)
    .allow("", null)
    .optional()
    .default(""),
});

export {
  createLibraryCategorySchema,
  createLibraryAuthorSchema,
  createBookSchema,
  updateBookSchema,
  createBookIssueSchema,
  markBookLostSchema,
  collectIssueFineSchema,
  returnBookIssueSchema,
};
