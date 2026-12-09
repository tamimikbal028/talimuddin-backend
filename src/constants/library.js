export const LIBRARY_TABLES = {
  CATEGORIES: "branch_library_categories",
  AUTHORS: "branch_library_authors",
  BOOKS: "branch_library_books",
  ISSUES: "branch_library_issues",
};

export const LIBRARY_ISSUE_STATUS = {
  ISSUED: "ISSUED",
  RETURNED: "RETURNED",
  LOST: "LOST",
};

export const LIBRARY_FINE_STATUS = {
  NONE: "NONE",
  UNPAID: "UNPAID",
  PAID: "PAID",
  WAIVED: "WAIVED",
  REFUNDED: "REFUNDED",
};

export const LIBRARY_LIMITS = {
  MAX_TITLE_LENGTH: 200,
  MAX_AUTHOR_LENGTH: 150,
  MAX_CATEGORY_LENGTH: 100,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_BOOK_CODE_LENGTH: 50,
  MAX_SHELF_LENGTH: 100,
  MAX_NOTES_LENGTH: 300,
  MAX_COPIES_PER_ISSUE: 20,
  DEFAULT_ISSUES_LIMIT: 20,
};
