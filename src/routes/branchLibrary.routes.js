import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createLibraryCategorySchema,
  createLibraryAuthorSchema,
  createBookSchema,
  updateBookSchema,
} from "../validators/branchLibrary.validator.js";
import branchLibraryControllers from "../controllers/branchLibrary.controller.js";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router
  .route("/categories")
  .get(branchLibraryControllers.getCategories)
  .post(
    validate(createLibraryCategorySchema),
    branchLibraryControllers.createCategory
  );

router
  .route("/categories/:categoryId")
  .delete(branchLibraryControllers.deleteCategory);

router
  .route("/authors")
  .get(branchLibraryControllers.getAuthors)
  .post(
    validate(createLibraryAuthorSchema),
    branchLibraryControllers.createAuthor
  );

router
  .route("/authors/:authorId")
  .delete(branchLibraryControllers.deleteAuthor);

router
  .route("/books")
  .get(branchLibraryControllers.getBooks)
  .post(validate(createBookSchema), branchLibraryControllers.createBook);

router
  .route("/books/:bookId")
  .patch(validate(updateBookSchema), branchLibraryControllers.updateBook)
  .delete(branchLibraryControllers.deleteBook);

export default router;
