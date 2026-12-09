import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  collectIssueFineSchema,
  createBookIssueSchema,
  createBookSchema,
  createLibraryAuthorSchema,
  createLibraryCategorySchema,
  createLibraryFinanceSchema,
  markBookLostSchema,
  returnBookIssueSchema,
  updateBookSchema,
  updateLibraryFinanceSchema,
} from "../validators/branchLibrary.validator.js";
import branchLibraryControllers from "../controllers/branchLibrary.controller.js";

const router = Router({ mergeParams: true });

router.use(verifyJWT);

router.get("/summary", branchLibraryControllers.getLibrarySummary);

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

router
  .route("/issues")
  .get(branchLibraryControllers.getIssues)
  .post(validate(createBookIssueSchema), branchLibraryControllers.createIssue);

router
  .route("/issues/:issueId/return")
  .patch(
    validate(returnBookIssueSchema),
    branchLibraryControllers.returnIssue
  );

router
  .route("/issues/:issueId/lost")
  .patch(
    validate(markBookLostSchema),
    branchLibraryControllers.markIssueLost
  );

router
  .route("/issues/:issueId/collect-fine")
  .patch(
    validate(collectIssueFineSchema),
    branchLibraryControllers.collectIssueFine
  );

router.route("/issues/:issueId").delete(branchLibraryControllers.deleteIssue);

router
  .route("/finances")
  .get(branchLibraryControllers.getFinances)
  .post(
    validate(createLibraryFinanceSchema),
    branchLibraryControllers.createFinance
  );

router
  .route("/finances/:financeId")
  .patch(
    validate(updateLibraryFinanceSchema),
    branchLibraryControllers.updateFinance
  )
  .delete(branchLibraryControllers.deleteFinance);

export default router;
