import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile-form";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth/login");
  }

  // Get current profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Get user role
  const { data: userRole } = await supabase
    .from("user_roles")
    .select(`
      roles (
        name
      )
    `)
    .eq("user_id", user.id)
    .maybeSingle();

  const roleName = (userRole as any)?.roles?.name || null;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Profil Saya</h1>
        <p className="text-muted-foreground text-sm">
          Perbarui nama lengkap dan kata sandi akun Anda di sini.
        </p>
      </div>

      <ProfileForm
        email={user.email ?? ""}
        initialName={profile?.name || ""}
        roleName={roleName}
      />
    </div>
  );
}
