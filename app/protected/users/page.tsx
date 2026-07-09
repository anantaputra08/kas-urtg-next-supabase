"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Profile, UserRole } from "@/lib/types";

const ROLE_LABELS: Record<UserRole, string> = {
  admin_urtg: "Admin URTG",
  bendahara_urtg: "Bendahara URTG",
  ketua_urtg: "Ketua URTG",
};

export default function UserManagementPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  console.log("RENDERED NEW USER PAGE - CURRENT ROLE:", currentUser?.role);
  const [users, setUsers] = useState<Profile[]>([]);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<UserRole>("bendahara_urtg");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    const supabase = createClient();
    setIsLoading(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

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

      if (prof) {
        const fullProfile = {
          ...prof,
          role: roleName,
        } as Profile;
        
        setCurrentUser(fullProfile);
        
        if (roleName !== "admin_urtg") {
          setError("Anda tidak memiliki hak akses untuk mengelola user.");
          setIsLoading(false);
          return;
        }
      }
    }

    const { data: list } = await supabase
      .from("profiles")
      .select(`
        *,
        user_roles (
          roles (
            name
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (list) {
      const mappedUsers = list.map((u: any) => ({
        ...u,
        role: u.user_roles?.[0]?.roles?.name || null,
      }));
      setUsers(mappedUsers as Profile[]);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEditClick = (u: Profile) => {
    setEditingUserId(u.id);
    setEditName(u.name || "");
    setEditRole((u.role as UserRole) || "bendahara_urtg");
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setEditName("");
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId) return;
    setIsSaving(true);
    setError(null);

    const supabase = createClient();

    try {
      // 1. Update name in profile
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          name: editName,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingUserId);

      if (updateErr) throw updateErr;

      // 2. Delete existing roles
      await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", editingUserId);

      // 3. Insert new role
      const { data: targetRole } = await supabase
        .from("roles")
        .select("id")
        .eq("name", editRole)
        .single();

      if (targetRole) {
        const { error: insertErr } = await supabase
          .from("user_roles")
          .insert({
            user_id: editingUserId,
            role_id: targetRole.id,
          });
        if (insertErr) throw insertErr;
      }

      setEditingUserId(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui user.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading data user...</div>;
  }

  const currentUserRole = currentUser?.role;

  if (currentUserRole !== "admin_urtg") {
    return (
      <div className="p-6 text-red-500 font-semibold">
        Akses Ditolak. Hanya Admin URTG yang dapat mengelola pengguna.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Kelola Pengguna</h1>
        <p className="text-sm text-muted-foreground">
          Kelola peran (*role*) dan informasi dasar pengguna Kas URTG.
        </p>
      </div>

      {error && <p className="text-sm text-red-500 font-semibold">{error}</p>}

      {/* Editing Form */}
      {editingUserId && (
        <Card className="border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Edit Profil Pengguna</CardTitle>
            <CardDescription>Ubah nama dan tetapkan peran fungsional dalam sistem.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveUser} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit_name">Nama Lengkap</Label>
                  <Input
                    id="edit_name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_role">Peran / Role</Label>
                  <select
                    id="edit_role"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                    required
                  >
                    <option value="bendahara_urtg" className="dark:text-black">Bendahara URTG</option>
                    <option value="ketua_urtg" className="dark:text-black">Ketua URTG</option>
                    <option value="admin_urtg" className="dark:text-black">Admin URTG</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={handleCancelEdit} disabled={isSaving}>
                  Batal
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Users Table */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-4">Nama</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Terdaftar Pada</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-muted/20">
                    <td className="px-6 py-4 font-medium">{u.name || "-"}</td>
                    <td className="px-6 py-4">{u.email}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          u.role === "admin_urtg"
                            ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                            : u.role === "ketua_urtg"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                            : "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {ROLE_LABELS[u.role as UserRole] || u.role || "Belum ada Role"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString("id-ID", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Button size="sm" variant="ghost" onClick={() => handleEditClick(u)}>
                        Edit Peran
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
