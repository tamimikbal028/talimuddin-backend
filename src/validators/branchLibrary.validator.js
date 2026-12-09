import Joi from "joi";
import { LIBRARY_LIMITS } from "../constants/library.js";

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

export {
  createLibraryCategorySchema,
  createLibraryAuthorSchema,
  createBookSchema,
  updateBookSchema,
};
