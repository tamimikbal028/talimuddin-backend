import { AsyncHandler } from "../utils/AsyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import branchServices from "../services/branch.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";

// ==========================================
// 1. CREATE BRANCH
// ==========================================
const createBranch = AsyncHandler(async (req, res) => {
  const { branch } = await branchServices.createBranchService(
    req.body,
    req.user.id
  );

  return res
    .status(201)
    .json(new ApiResponse(201, { branch }, "Branch created successfully"));
});

// ==========================================
// 2. GET MY BRANCHES
// ==========================================
const getMyBranches = AsyncHandler(async (req, res) => {
  const result = await branchServices.getMyBranchesService(
    req.user.id,
    req.query
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branches: result.branches, pagination: result.pagination },
        "My branches fetched successfully"
      )
    );
});

// ==========================================
// 2.1. BRANCH DIRECTORY SEARCH
// ==========================================
const searchBranches = AsyncHandler(async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  const { branches } = await branchServices.searchBranchesService(query);

  return res
    .status(200)
    .json(new ApiResponse(200, { branches }, "Branches searched successfully"));
});

// ==========================================
// 2.3. GET MAIN BRANCHES
// ==========================================
const getMainBranches = AsyncHandler(async (req, res) => {
  const result = await branchServices.getMainBranchesService();

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branches: result.branches },
        "Main branches fetched successfully"
      )
    );
});

// ==========================================
// 3. GET BRANCH DETAILS
// ==========================================
const getBranchDetails = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const { branch, meta } = await branchServices.getBranchDetailsService(
    branchId,
    req.user?.id
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branch, meta },
        "Branch details fetched successfully"
      )
    );
});

// ==========================================
// 4. JOIN BRANCH (by join code)
// ==========================================
const joinBranch = AsyncHandler(async (req, res) => {
  const { joinCode } = req.body;

  if (!joinCode) {
    throw new ApiError(400, "Join code is required");
  }

  const { branch_id, branch_name } = await branchServices.joinBranchService(
    req.user.id,
    joinCode
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branch_id, branch_name },
        "Joined branch successfully"
      )
    );
});

// ==========================================
// 6. DELETE BRANCH
// ==========================================
const deleteBranch = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;

  const { branch_id: id } = await branchServices.deleteBranchService(
    branchId,
    req.user.id,
    req.user.user_type
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, { branch_id: id }, "Branch deleted successfully")
    );
});

// ==========================================
// 7. UPDATE BRANCH
// ==========================================
const updateBranch = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;

  const { branch } = await branchServices.updateBranchService(
    branchId,
    req.user.id,
    req.body
  );

  return res
    .status(200)
    .json(new ApiResponse(200, { branch }, "Branch updated successfully"));
});

// ==========================================
// 8. GET BRANCH MEMBERS
// ==========================================
const getBranchMembers = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const result = await branchServices.getBranchMembersService(
    branchId,
    req.user.id,
    req.query
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        members: result.members,
        pagination: result.pagination,
        meta: result.meta,
      },
      "Branch members fetched successfully"
    )
  );
});

// ==========================================
// 10. REMOVE MEMBER
// ==========================================
const removeMember = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const { userId } = req.body || {};

  const {
    branch_id: id,
    user_id: removedUserId,
    member_id: removedMemberId,
  } = await branchServices.removeMemberService(
    branchId,
    req.user.id,
    userId || null,
    memberId || null
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branch_id: id, user_id: removedUserId, member_id: removedMemberId },
        "Member removed successfully"
      )
    );
});

// ==========================================
// 13. ADD MANUAL MEMBER
// ==========================================
const addMember = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;

  const { member } = await branchServices.addMemberService(
    branchId,
    req.user.id,
    req.body
  );

  return res
    .status(201)
    .json(new ApiResponse(201, { member }, "Member added successfully"));
});

// ==========================================
// 14. UPDATE MEMBER DETAILS
// ==========================================
const updateMember = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;

  const { member } = await branchServices.updateMemberService(
    branchId,
    req.user.id,
    memberId,
    req.body
  );

  return res
    .status(200)
    .json(new ApiResponse(200, { member }, "Member updated successfully"));
});

// ==========================================
// 15. SEARCH USERS (App Admin only)
// ==========================================
const searchUsers = AsyncHandler(async (req, res) => {
  const query =
    typeof req.query.query === "string" ? req.query.query : req.query.q || "";
  const branchId = req.query.branchId || req.query.branch_id || null;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 15;

  const { users, pagination } = await branchServices.searchUsersService(
    { query, page, limit },
    req.user.id,
    branchId
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, { users, pagination }, "Users searched successfully")
    );
});

// ==========================================
// 16. ADD BRANCH ADMIN (App Admin only)
// ==========================================
const addBranchAdmin = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const { user_id } = req.body;

  const result = await branchServices.addBranchAdminService(
    branchId,
    req.user.id,
    user_id
  );

  return res
    .status(201)
    .json(new ApiResponse(201, result, "Branch admin added successfully"));
});

// ==========================================
// 17. ADD BRANCH MODERATOR (Branch Admin / App Admin)
// ==========================================
const addBranchModerator = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const { user_id, allowed_category_ids } = req.body;

  const result = await branchServices.addBranchModeratorService(
    branchId,
    req.user.id,
    user_id,
    allowed_category_ids
  );

  return res
    .status(201)
    .json(new ApiResponse(201, result, "Branch moderator added successfully"));
});

// ==========================================
// 18. GET ALL BRANCHES
// ==========================================
const getAllBranches = AsyncHandler(async (req, res) => {
  const result = await branchServices.getAllBranchesService(req.query);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { branches: result.branches, pagination: result.pagination },
        "All branches fetched successfully"
      )
    );
});

// ==========================================
// 19. GET BRANCH ADMINS
// ==========================================
const getBranchAdmins = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const result = await branchServices.getBranchAdminsService(
    branchId,
    req.user.id
  );

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Branch admins fetched successfully"));
});

// ==========================================
// 20. GET BRANCH MODERATORS
// ==========================================
const getBranchModerators = AsyncHandler(async (req, res) => {
  const { branchId } = req.params;
  const result = await branchServices.getBranchModeratorsService(
    branchId,
    req.user.id
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, result, "Branch moderators fetched successfully")
    );
});

// ==========================================
// 21. REMOVE BRANCH ADMIN
// ==========================================
const removeBranchAdmin = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const result = await branchServices.removeBranchAdminService(
    branchId,
    req.user.id,
    memberId
  );

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Branch admin removed successfully"));
});

// ==========================================
// 22. REMOVE BRANCH MODERATOR
// ==========================================
const removeBranchModerator = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const result = await branchServices.removeBranchModeratorService(
    branchId,
    req.user.id,
    memberId
  );

  return res
    .status(200)
    .json(
      new ApiResponse(200, result, "Branch moderator removed successfully")
    );
});

// ==========================================
// 23. UPDATE BRANCH MODERATOR
// ==========================================
const updateBranchModerator = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;
  const { allowed_category_ids } = req.body;

  const result = await branchServices.updateBranchModeratorService(
    branchId,
    req.user.id,
    memberId,
    allowed_category_ids
  );

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        result,
        "Branch moderator permissions updated successfully"
      )
    );
});

// ==========================================
// 24. GET SINGLE BRANCH MEMBER DETAILS
// ==========================================
const getBranchMemberDetails = AsyncHandler(async (req, res) => {
  const { branchId, memberId } = req.params;

  const { member } = await branchServices.getBranchMemberDetailsService(
    branchId,
    memberId,
    req.user.id
  );

  const response = res
    .status(200)
    .json(new ApiResponse(200, { member }, "Student details fetched successfully"));
  return response;
});

const branchControllers = {
  createBranch,
  getAllBranches,
  getMyBranches,
  searchBranches,
  getMainBranches,
  getBranchDetails,
  joinBranch,
  removeMember,
  deleteBranch,
  updateBranch,
  getBranchMembers,
  getBranchMemberDetails,
  addMember,
  updateMember,
  searchUsers,
  addBranchAdmin,
  addBranchModerator,
  updateBranchModerator,
  getBranchAdmins,
  getBranchModerators,
  removeBranchAdmin,
  removeBranchModerator,
};

export default branchControllers;
