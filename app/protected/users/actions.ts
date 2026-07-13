"use server";

import { createClient } from "@supabase/supabase-js";

// Initialize admin Supabase client using Service Role Key
function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di environment variables (.env.local). Silakan tambahkan kunci ini agar dapat mengelola pengguna.");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

interface CreateUserParams {
  email: string;
  name: string;
  role: string;
}

export async function createUserAction(params: CreateUserParams) {
  try {
    const supabase = createAdminClient();

    // 1. Create user in Supabase auth.users (auto-confirm email)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: params.email,
      password: "PasswordUrtg123!", // Default password, user can change later
      email_confirm: true,
      user_metadata: { name: params.name }
    });

    if (authError) {
      return { success: false, error: authError.message };
    }

    const userId = authData.user.id;

    // 2. Insert/Upsert profile
    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        name: params.name,
      });

    if (profileError) {
      // Rollback auth user
      await supabase.auth.admin.deleteUser(userId);
      return { success: false, error: `Gagal menyimpan profil: ${profileError.message}` };
    }

    // 3. Fetch Role ID
    const { data: roleData, error: roleError } = await supabase
      .from("roles")
      .select("id")
      .eq("name", params.role)
      .single();

    if (roleError) {
      // Rollback auth user
      await supabase.auth.admin.deleteUser(userId);
      return { success: false, error: `Role ${params.role} tidak ditemukan di database.` };
    }

    // 4. Link role in user_roles
    const { error: linkError } = await supabase
      .from("user_roles")
      .insert({
        user_id: userId,
        role_id: roleData.id
      });

    if (linkError) {
      // Rollback auth user
      await supabase.auth.admin.deleteUser(userId);
      return { success: false, error: `Gagal memetakan peran user: ${linkError.message}` };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Terjadi kesalahan server saat mendaftarkan user." };
  }
}

export async function deleteUserAction(userId: string) {
  try {
    const supabase = createAdminClient();

    // 1. Delete user from auth.users (cascade should clean other tables, but we do it manually just in case)
    const { error: deleteAuthErr } = await supabase.auth.admin.deleteUser(userId);
    if (deleteAuthErr) {
      return { success: false, error: deleteAuthErr.message };
    }

    // 2. Delete database mappings
    await supabase.from("user_roles").delete().eq("user_id", userId);
    await supabase.from("profiles").delete().eq("id", userId);

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || "Gagal menghapus user." };
  }
}
