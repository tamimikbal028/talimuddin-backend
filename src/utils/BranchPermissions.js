import { supabase } from "../config/supabase.js";
import { ApiError } from "./ApiError.js";

/**
 * Verifies that the branch exists (not deleted) and that the user is strictly
 * either a Branch Admin or an App Admin (excludes Moderators and regular members).
 */
const RequireBranchAdminOrAppAdmin = async (
  branchId,
  userId,
  forbiddenMessage = "Only branch administrators or app administrators can access this resource"
) => {
  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .select("id, name, is_deleted")
    .eq("id", branchId)
    .maybeSingle();

  if (branchError || !branch || branch.is_deleted) {
    throw new ApiError(404, "Branch not found or has been deleted");
  }

  const { data: user } = await supabase
    .from("users")
    .select("user_type")
    .eq("id", userId)
    .maybeSingle();

  const isAppAdmin = user?.user_type === "ADMIN";

  const { data: membership } = await supabase
    .from("branch_memberships")
    .select("is_admin")
    .eq("branch_id", branchId)
    .eq("user_id", userId)
    .eq("is_deleted", false)
    .maybeSingle();

  const isAdmin = membership?.is_admin === true;

  if (!isAdmin && !isAppAdmin) {
    throw new ApiError(403, forbiddenMessage);
  }

  const access = { branch, isAdmin, isAppAdmin };
  return access;
};

export { RequireBranchAdminOrAppAdmin };
