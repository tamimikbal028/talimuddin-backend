import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { LIBRARY_TABLES } from "../constants/library.js";

const handleLibraryDbError = (error, fallbackMessage) => {
  if (error?.code === "42P01") {
    throw new ApiError(
      500,
      "Library table is not set up in the database yet. Please run sql_code_folder/migrations/002_add_branch_library_and_reports.sql in Supabase."
    );
  }
  if (error?.code === "23505") {
    throw new ApiError(409, "এই নামের বই ইতোমধ্যেই লাইব্রেরিতে আছে");
  }
  throw new ApiError(500, error?.message || fallbackMessage);
};

const getBooksService = async (branchId, userId, queryParams = {}) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can access branch library"
  );

  let query = supabase
    .from(LIBRARY_TABLES.BOOKS)
    .select("*")
    .eq("branch_id", branchId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  const search = typeof queryParams.search === "string" ? queryParams.search.trim() : "";
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,author.ilike.%${search}%,category.ilike.%${search}%`
    );
  }

  const { data: rows, error } = await query;
  if (error) {
    handleLibraryDbError(error, "Failed to fetch library books");
  }

  const books = rows || [];
  return { books };
};

const createBookService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can add library books"
  );

  const insertData = {
    branch_id: branchId,
    title: payload.title.trim(),
    author: (payload.author || "").trim(),
    category: (payload.category || "").trim(),
    description: (payload.description || "").trim(),
    created_by: userId,
  };

  const { data: book, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .insert(insertData)
    .select("*")
    .single();

  if (error) {
    handleLibraryDbError(error, "Failed to add library book");
  }

  const result = { book };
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
  if (payload.author !== undefined) updates.author = (payload.author || "").trim();
  if (payload.category !== undefined) updates.category = (payload.category || "").trim();
  if (payload.description !== undefined)
    updates.description = (payload.description || "").trim();

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  const { data: book, error } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update(updates)
    .eq("id", bookId)
    .eq("branch_id", branchId)
    .select("*")
    .maybeSingle();

  if (error) {
    handleLibraryDbError(error, "Failed to update library book");
  }
  if (!book) {
    throw new ApiError(404, "Book not found in this branch library");
  }

  const result = { book };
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
  getBooksService,
  createBookService,
  updateBookService,
  deleteBookService,
};

export default branchLibraryServices;
