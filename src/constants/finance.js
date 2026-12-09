export const FINANCE_TYPES = {
  INCOME: "INCOME",
  EXPENSE: "EXPENSE",
};

export const PAYMENT_STATUS = {
  PAID: "PAID",
  PARTIAL: "PARTIAL",
  DUE: "DUE",
};

export const FINANCE_SCOPES = {
  MAIN: "MAIN",
  LIBRARY: "LIBRARY",
};

export const LIBRARY_SYSTEM_FINANCE_CATEGORIES = {
  FINE_INCOME: {
    name: "জরিমানা আদায়",
    type: FINANCE_TYPES.INCOME,
    scope: FINANCE_SCOPES.LIBRARY,
    is_locked: true,
    is_auto_only: true,
  },
  DONATION: {
    name: "ডোনেশন",
    type: FINANCE_TYPES.INCOME,
    scope: FINANCE_SCOPES.LIBRARY,
    is_locked: true,
    is_auto_only: false,
  },
  BOOK_SALE: {
    name: "বই বিক্রি",
    type: FINANCE_TYPES.INCOME,
    scope: FINANCE_SCOPES.LIBRARY,
    is_locked: true,
    is_auto_only: false,
  },
  BOOK_PURCHASE: {
    name: "বই ক্রয়",
    type: FINANCE_TYPES.EXPENSE,
    scope: FINANCE_SCOPES.LIBRARY,
    is_locked: true,
    is_auto_only: false,
  },
  FINE_REFUND: {
    name: "জরিমানা ফেরত",
    type: FINANCE_TYPES.EXPENSE,
    scope: FINANCE_SCOPES.LIBRARY,
    is_locked: true,
    is_auto_only: true,
  },
};

export const LIBRARY_AUTO_ONLY_CATEGORY_NAMES = Object.values(
  LIBRARY_SYSTEM_FINANCE_CATEGORIES
)
  .filter((cat) => cat.is_auto_only)
  .map((cat) => `${cat.type}:${cat.name}`);
