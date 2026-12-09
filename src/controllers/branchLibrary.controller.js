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
    .json(new ApiResponse(200, { deleted }, "ক্যাটাগরি মুছে ফেলা হয়েছে"));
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
    .json(new ApiResponse(200, { deleted }, "লেখক মুছে ফেলা হয়েছে"));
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
    .json(new ApiResponse(200, { deleted }, "বই মুছে ফেলা হয়েছে"));
  return response;
});

const branchLibraryControllers = {
  getCategories,
  createCategory,
  deleteCategory,
  getAuthors,
  createAuthor,
  deleteAuthor,
  getBooks,
  createBook,
  updateBook,
  deleteBook,
};

export default branchLibraryControllers;
