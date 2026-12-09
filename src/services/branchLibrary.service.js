import { supabase } from "../config/supabase.js";
import { ApiError } from "../utils/ApiError.js";
import { RequireBranchAdminOrAppAdmin } from "../utils/BranchPermissions.js";
import { getPaginationParams, buildPagination } from "../utils/Pagination.js";
import {
  LIBRARY_FINANCE_CATEGORIES,
  LIBRARY_FINANCE_CATEGORY_TYPE_MAP,
  LIBRARY_FINANCE_TYPES,
  LIBRARY_FINE_STATUS,
  LIBRARY_ISSUE_STATUS,
  LIBRARY_LIMITS,
  LIBRARY_TABLES,
} from "../constants/library.js";

const BOOK_SELECT_WITH_RELATIONS = `
  *,
  category_info:branch_library_categories!category_id(id, name),
  author_info:branch_library_authors!author_id(id, name)
`;

const ISSUE_SELECT_WITH_RELATIONS = `
  *,
  book:branch_library_books!book_id(id, title, book_code, shelf_location, price, total_copies, available_copies, lost_copies),
  member:branch_memberships!member_id(id, serial_no, name, phone, user:users!user_id(full_name))
`;

const getTodayIsoDate = () => new Date().toISOString().slice(0, 10);

const handleLibraryDbError = (error, fallbackMessage, duplicateMessage) => {
  if (error?.code === "42P01" || error?.code === "42703") {
    throw new ApiError(
      500,
      "Library tables or columns are not up to date. Please run sql_code_folder/migrations/008_add_branch_library_finances.sql in Supabase."
    );
  }
  if (error?.code === "23505") {
    const errText = `${error?.message || ""} ${error?.details || ""}`;
    if (errText.includes("branch_code_unique_idx")) {
      throw new ApiError(409, "এই বই কোডটি ইতোমধ্যেই অন্য বইয়ে ব্যবহৃত হয়েছে");
    }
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
    book_code: row.book_code || "",
    shelf_location: row.shelf_location || "",
    price: Number(row.price ?? 0),
    total_copies: Number(row.total_copies ?? 1),
    available_copies: Number(row.available_copies ?? 1),
    lost_copies: Number(row.lost_copies ?? 0),
    category_id: row.category_id || null,
    category: categoryName,
    author_id: row.author_id || null,
    author: authorName,
  };
  delete formatted.category_info;
  delete formatted.author_info;
  return formatted;
};

const normalizeIssueRow = (row, todayIso = getTodayIsoDate()) => {
  if (!row) return row;
  const memberName = row.member?.name || row.member?.user?.full_name || "";
  const memberPhone = row.member?.phone || "";
  const isOverdue =
    row.status === LIBRARY_ISSUE_STATUS.ISSUED &&
    Boolean(row.due_date) &&
    row.due_date < todayIso;

  return {
    ...row,
    copies_count: Number(row.copies_count ?? 1),
    fine_amount: Number(row.fine_amount ?? 0),
    fine_status: row.fine_status || LIBRARY_FINE_STATUS.NONE,
    borrower_display_name: memberName || row.borrower_name || "",
    borrower_display_phone: memberPhone || row.borrower_phone || "",
    member_serial_no: row.member?.serial_no ?? null,
    is_overdue: isOverdue,
    book: row.book ? normalizeBookRow(row.book) : null,
  };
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

const getBookActiveIssueCounts = async (branchId, bookId) => {
  const { data: rows, error } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .select("status, copies_count")
    .eq("branch_id", branchId)
    .eq("book_id", bookId)
    .in("status", [LIBRARY_ISSUE_STATUS.ISSUED, LIBRARY_ISSUE_STATUS.LOST]);

  if (error) {
    handleLibraryDbError(error, "Failed to check book issue counts");
  }

  let issuedCount = 0;
  let lostCount = 0;
  (rows || []).forEach((row) => {
    const qty = Number(row.copies_count ?? 1);
    if (row.status === LIBRARY_ISSUE_STATUS.ISSUED) issuedCount += qty;
    if (row.status === LIBRARY_ISSUE_STATUS.LOST) lostCount += qty;
  });

  return { issuedCount, lostCount };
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
  const result = { categories };
  return result;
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
  const result = { category };
  return result;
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
  const result = { deleted };
  return result;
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
  const result = { authors };
  return result;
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
  const result = { author };
  return result;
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
  const result = { deleted };
  return result;
};

const computeFinanceSummary = (rows = []) => {
  let totalIncome = 0;
  let totalExpense = 0;
  let totalDonations = 0;
  let totalFineIncome = 0;
  let totalFineRefund = 0;

  rows.forEach((row) => {
    const amt = Number(row.amount ?? 0);
    if (row.type === LIBRARY_FINANCE_TYPES.INCOME) totalIncome += amt;
    if (row.type === LIBRARY_FINANCE_TYPES.EXPENSE) totalExpense += amt;
    if (row.category === LIBRARY_FINANCE_CATEGORIES.DONATION) {
      totalDonations += amt;
    }
    if (row.category === LIBRARY_FINANCE_CATEGORIES.FINE_INCOME) {
      totalFineIncome += amt;
    }
    if (row.category === LIBRARY_FINANCE_CATEGORIES.FINE_REFUND) {
      totalFineRefund += amt;
    }
  });

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    totalDonations,
    netFines: totalFineIncome - totalFineRefund,
  };
};

const recordAutoLibraryFinance = async ({
  branchId,
  category,
  amount,
  personName,
  personPhone,
  note,
  issueId,
  memberId,
  recordedBy,
}) => {
  if (!amount || Number(amount) <= 0) return;

  const type = LIBRARY_FINANCE_CATEGORY_TYPE_MAP[category];
  if (!type) return;

  const { error } = await supabase.from(LIBRARY_TABLES.FINANCES).insert({
    branch_id: branchId,
    type,
    category,
    amount: Number(amount),
    transaction_date: getTodayIsoDate(),
    person_name: (personName || "").trim(),
    person_phone: (personPhone || "").trim(),
    note: (note || "").trim(),
    issue_id: issueId || null,
    member_id: memberId || null,
    is_auto: true,
    recorded_by: recordedBy || null,
  });

  if (error && error.code !== "42P01") {
    handleLibraryDbError(error, "Failed to record automatic library finance entry");
  }
};

// ==========================================
// SUMMARY
// ==========================================
const getLibrarySummaryService = async (branchId, userId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can view branch library summary"
  );

  const todayIso = getTodayIsoDate();

  const [booksRes, issuesRes, financesRes] = await Promise.all([
    supabase
      .from(LIBRARY_TABLES.BOOKS)
      .select("total_copies, available_copies, lost_copies")
      .eq("branch_id", branchId)
      .eq("is_active", true),
    supabase
      .from(LIBRARY_TABLES.ISSUES)
      .select("status, due_date, copies_count, fine_amount, fine_status")
      .eq("branch_id", branchId),
    supabase
      .from(LIBRARY_TABLES.FINANCES)
      .select("type, category, amount")
      .eq("branch_id", branchId),
  ]);

  if (booksRes.error) {
    handleLibraryDbError(booksRes.error, "Failed to fetch library stock summary");
  }
  if (issuesRes.error) {
    handleLibraryDbError(issuesRes.error, "Failed to fetch library issue summary");
  }
  if (financesRes.error && financesRes.error.code !== "42P01") {
    handleLibraryDbError(financesRes.error, "Failed to fetch library finance summary");
  }

  const bookRows = booksRes.data || [];
  const issueRows = issuesRes.data || [];
  const financeRows = financesRes.error ? [] : financesRes.data || [];

  let totalCopies = 0;
  let availableCopies = 0;
  let lostCopies = 0;

  bookRows.forEach((b) => {
    totalCopies += Number(b.total_copies ?? 1);
    availableCopies += Number(b.available_copies ?? 1);
    lostCopies += Number(b.lost_copies ?? 0);
  });

  let issuedCopies = 0;
  let overdueIssuesCount = 0;
  let unpaidFineCount = 0;
  let unpaidFineTotal = 0;

  issueRows.forEach((item) => {
    if (item.status === LIBRARY_ISSUE_STATUS.ISSUED) {
      issuedCopies += Number(item.copies_count ?? 1);
      if (item.due_date && item.due_date < todayIso) {
        overdueIssuesCount += 1;
      }
    }
    if (item.fine_status === LIBRARY_FINE_STATUS.UNPAID) {
      unpaidFineCount += 1;
      unpaidFineTotal += Number(item.fine_amount ?? 0);
    }
  });

  const financeSummary = computeFinanceSummary(financeRows);

  const summary = {
    totalBooks: bookRows.length,
    totalCopies,
    availableCopies,
    issuedCopies,
    lostCopies,
    overdueIssuesCount,
    unpaidFineCount,
    unpaidFineTotal,
    libraryBalance: financeSummary.balance,
    totalFinanceIncome: financeSummary.totalIncome,
    totalFinanceExpense: financeSummary.totalExpense,
    totalDonations: financeSummary.totalDonations,
  };

  const result = { summary };
  return result;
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

  const availability =
    typeof queryParams.availability === "string"
      ? queryParams.availability.trim().toLowerCase()
      : "";
  if (availability === "available") {
    query = query.gt("available_copies", 0);
  } else if (availability === "out_of_stock") {
    query = query.eq("available_copies", 0);
  } else if (availability === "lost") {
    query = query.gt("lost_copies", 0);
  }

  const search =
    typeof queryParams.search === "string" ? queryParams.search.trim() : "";
  if (search) {
    query = query.or(
      `title.ilike.%${search}%,author.ilike.%${search}%,category.ilike.%${search}%,book_code.ilike.%${search}%,shelf_location.ilike.%${search}%`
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

  const [categoryRes, authorRes] = await Promise.all([
    resolveBranchTaxonomyId(
      LIBRARY_TABLES.CATEGORIES,
      branchId,
      payload.category_id || null,
      "Selected category not found in this branch"
    ),
    resolveBranchTaxonomyId(
      LIBRARY_TABLES.AUTHORS,
      branchId,
      payload.author_id || null,
      "Selected author not found in this branch"
    ),
  ]);

  const totalCopies = Number(payload.total_copies ?? 1);
  const bookPrice = Number(payload.price ?? 0);

  const insertData = {
    branch_id: branchId,
    title: payload.title.trim(),
    book_code: (payload.book_code || "").trim(),
    shelf_location: (payload.shelf_location || "").trim(),
    price: bookPrice,
    total_copies: totalCopies,
    available_copies: totalCopies,
    lost_copies: 0,
    author_id: authorRes.resolvedId,
    author: authorRes.resolvedId
      ? authorRes.resolvedName
      : (payload.author || "").trim(),
    category_id: categoryRes.resolvedId,
    category: categoryRes.resolvedId
      ? categoryRes.resolvedName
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
  if (payload.book_code !== undefined)
    updates.book_code = (payload.book_code || "").trim();
  if (payload.shelf_location !== undefined)
    updates.shelf_location = (payload.shelf_location || "").trim();
  if (payload.price !== undefined) updates.price = Number(payload.price);
  if (payload.description !== undefined)
    updates.description = (payload.description || "").trim();

  if (payload.total_copies !== undefined) {
    const newTotal = Number(payload.total_copies);
    const { issuedCount, lostCount } = await getBookActiveIssueCounts(
      branchId,
      bookId
    );
    const minRequired = issuedCount + lostCount;
    if (newTotal < minRequired) {
      throw new ApiError(
        400,
        `বর্তমানে ${issuedCount}টি কপি ইস্যুকৃত ও ${lostCount}টি কপি হারানো আছে, তাই মোট কপি ${minRequired}-এর কম করা যাবে না`
      );
    }
    updates.total_copies = newTotal;
    updates.lost_copies = lostCount;
    updates.available_copies = newTotal - issuedCount - lostCount;
  }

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

  const { issuedCount } = await getBookActiveIssueCounts(branchId, bookId);
  if (issuedCount > 0) {
    throw new ApiError(
      400,
      `এই বইয়ের ${issuedCount}টি কপি এখনো ফেরত আসেনি। ডিলিট করার আগে বই ফেরত নিন।`
    );
  }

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

// ==========================================
// BOOK ISSUES, RETURNS, LOST & FINES
// ==========================================
const getIssuesService = async (branchId, userId, queryParams = {}) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can view library issues"
  );

  const { page, limit, from, to } = getPaginationParams({
    page: queryParams.page,
    limit: queryParams.limit || LIBRARY_LIMITS.DEFAULT_ISSUES_LIMIT,
  });

  const todayIso = getTodayIsoDate();

  let query = supabase
    .from(LIBRARY_TABLES.ISSUES)
    .select(ISSUE_SELECT_WITH_RELATIONS, { count: "exact" })
    .eq("branch_id", branchId);

  const memberId =
    typeof queryParams.member_id === "string" ? queryParams.member_id.trim() : "";
  if (memberId) {
    query = query.eq("member_id", memberId);
  }

  const bookId =
    typeof queryParams.book_id === "string" ? queryParams.book_id.trim() : "";
  if (bookId) {
    query = query.eq("book_id", bookId);
  }

  const statusFilter =
    typeof queryParams.status === "string"
      ? queryParams.status.trim().toUpperCase()
      : "ALL";

  if (statusFilter === "ISSUED") {
    query = query.eq("status", LIBRARY_ISSUE_STATUS.ISSUED);
  } else if (statusFilter === "OVERDUE") {
    query = query
      .eq("status", LIBRARY_ISSUE_STATUS.ISSUED)
      .lt("due_date", todayIso);
  } else if (statusFilter === "LOST") {
    query = query.eq("status", LIBRARY_ISSUE_STATUS.LOST);
  } else if (statusFilter === "RETURNED") {
    query = query.eq("status", LIBRARY_ISSUE_STATUS.RETURNED);
  } else if (statusFilter === "UNPAID_FINE") {
    query = query.eq("fine_status", LIBRARY_FINE_STATUS.UNPAID);
  }

  const search =
    typeof queryParams.search === "string" ? queryParams.search.trim() : "";
  if (search) {
    const { data: matchingBooks } = await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .select("id")
      .eq("branch_id", branchId)
      .or(`title.ilike.%${search}%,book_code.ilike.%${search}%`)
      .limit(50);

    const matchedBookIds = (matchingBooks || []).map((b) => b.id);
    const orClauses = [
      `borrower_name.ilike.%${search}%`,
      `borrower_phone.ilike.%${search}%`,
    ];
    if (matchedBookIds.length > 0) {
      orClauses.push(`book_id.in.(${matchedBookIds.join(",")})`);
    }
    query = query.or(orClauses.join(","));
  }

  const {
    data: rows,
    count,
    error,
  } = await query
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    handleLibraryDbError(error, "Failed to fetch book issues");
  }

  const issues = (rows || []).map((r) => normalizeIssueRow(r, todayIso));
  const pagination = buildPagination(page, limit, count ?? 0);
  const result = { issues, pagination };
  return result;
};

const createIssueService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can issue library books"
  );

  const copiesCount = Number(payload.copies_count ?? 1);
  const issueDate = payload.issue_date || getTodayIsoDate();
  const dueDate = payload.due_date;

  if (dueDate < issueDate) {
    throw new ApiError(
      400,
      "ফেরত দেওয়ার তারিখ ইস্যুর তারিখের আগে হতে পারবে না"
    );
  }

  let resolvedBorrowerName = (payload.borrower_name || "").trim();
  let resolvedBorrowerPhone = (payload.borrower_phone || "").trim();
  const memberId = payload.member_id || null;

  if (memberId) {
    const { data: memberRow, error: memberErr } = await supabase
      .from("branch_memberships")
      .select("id, name, phone, is_deleted, user:users!user_id(full_name)")
      .eq("id", memberId)
      .eq("branch_id", branchId)
      .maybeSingle();

    if (memberErr || !memberRow || memberRow.is_deleted) {
      throw new ApiError(404, "Selected branch member not found");
    }

    if (!resolvedBorrowerName) {
      resolvedBorrowerName =
        memberRow.name || memberRow.user?.full_name || "শিক্ষার্থী";
    }
    if (!resolvedBorrowerPhone) {
      resolvedBorrowerPhone = memberRow.phone || "";
    }
  }

  if (!memberId && !resolvedBorrowerName) {
    throw new ApiError(400, "শিক্ষার্থী নির্বাচন করুন অথবা গ্রহীতার নাম লিখুন");
  }

  const { data: bookRow, error: bookErr } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .select("id, title, total_copies, available_copies, is_active")
    .eq("id", payload.book_id)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (bookErr) {
    handleLibraryDbError(bookErr, "Failed to verify library book");
  }
  if (!bookRow || !bookRow.is_active) {
    throw new ApiError(404, "Book not found in this branch library");
  }
  if (Number(bookRow.available_copies) < copiesCount) {
    throw new ApiError(
      400,
      `পর্যাপ্ত কপি উপলব্ধ নেই (উপলব্ধ: ${bookRow.available_copies} টি)`
    );
  }

  const nextAvailable = Number(bookRow.available_copies) - copiesCount;
  const { data: updatedBook, error: stockErr } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update({ available_copies: nextAvailable })
    .eq("id", bookRow.id)
    .eq("branch_id", branchId)
    .gte("available_copies", copiesCount)
    .select("id")
    .maybeSingle();

  if (stockErr) {
    handleLibraryDbError(stockErr, "Failed to reserve book copy");
  }
  if (!updatedBook) {
    throw new ApiError(409, "বইয়ের কপি স্টক আপডেট হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন");
  }

  const insertIssue = {
    branch_id: branchId,
    book_id: bookRow.id,
    member_id: memberId,
    borrower_name: resolvedBorrowerName,
    borrower_phone: resolvedBorrowerPhone,
    copies_count: copiesCount,
    issue_date: issueDate,
    due_date: dueDate,
    status: LIBRARY_ISSUE_STATUS.ISSUED,
    fine_amount: 0,
    fine_status: LIBRARY_FINE_STATUS.NONE,
    notes: (payload.notes || "").trim(),
    issued_by: userId,
  };

  const { data: createdIssue, error: insertErr } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .insert(insertIssue)
    .select(ISSUE_SELECT_WITH_RELATIONS)
    .single();

  if (insertErr) {
    // Rollback reserved copy
    await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .update({ available_copies: Number(bookRow.available_copies) })
      .eq("id", bookRow.id)
      .eq("branch_id", branchId);
    handleLibraryDbError(insertErr, "Failed to issue library book");
  }

  const result = { issue: normalizeIssueRow(createdIssue) };
  return result;
};

const fetchBranchIssueOrThrow = async (branchId, issueId) => {
  const { data: issueRow, error } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .select(ISSUE_SELECT_WITH_RELATIONS)
    .eq("id", issueId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (error) {
    handleLibraryDbError(error, "Failed to load book issue record");
  }
  if (!issueRow) {
    throw new ApiError(404, "বই ইস্যুর রেকর্ড পাওয়া যায়নি");
  }
  return issueRow;
};

const markIssueLostService = async (
  branchId,
  userId,
  issueId,
  payload = {}
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can update library issue status"
  );

  const issueRow = await fetchBranchIssueOrThrow(branchId, issueId);
  if (issueRow.status !== LIBRARY_ISSUE_STATUS.ISSUED) {
    throw new ApiError(400, "শুধুমাত্র বর্তমানে ইস্যুকৃত বই হারানো হিসেবে চিহ্নিত করা যাবে");
  }

  const bookPrice = Number(issueRow.book?.price ?? 0);
  const copiesCount = Number(issueRow.copies_count ?? 1);
  const fineAmount =
    payload.fine_amount !== undefined && payload.fine_amount !== null
      ? Number(payload.fine_amount)
      : bookPrice * copiesCount;
  const fineStatus =
    fineAmount > 0 ? LIBRARY_FINE_STATUS.UNPAID : LIBRARY_FINE_STATUS.NONE;

  const bookTotal = Number(issueRow.book?.total_copies ?? 1);
  const currentLost = Number(issueRow.book?.lost_copies ?? 0);
  const nextLost = Math.min(bookTotal, currentLost + copiesCount);

  const { error: bookUpdateErr } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update({ lost_copies: nextLost })
    .eq("id", issueRow.book_id)
    .eq("branch_id", branchId);

  if (bookUpdateErr) {
    handleLibraryDbError(bookUpdateErr, "Failed to update lost book count");
  }

  const nextNotes =
    typeof payload.notes === "string" && payload.notes.trim()
      ? payload.notes.trim()
      : issueRow.notes || "";

  const { data: updatedIssue, error: updateErr } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .update({
      status: LIBRARY_ISSUE_STATUS.LOST,
      lost_at: new Date().toISOString(),
      fine_amount: fineAmount,
      fine_status: fineStatus,
      notes: nextNotes,
    })
    .eq("id", issueId)
    .eq("branch_id", branchId)
    .select(ISSUE_SELECT_WITH_RELATIONS)
    .single();

  if (updateErr) {
    await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .update({ lost_copies: currentLost })
      .eq("id", issueRow.book_id)
      .eq("branch_id", branchId);
    handleLibraryDbError(updateErr, "Failed to mark book issue as lost");
  }

  const result = { issue: normalizeIssueRow(updatedIssue) };
  return result;
};

const collectIssueFineService = async (
  branchId,
  userId,
  issueId,
  payload = {}
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can collect library fines"
  );

  const issueRow = await fetchBranchIssueOrThrow(branchId, issueId);
  if (issueRow.status !== LIBRARY_ISSUE_STATUS.LOST) {
    throw new ApiError(400, "শুধুমাত্র হারানো বইয়ের জরিমানা আদায় করা যাবে");
  }
  if (
    issueRow.fine_status !== LIBRARY_FINE_STATUS.UNPAID &&
    issueRow.fine_status !== LIBRARY_FINE_STATUS.NONE
  ) {
    throw new ApiError(400, "এই ইস্যুতে কোনো বকেয়া জরিমানা নেই");
  }

  const finalFineAmount =
    payload.fine_amount !== undefined && payload.fine_amount !== null
      ? Number(payload.fine_amount)
      : Number(issueRow.fine_amount ?? 0);

  const nextNotes =
    typeof payload.notes === "string" && payload.notes.trim()
      ? payload.notes.trim()
      : issueRow.notes || "";

  const { data: updatedIssue, error: updateErr } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .update({
      fine_amount: finalFineAmount,
      fine_status:
        finalFineAmount > 0
          ? LIBRARY_FINE_STATUS.PAID
          : LIBRARY_FINE_STATUS.WAIVED,
      fine_paid_at: finalFineAmount > 0 ? new Date().toISOString() : null,
      notes: nextNotes,
    })
    .eq("id", issueId)
    .eq("branch_id", branchId)
    .select(ISSUE_SELECT_WITH_RELATIONS)
    .single();

  if (updateErr) {
    handleLibraryDbError(updateErr, "Failed to record fine payment");
  }

  const normalizedIssue = normalizeIssueRow(updatedIssue);

  if (finalFineAmount > 0) {
    await recordAutoLibraryFinance({
      branchId,
      category: LIBRARY_FINANCE_CATEGORIES.FINE_INCOME,
      amount: finalFineAmount,
      personName: normalizedIssue.borrower_display_name,
      personPhone: normalizedIssue.borrower_display_phone,
      note: `জরিমানা আদায়: ${normalizedIssue.book?.title || "বই"}`,
      issueId: normalizedIssue.id,
      memberId: normalizedIssue.member_id,
      recordedBy: userId,
    });
  }

  const result = { issue: normalizedIssue };
  return result;
};

const returnIssueService = async (branchId, userId, issueId, payload = {}) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can return library books"
  );

  const issueRow = await fetchBranchIssueOrThrow(branchId, issueId);
  if (issueRow.status === LIBRARY_ISSUE_STATUS.RETURNED) {
    throw new ApiError(400, "এই বইটি ইতোমধ্যেই ফেরত নেওয়া হয়েছে");
  }

  const copiesCount = Number(issueRow.copies_count ?? 1);
  const totalCopies = Number(issueRow.book?.total_copies ?? 1);
  const currentAvailable = Number(issueRow.book?.available_copies ?? 0);
  const currentLost = Number(issueRow.book?.lost_copies ?? 0);

  const wasLost = issueRow.status === LIBRARY_ISSUE_STATUS.LOST;
  const nextLost = wasLost ? Math.max(0, currentLost - copiesCount) : currentLost;
  const maxAvailable = Math.max(0, totalCopies - nextLost);
  const nextAvailable = Math.min(maxAvailable, currentAvailable + copiesCount);

  const { error: bookErr } = await supabase
    .from(LIBRARY_TABLES.BOOKS)
    .update({
      lost_copies: nextLost,
      available_copies: nextAvailable,
    })
    .eq("id", issueRow.book_id)
    .eq("branch_id", branchId);

  if (bookErr) {
    handleLibraryDbError(bookErr, "Failed to restore book copy stock");
  }

  let nextFineStatus = issueRow.fine_status || LIBRARY_FINE_STATUS.NONE;
  if (wasLost) {
    if (issueRow.fine_status === LIBRARY_FINE_STATUS.UNPAID) {
      nextFineStatus = LIBRARY_FINE_STATUS.WAIVED;
    } else if (issueRow.fine_status === LIBRARY_FINE_STATUS.PAID) {
      nextFineStatus = LIBRARY_FINE_STATUS.REFUNDED;
    }
  }

  const nextNotes =
    typeof payload.notes === "string" && payload.notes.trim()
      ? payload.notes.trim()
      : issueRow.notes || "";

  const { data: updatedIssue, error: updateErr } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .update({
      status: LIBRARY_ISSUE_STATUS.RETURNED,
      returned_at: new Date().toISOString(),
      returned_by: userId,
      fine_status: nextFineStatus,
      notes: nextNotes,
    })
    .eq("id", issueId)
    .eq("branch_id", branchId)
    .select(ISSUE_SELECT_WITH_RELATIONS)
    .single();

  if (updateErr) {
    await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .update({
        lost_copies: currentLost,
        available_copies: currentAvailable,
      })
      .eq("id", issueRow.book_id)
      .eq("branch_id", branchId);
    handleLibraryDbError(updateErr, "Failed to mark book issue as returned");
  }

  const normalizedIssue = normalizeIssueRow(updatedIssue);

  if (
    nextFineStatus === LIBRARY_FINE_STATUS.REFUNDED &&
    Number(normalizedIssue.fine_amount ?? 0) > 0
  ) {
    await recordAutoLibraryFinance({
      branchId,
      category: LIBRARY_FINANCE_CATEGORIES.FINE_REFUND,
      amount: Number(normalizedIssue.fine_amount),
      personName: normalizedIssue.borrower_display_name,
      personPhone: normalizedIssue.borrower_display_phone,
      note: `বই ফেরত পাওয়ায় জরিমানা রিফান্ড: ${normalizedIssue.book?.title || "বই"}`,
      issueId: normalizedIssue.id,
      memberId: normalizedIssue.member_id,
      recordedBy: userId,
    });
  }

  const result = { issue: normalizedIssue };
  return result;
};

const deleteIssueService = async (branchId, userId, issueId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can delete book issue records"
  );

  const issueRow = await fetchBranchIssueOrThrow(branchId, issueId);
  const copiesCount = Number(issueRow.copies_count ?? 1);
  const totalCopies = Number(issueRow.book?.total_copies ?? 1);
  const currentAvailable = Number(issueRow.book?.available_copies ?? 0);
  const currentLost = Number(issueRow.book?.lost_copies ?? 0);

  if (
    issueRow.status === LIBRARY_ISSUE_STATUS.ISSUED ||
    issueRow.status === LIBRARY_ISSUE_STATUS.LOST
  ) {
    const nextLost =
      issueRow.status === LIBRARY_ISSUE_STATUS.LOST
        ? Math.max(0, currentLost - copiesCount)
        : currentLost;
    const maxAvailable = Math.max(0, totalCopies - nextLost);
    const nextAvailable = Math.min(maxAvailable, currentAvailable + copiesCount);

    const { error: stockErr } = await supabase
      .from(LIBRARY_TABLES.BOOKS)
      .update({
        lost_copies: nextLost,
        available_copies: nextAvailable,
      })
      .eq("id", issueRow.book_id)
      .eq("branch_id", branchId);

    if (stockErr) {
      handleLibraryDbError(stockErr, "Failed to restore book stock");
    }
  }

  const { data: deletedRow, error: deleteErr } = await supabase
    .from(LIBRARY_TABLES.ISSUES)
    .delete()
    .eq("id", issueId)
    .eq("branch_id", branchId)
    .select("id")
    .maybeSingle();

  if (deleteErr) {
    handleLibraryDbError(deleteErr, "Failed to delete book issue record");
  }
  if (!deletedRow) {
    throw new ApiError(404, "বই ইস্যুর রেকর্ড পাওয়া যায়নি");
  }

  const result = { deleted: true };
  return result;
};

// ==========================================
// DEDICATED LIBRARY FINANCES
// ==========================================
const normalizeFinanceRow = (row) => {
  if (!row) return row;
  return {
    ...row,
    amount: Number(row.amount ?? 0),
    is_auto: Boolean(row.is_auto),
  };
};

const getLibraryFinancesService = async (branchId, userId, queryParams = {}) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can view branch library finances"
  );

  const { page, limit, from, to } = getPaginationParams({
    page: queryParams.page,
    limit: queryParams.limit || LIBRARY_LIMITS.DEFAULT_FINANCES_LIMIT,
  });

  let listQuery = supabase
    .from(LIBRARY_TABLES.FINANCES)
    .select("*", { count: "exact" })
    .eq("branch_id", branchId);

  const typeFilter =
    typeof queryParams.type === "string"
      ? queryParams.type.trim().toUpperCase()
      : "";
  if (
    typeFilter === LIBRARY_FINANCE_TYPES.INCOME ||
    typeFilter === LIBRARY_FINANCE_TYPES.EXPENSE
  ) {
    listQuery = listQuery.eq("type", typeFilter);
  }

  const categoryFilter =
    typeof queryParams.category === "string"
      ? queryParams.category.trim().toUpperCase()
      : "";
  if (
    categoryFilter &&
    Object.values(LIBRARY_FINANCE_CATEGORIES).includes(categoryFilter)
  ) {
    listQuery = listQuery.eq("category", categoryFilter);
  }

  const search =
    typeof queryParams.search === "string" ? queryParams.search.trim() : "";
  if (search) {
    listQuery = listQuery.or(
      `person_name.ilike.%${search}%,person_phone.ilike.%${search}%,note.ilike.%${search}%`
    );
  }

  const [listRes, summaryRes] = await Promise.all([
    listQuery
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase
      .from(LIBRARY_TABLES.FINANCES)
      .select("type, category, amount")
      .eq("branch_id", branchId),
  ]);

  if (listRes.error) {
    handleLibraryDbError(listRes.error, "Failed to fetch library finances");
  }
  if (summaryRes.error) {
    handleLibraryDbError(
      summaryRes.error,
      "Failed to fetch library finance summary"
    );
  }

  const finances = (listRes.data || []).map(normalizeFinanceRow);
  const summary = computeFinanceSummary(summaryRes.data || []);
  const pagination = buildPagination(page, limit, listRes.count ?? 0);

  const result = { finances, summary, pagination };
  return result;
};

const createLibraryFinanceService = async (branchId, userId, payload) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can add library finance entries"
  );

  const type = LIBRARY_FINANCE_CATEGORY_TYPE_MAP[payload.category];
  if (!type) {
    throw new ApiError(400, "অকার্যকর ক্যাটাগরি নির্বাচন করা হয়েছে");
  }

  const insertData = {
    branch_id: branchId,
    type,
    category: payload.category,
    amount: Number(payload.amount),
    transaction_date: payload.transaction_date || getTodayIsoDate(),
    person_name: (payload.person_name || "").trim(),
    person_phone: (payload.person_phone || "").trim(),
    member_id: payload.member_id || null,
    note: (payload.note || "").trim(),
    is_auto: false,
    recorded_by: userId,
  };

  const { data: finance, error } = await supabase
    .from(LIBRARY_TABLES.FINANCES)
    .insert(insertData)
    .select("*")
    .single();

  if (error) {
    handleLibraryDbError(error, "Failed to create library finance entry");
  }

  const result = { finance: normalizeFinanceRow(finance) };
  return result;
};

const updateLibraryFinanceService = async (
  branchId,
  userId,
  financeId,
  payload
) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can update library finance entries"
  );

  const { data: existing, error: fetchErr } = await supabase
    .from(LIBRARY_TABLES.FINANCES)
    .select("*")
    .eq("id", financeId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (fetchErr) {
    handleLibraryDbError(fetchErr, "Failed to find library finance entry");
  }
  if (!existing) {
    throw new ApiError(404, "লাইব্রেরি ফিন্যান্স এন্ট্রি পাওয়া যায়নি");
  }
  if (existing.is_auto) {
    throw new ApiError(
      403,
      "অটো তৈরি হওয়া জরিমানা/রিফান্ড এন্ট্রি এডিট করা যাবে না"
    );
  }

  const updates = {};
  if (payload.category !== undefined) {
    const resolvedType = LIBRARY_FINANCE_CATEGORY_TYPE_MAP[payload.category];
    if (!resolvedType) {
      throw new ApiError(400, "অকার্যকর ক্যাটাগরি নির্বাচন করা হয়েছে");
    }
    updates.category = payload.category;
    updates.type = resolvedType;
  }
  if (payload.amount !== undefined) updates.amount = Number(payload.amount);
  if (payload.transaction_date !== undefined) {
    updates.transaction_date = payload.transaction_date;
  }
  if (payload.person_name !== undefined) {
    updates.person_name = (payload.person_name || "").trim();
  }
  if (payload.person_phone !== undefined) {
    updates.person_phone = (payload.person_phone || "").trim();
  }
  if (payload.note !== undefined) {
    updates.note = (payload.note || "").trim();
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "আপডেট করার মতো কোনো তথ্য পাওয়া যায়নি");
  }

  const { data: updated, error: updateErr } = await supabase
    .from(LIBRARY_TABLES.FINANCES)
    .update(updates)
    .eq("id", financeId)
    .eq("branch_id", branchId)
    .select("*")
    .single();

  if (updateErr) {
    handleLibraryDbError(updateErr, "Failed to update library finance entry");
  }

  const result = { finance: normalizeFinanceRow(updated) };
  return result;
};

const deleteLibraryFinanceService = async (branchId, userId, financeId) => {
  await RequireBranchAdminOrAppAdmin(
    branchId,
    userId,
    "Only branch admins or app admins can delete library finance entries"
  );

  const { data: existing, error: fetchErr } = await supabase
    .from(LIBRARY_TABLES.FINANCES)
    .select("id, is_auto")
    .eq("id", financeId)
    .eq("branch_id", branchId)
    .maybeSingle();

  if (fetchErr) {
    handleLibraryDbError(fetchErr, "Failed to verify library finance entry");
  }
  if (!existing) {
    throw new ApiError(404, "লাইব্রেরি ফিন্যান্স এন্ট্রি পাওয়া যায়নি");
  }
  if (existing.is_auto) {
    throw new ApiError(
      403,
      "অটো তৈরি হওয়া জরিমানা/রিফান্ড এন্ট্রি ডিলিট করা যাবে না"
    );
  }

  const { error: deleteErr } = await supabase
    .from(LIBRARY_TABLES.FINANCES)
    .delete()
    .eq("id", financeId)
    .eq("branch_id", branchId);

  if (deleteErr) {
    handleLibraryDbError(deleteErr, "Failed to delete library finance entry");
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
  getLibrarySummaryService,
  getBooksService,
  createBookService,
  updateBookService,
  deleteBookService,
  getIssuesService,
  createIssueService,
  markIssueLostService,
  collectIssueFineService,
  returnIssueService,
  deleteIssueService,
  getLibraryFinancesService,
  createLibraryFinanceService,
  updateLibraryFinanceService,
  deleteLibraryFinanceService,
};

export default branchLibraryServices;
