import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import branchLibraryServices from "../services/branchLibrary.service.js";

const getBooks = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const userId = req.user.id;

  const { books } = await branchLibraryServices.getBooksService(
    branchId,
    userId,
    req.query
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { books }, "Library books fetched successfully"));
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
  getBooks,
  createBook,
  updateBook,
  deleteBook,
};

export default branchLibraryControllers;
