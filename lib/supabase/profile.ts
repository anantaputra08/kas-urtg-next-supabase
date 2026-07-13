import { createClient } from "./server";
import { Profile } from "@/lib/types";

export async function getUserProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(`
      id,
      name,
      email,
      created_at,
      updated_at
    `)
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return {
      id: user.id,
      name: user.user_metadata?.name || null,
      email: user.email || null,
      role: (user.user_metadata?.role as any) || null,
      created_at: user.created_at,
      updated_at: user.updated_at || user.created_at,
    };
  }

  // Fetch role name dynamically from database user_roles
  let { data: userRole } = await supabase
    .from("user_roles")
    .select(`
      roles (
        name
      )
    `)
    .eq("user_id", user.id)
    .maybeSingle();

  let roleName = (userRole as any)?.roles?.name || null;

  if (!roleName) {
    // Automatically assign default role 'bendahara_urtg' (ID: 2)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceRoleKey) {
      const { createClient: createJSClient } = require("@supabase/supabase-js");
      const adminClient = createJSClient(supabaseUrl, serviceRoleKey);
      
      // Ensure profile exists first
      await adminClient.from("profiles").upsert({
        id: user.id,
        name: user.user_metadata?.name || "User",
        email: user.email,
        updated_at: new Date().toISOString()
      });

      // Insert role
      const { error: insertRoleErr } = await adminClient
        .from("user_roles")
        .insert({
          user_id: user.id,
          role_id: 2 // bendahara_urtg
        });
      
      if (!insertRoleErr) {
        roleName = "bendahara_urtg";
      }
    }
  }

  return {
    ...(profile as any),
    role: roleName,
  } as Profile;
}

export async function getUserPermissions(): Promise<string[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return [];

  const { data, error } = await supabase.rpc("get_user_permissions", {
    user_id: user.id,
  });

  if (error || !data) return [];

  return (data as any[]).map((item) => item.permission_name);
}

export async function hasPermission(permissionName: string): Promise<boolean> {
  const permissions = await getUserPermissions();
  return permissions.includes(permissionName);
}
