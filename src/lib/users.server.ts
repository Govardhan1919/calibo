import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type AccountRole = "admin" | "trainer" | "student";

export interface NewAccount {
  full_name: string;
  email: string;
  password: string;
  phone?: string | undefined;
  role: AccountRole;
}

export type Result = { ok: true; id: string } | { ok: false; error: string };

function authMessage(message: string): string {
  if (/already (been )?registered|already exists/i.test(message))
    return "An account with this email already exists.";
  if (/password/i.test(message)) return "That password is not accepted. Choose a stronger one.";
  if (/email/i.test(message)) return "That email address is not valid.";
  return "The account could not be saved. Please try again.";
}

export async function adminCount(): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if (error) throw new Error("Could not check administrators");
  return count ?? 0;
}

/** Creates a ready-to-use account (no confirmation email) and gives it exactly one role. */
export async function createAccountWithRole(input: NewAccount): Promise<Result> {
  const phone = input.phone?.trim() || null;
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name, ...(phone ? { phone } : {}) },
  });
  if (error || !data.user) {
    console.error("createUser failed", error?.message);
    return { ok: false, error: authMessage(error?.message ?? "") };
  }
  const id = data.user.id;
  const profile = await supabaseAdmin
    .from("profiles")
    .upsert({ id, full_name: input.full_name, email: input.email, phone });
  const role = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: input.role });
  if (profile.error || role.error) {
    console.error("account setup failed", profile.error?.message, role.error?.message);
    await supabaseAdmin.auth.admin.deleteUser(id);
    return { ok: false, error: "The account could not be saved. Please try again." };
  }
  return { ok: true, id };
}

export async function roleOf(userId: string): Promise<AccountRole | null> {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  return data?.role ?? null;
}

export async function updateAccountDetails(input: {
  id: string;
  full_name: string;
  phone?: string | undefined;
  password?: string | undefined;
}): Promise<Result> {
  const phone = input.phone?.trim() || null;
  const profile = await supabaseAdmin
    .from("profiles")
    .update({ full_name: input.full_name, phone })
    .eq("id", input.id);
  if (profile.error) {
    console.error("profile update failed", profile.error.message);
    return { ok: false, error: "The details could not be saved. Please try again." };
  }
  if (input.password) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(input.id, {
      password: input.password,
    });
    if (error) {
      console.error("password update failed", error.message);
      return { ok: false, error: authMessage(error.message) };
    }
  }
  return { ok: true, id: input.id };
}

export async function deleteAccountById(id: string): Promise<Result> {
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) {
    console.error("deleteUser failed", error.message);
    return { ok: false, error: "The account could not be removed. Please try again." };
  }
  return { ok: true, id };
}
