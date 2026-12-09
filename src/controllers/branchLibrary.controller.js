import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import branchLibraryServices from "../services/branchLibrary.service.js";

const getCategories = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { categories } = await branchLibraryServices.getCategoriesService(
    branchId,
    userId
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { categories },
        "Library categories fetched successfully"
      )
    );
  return response;
});

const createCategory = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { category } = await branchLibraryServices.createCategoryService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { category }, "ক্যাটাগরি তৈরি করা হয়েছে"));
  return response;
});

const deleteCategory = AsyncHandler(async (req, res) => {
  const { branchId, categoryId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchLibraryServices.deleteCategoryService(
    branchId,
    userId,
    categoryId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "ক্যাটাগরি ডিলিট করা হয়েছে"));
  return response;
});

const getAuthors = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { authors } = await branchLibraryServices.getAuthorsService(
    branchId,
    userId
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(200, { authors }, "Library authors fetched successfully")
    );
  return response;
});

const createAuthor = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { author } = await branchLibraryServices.createAuthorService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { author }, "লেখক তৈরি করা হয়েছে"));
  return response;
});

const deleteAuthor = AsyncHandler(async (req, res) => {
  const { branchId, authorId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchLibraryServices.deleteAuthorService(
    branchId,
    userId,
    authorId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "লেখক ডিলিট করা হয়েছে"));
  return response;
});

const getLibrarySummary = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { summary } = await branchLibraryServices.getLibrarySummaryService(
    branchId,
    userId
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(200, { summary }, "Library summary fetched successfully")
    );
  return response;
});

const getBooks = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { books, pagination } = await branchLibraryServices.getBooksService(
    branchId,
    userId,
    req.query
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { books, pagination },
        "Library books fetched successfully"
      )
    );
  return response;
});

const createBook = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { book } = await branchLibraryServices.createBookService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { book }, "বই সফলভাবে যোগ করা হয়েছে"));
  return response;
});

const updateBook = AsyncHandler(async (req, res) => {
  const { branchId, bookId } = req.params;
  const userId = req.user.id;

  const { book } = await branchLibraryServices.updateBookService(
    branchId,
    userId,
    bookId,
    req.body
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { book }, "বইয়ের তথ্য আপডেট করা হয়েছে"));
  return response;
});

const deleteBook = AsyncHandler(async (req, res) => {
  const { branchId, bookId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchLibraryServices.deleteBookService(
    branchId,
    userId,
    bookId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "বই ডিলিট করা হয়েছে"));
  return response;
});

const getIssues = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { issues, pagination } = await branchLibraryServices.getIssuesService(
    branchId,
    userId,
    req.query
  );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { issues, pagination },
        "Library issues fetched successfully"
      )
    );
  return response;
});

const createIssue = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { issue } = await branchLibraryServices.createIssueService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { issue }, "বই সফলভাবে ইস্যু করা হয়েছে"));
  return response;
});

const markIssueLost = AsyncHandler(async (req, res) => {
  const { branchId, issueId } = req.params;
  const userId = req.user.id;

  const { issue } = await branchLibraryServices.markIssueLostService(
    branchId,
    userId,
    issueId,
    req.body
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { issue }, "বইটি হারানো হিসেবে চিহ্নিত করা হয়েছে"));
  return response;
});

const collectIssueFine = AsyncHandler(async (req, res) => {
  const { branchId, issueId } = req.params;
  const userId = req.user.id;

  const { issue } = await branchLibraryServices.collectIssueFineService(
    branchId,
    userId,
    issueId,
    req.body
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { issue }, "জরিমানা আদায় সম্পন্ন হয়েছে"));
  return response;
});

const returnIssue = AsyncHandler(async (req, res) => {
  const { branchId, issueId } = req.params;
  const userId = req.user.id;

  const { issue } = await branchLibraryServices.returnIssueService(
    branchId,
    userId,
    issueId,
    req.body
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { issue }, "বই ফেরত নেওয়া সম্পন্ন হয়েছে"));
  return response;
});

const deleteIssue = AsyncHandler(async (req, res) => {
  const { branchId, issueId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchLibraryServices.deleteIssueService(
    branchId,
    userId,
    issueId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "বই ইস্যু রেকর্ড ডিলিট করা হয়েছে"));
  return response;
});

const getFinances = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { finances, summary, pagination } =
    await branchLibraryServices.getLibraryFinancesService(
      branchId,
      userId,
      req.query
    );

  const response = res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { finances, summary, pagination },
        "Library finances fetched successfully"
      )
    );
  return response;
});

const createFinance = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { finance } = await branchLibraryServices.createLibraryFinanceService(
    branchId,
    userId,
    req.body
  );

  const response = res
    .status(201)
    .json(new ApiResponse(201, { finance }, "লাইব্রেরি হিসাব সংরক্ষণ করা হয়েছে"));
  return response;
});

const updateFinance = AsyncHandler(async (req, res) => {
  const { branchId, financeId } = req.params;
  const userId = req.user.id;

  const { finance } = await branchLibraryServices.updateLibraryFinanceService(
    branchId,
    userId,
    financeId,
    req.body
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { finance }, "লাইব্রেরি হিসাব আপডেট করা হয়েছে"));
  return response;
});

const deleteFinance = AsyncHandler(async (req, res) => {
  const { branchId, financeId } = req.params;
  const userId = req.user.id;

  const { deleted } = await branchLibraryServices.deleteLibraryFinanceService(
    branchId,
    userId,
    financeId
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { deleted }, "লাইব্রেরি হিসাব ডিলিট করা হয়েছে"));
  return response;
});

const branchLibraryControllers = {
  getCategories,
  createCategory,
  deleteCategory,
  getAuthors,
  createAuthor,
  deleteAuthor,
  getLibrarySummary,
  getBooks,
  createBook,
  updateBook,
  deleteBook,
  getIssues,
  createIssue,
  markIssueLost,
  collectIssueFine,
  returnIssue,
  deleteIssue,
  getFinances,
  createFinance,
  updateFinance,
  deleteFinance,
};

export default branchLibraryControllers;
