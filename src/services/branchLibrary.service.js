import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { getPaginationParams, buildPagination } from "../utils/Pagination.js";
import { LIBRARY_TABLES } from "../constants/library.js";

const BOOK_SELECT_WITH_RELATIONS = `
  *,
  category_info:branch_library_categories!category_id(id, name),
  author_info:branch_library_authors!author_id(id, name)
`;

const handleLibraryDbError = (error, fallbackMessage, duplicateMessage) => {
  if (error?.code === "42P01" || error?.code === "42703") {
    throw new ApiError(
      500,
      "Library tables or columns are not up to date. Please run sql_code_folder/migrations/003_add_branch_library_categories.sql and 004_add_branch_library_authors.sql in Supabase."
    );
  }
  if (error?.code === "23505") {
    throw new ApiError(
      409,
      duplicateMessage || "এই নামের তথ্য ইতোমধ্যেই লাইব্রেরিতে আছে"
    );
  }
  throw new ApiError(500, error?.message || fallbackMessage);
};

const normalizeBookRow = (row) => {
  if (!row) return row;
  const categoryName = row.category_info?.name || row.category || "";
  const authorName = row.author_info?.name || row.author || "";
  const formatted = {
    ...row,
    category_id: row.category_id || null,
    category: categoryName,
    author_id: row.author_id || null,
    author: authorName,
  };
  delete formatted.category_info;
  delete formatted.author_info;
  return formatted;
};

// Shared helpers for branch-scoped lookup tables (Categories & Authors)
const listBranchTaxonomy = async (tableName, branchId, userId, entityLabel) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    `Only branch admins or app admins can access branch library ${entityLabel}`
  );

  const { data: rows, error } = await supabase
    .from(tableName)
    .select("*")
    .eq("branch_id", branchId)
    .order("name", { ascending: true });

  if (error) {
    handleLibraryDbError(error, `Failed to fetch library ${entityLabel}`);
  }

  return rows || [];
};

const createBranchTaxonomy = async (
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
    `Only branch admins or app admins can create library ${entityLabel}`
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
    handleLibraryDbError(
      error,
      `Failed to create library ${entityLabel}`,
      duplicateMessage
    );
  }

  return row;
};

const deleteBranchTaxonomy = async (
  tableName,
  fkColumn,
  textColumn,
  branchId,
  userId,
  itemId,
  notFoundMessage,
  entityLabel
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    `Only branch admins or app admins can delete library ${entityLabel}`
  );

  await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update({ [textColumn]: "" })
    .eq("branch_id", branchId)
    .eq(fkColumn, itemId);

  const { data: deletedRow, error } = await supabase
    .from(tableName)
    .delete()
    .eq("id", itemId)
    .eq("branch_id", branchId)
    .select("id")
    .maybeSingle();

  if (error) {
    handleLibraryDbError(error, `Failed to delete library ${entityLabel}`);
  }
  if (!deletedRow) {
    throw new ApiError(404, notFoundMessage);
  }

  return true;
};

const resolveBranchTaxonomyId = async (
  tableName,
  branchId,
  itemId,
  notFoundMessage
) => {
  if (!itemId) {
    return { resolvedId: null, resolvedName: "" };
  }

  const { data: row, error } = await supabase
    .from(tableName)
    .select("id, name")
    .eq("id", itemId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (error) {
    handleLibraryDbError(error, "Failed to verify library reference");
  }
  if (!row) {
    throw new ApiError(404, notFoundMessage);
  }

  return { resolvedId: row.id, resolvedName: row.name };
};

// ==========================================
// CATEGORIES
// ==========================================
const getCategoriesService = async (branchId, userId) => {
  const categories = await listBranchTaxonomy(
    LIBRARY_TABLES.CATEGORIES,
    branchId,
    userId,
    "categories"
  );
  return { categories };
};

const createCategoryService = async (branchId, userId, payload) => {
  const category = await createBranchTaxonomy(
    LIBRARY_TABLES.CATEGORIES,
    branchId,
    userId,
    payload.name,
    "এই নামের ক্যাটাগরি ইতোমধ্যেই আছে",
    "categories"
  );
  return { category };
};

const deleteCategoryService = async (branchId, userId, categoryId) => {
  const deleted = await deleteBranchTaxonomy(
    LIBRARY_TABLES.CATEGORIES,
    "category_id",
    "category",
    branchId,
    userId,
    categoryId,
    "Category not found in this branch library",
    "categories"
  );
  return { deleted };
};

// ==========================================
// AUTHORS
// ==========================================
const getAuthorsService = async (branchId, userId) => {
  const authors = await listBranchTaxonomy(
    LIBRARY_TABLES.AUTHORS,
    branchId,
    userId,
    "authors"
  );
  return { authors };
};

const createAuthorService = async (branchId, userId, payload) => {
  const author = await createBranchTaxonomy(
    LIBRARY_TABLES.AUTHORS,
    branchId,
    userId,
    payload.name,
    "এই নামের লেখক ইতোমধ্যেই আছেন",
    "authors"
  );
  return { author };
};

const deleteAuthorService = async (branchId, userId, authorId) => {
  const deleted = await deleteBranchTaxonomy(
    LIBRARY_TABLES.AUTHORS,
    "author_id",
    "author",
    branchId,
    userId,
    authorId,
    "Author not found in this branch library",
    "authors"
  );
  return { deleted };
};

// ==========================================
// BOOKS
// ==========================================
const getBooksService = async (branchId, userId, queryParams = {}) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can access branch library"
  );

  const { page, limit, from, to } = getPaginationParams({
    page: queryParams.page,
    limit: queryParams.limit || 20,
  });

  let query = supabase
    .from(LIBRARY_TABLES.BOOKS)
    .select(BOOK_SELECT_WITH_RELATIONS, { count: "exact" })
    .eq("branch_id", branchId)
    .eq("is_active", true);

  const categoryId =
    typeof queryParams.category_id === "string"
      ? queryParams.category_id.trim()
      : "";
  if (categoryId) {
    query = query.eq("category_id", categoryId);
  }

  const authorId =
    typeof queryParams.author_id === "string"
      ? queryParams.author_id.trim()
      : "";
  if (authorId) {
    query = query.eq("author_id", authorId);
  }

  const search =
    typeof queryParams.search === "string" ? queryParams.search.trim() : "";
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,author.ilike.%${search}%,category.ilike.%${search}%`
    );
  }

  const {
    data: rows,
    count,
    error,
  } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    handleLibraryDbError(error, "Failed to fetch library books");
  }

  const books = (rows || []).map(normalizeBookRow);
  const pagination = buildPagination(page, limit, count ?? 0);
  const result = { books, pagination };
  return result;
};

const createBookService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can add library books"
  );

  const { resolvedId: resolvedCategoryId, resolvedName: resolvedCategoryName } =
    await resolveBranchTaxonomyId(
      LIBRARY_TABLES.CATEGORIES,
      branchId,
      payload.category_id || null,
      "Selected category not found in this branch"
    );

  const { resolvedId: resolvedAuthorId, resolvedName: resolvedAuthorName } =
    await resolveBranchTaxonomyId(
      LIBRARY_TABLES.AUTHORS,
      branchId,
      payload.author_id || null,
      "Selected author not found in this branch"
    );

  const insertData = {
    branch_id: branchId,
    title: payload.title.trim(),
    author_id: resolvedAuthorId,
    author: resolvedAuthorId
      ? resolvedAuthorName
      : (payload.author || "").trim(),
    category_id: resolvedCategoryId,
    category: resolvedCategoryId
      ? resolvedCategoryName
      : (payload.category || "").trim(),
    description: (payload.description || "").trim(),
    created_by: userId,
  };

  const { data: book, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .insert(insertData)
    .select(BOOK_SELECT_WITH_RELATIONS)
    .single();

  if (error) {
    handleLibraryDbError(
      error,
      "Failed to add library book",
      "এই নামের বই ইতোমধ্যেই লাইব্রেরিতে আছে"
    );
  }

  const result = { book: normalizeBookRow(book) };
  return result;
};

const updateBookService = async (branchId, userId, bookId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can update library books"
  );

  const updates = {};
  if (payload.title !== undefined) updates.title = payload.title.trim();
  if (payload.description !== undefined)
    updates.description = (payload.description || "").trim();

  if (payload.category_id !== undefined) {
    const { resolvedId, resolvedName } = await resolveBranchTaxonomyId(
      LIBRARY_TABLES.CATEGORIES,
      branchId,
      payload.category_id || null,
      "Selected category not found in this branch"
    );
    updates.category_id = resolvedId;
    updates.category = resolvedName;
  } else if (payload.category !== undefined) {
    updates.category = (payload.category || "").trim();
  }

  if (payload.author_id !== undefined) {
    const { resolvedId, resolvedName } = await resolveBranchTaxonomyId(
      LIBRARY_TABLES.AUTHORS,
      branchId,
      payload.author_id || null,
      "Selected author not found in this branch"
    );
    updates.author_id = resolvedId;
    updates.author = resolvedName;
  } else if (payload.author !== undefined) {
    updates.author = (payload.author || "").trim();
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  const { data: book, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update(updates)
    .eq("id", bookId)
    .eq("branch_id", branchId)
    .select(BOOK_SELECT_WITH_RELATIONS)
    .maybeSingle();

  if (error) {
    handleLibraryDbError(
      error,
      "Failed to update library book",
      "এই নামের বই ইতোমধ্যেই লাইব্রেরিতে আছে"
    );
  }
  if (!book) {
    throw new ApiError(404, "Book not found in this branch library");
  }

  const result = { book: normalizeBookRow(book) };
  return result;
};

const deleteBookService = async (branchId, userId, bookId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can delete library books"
  );

  const { data: deletedRow, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .delete()
    .eq("id", bookId)
    .eq("branch_id", branchId)
    .select("id")
    .maybeSingle();

  if (error) {
    handleLibraryDbError(error, "Failed to delete library book");
  }
  if (!deletedRow) {
    throw new ApiError(404, "Book not found in this branch library");
  }

  const result = { deleted: true };
  return result;
};

const branchLibraryServices = {
  getCategoriesService,
  createCategoryService,
  deleteCategoryService,
  getAuthorsService,
  createAuthorService,
  deleteAuthorService,
  getBooksService,
  createBookService,
  updateBookService,
  deleteBookService,
};

export default branchLibraryServices;
