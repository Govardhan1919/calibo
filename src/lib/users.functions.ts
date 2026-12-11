import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { firstAdminSchema, newAccountSchema, updateAccountSchema } from "./account-schemas";
import {
  adminCount,
  createAccountWithRole,
  deleteAccountById,
  roleOf,
  updateAccountDetails,
  type Result,
} from "./users.server";

const DENIED: Result = { ok: false, error: "Only an administrator can do that." };

/** First-run only: creates the administrator while the academy has none. */
export const setupFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => firstAdminSchema.parse(d))
  .handler(async ({ data }): Promise<Result> => {
    if ((await adminCount()) > 0) {
      return { ok: false, error: "An administrator already exists. Please sign in." };
    }
    return createAccountWithRole({ ...data, role: "admin" });
  });

export const createAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => newAccountSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return DENIED;
    return createAccountWithRole(data);
  });

export const updateAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => updateAccountSchema.parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return DENIED;
    const target = await roleOf(data.id);
    if (target !== "trainer" && target !== "student") {
      return { ok: false, error: "Only student and trainer accounts can be edited here." };
    }
    return updateAccountDetails(data);
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) return DENIED;
    const target = await roleOf(data.id);
    if (target !== "trainer" && target !== "student") {
      return { ok: false, error: "Only student and trainer accounts can be removed here." };
    }
    return deleteAccountById(data.id);
  });
