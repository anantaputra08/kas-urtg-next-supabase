"use client";

import React, { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RefreshCw, Save, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";

interface ProfileFormProps {
  initialName: string;
  email: string;
  roleName: string | null;
}

const ROLE_LABELS: Record<string, string> = {
  admin_urtg: "Admin URTG",
  bendahara_urtg: "Bendahara URTG",
  ketua_urtg: "Ketua URTG",
};

export function ProfileForm({ initialName, email, roleName }: ProfileFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState(initialName);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (password && password !== confirmPassword) {
      setMessage({ type: "error", text: "Konfirmasi kata sandi tidak cocok." });
      return;
    }

    setLoading(true);
    try {
      // 1. Update Profile Name in database
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User tidak terautentikasi.");

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ 
          name: name.trim(),
          updated_at: new Date().toISOString()
        })
        .eq("id", user.id);

      if (profileError) throw profileError;

      // 2. Update Password if filled
      if (password) {
        const { error: authError } = await supabase.auth.updateUser({
          password: password
        });
        if (authError) throw authError;
      }

      setMessage({ type: "success", text: "Profil dan kata sandi berhasil diperbarui!" });
      setPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Gagal memperbarui profil." });
    } finally {
      setLoading(false);
    }
  };

  const formattedRole = roleName ? ROLE_LABELS[roleName] || roleName : "Belum ada Role";

  return (
    <form onSubmit={handleSubmit}>
      <Card className="border border-border shadow-md bg-card overflow-hidden">
        <CardHeader className="pb-4 border-b">
          <CardTitle className="text-xl flex items-center gap-2">
            <KeyRound className="text-primary" size={20} /> Informasi Akun & Kredensial
          </CardTitle>
          <CardDescription>
            Ubah nama tampilan atau perbarui kata sandi login Anda.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          {message && (
            <div className={`p-4 rounded-lg border text-sm ${
              message.type === "success" 
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" 
                : "bg-red-500/10 text-red-600 border-red-500/20"
            }`}>
              {message.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Alamat Email</Label>
              <Input 
                id="email" 
                value={email} 
                disabled 
                className="bg-muted cursor-not-allowed opacity-80"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="role">Peran Ditugaskan</Label>
              <Input 
                id="role" 
                value={formattedRole} 
                disabled 
                className="bg-muted cursor-not-allowed opacity-80 uppercase text-xs font-semibold"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Nama Lengkap</Label>
            <Input 
              id="name" 
              placeholder="Nama Lengkap Anda" 
              value={name} 
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="border-t pt-5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Ubah Kata Sandi (Opsional)</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Kata Sandi Baru</Label>
                <Input 
                  id="password" 
                  type="password"
                  placeholder="Min. 6 Karakter" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm_password">Konfirmasi Kata Sandi Baru</Label>
                <Input 
                  id="confirm_password" 
                  type="password"
                  placeholder="Ulangi Kata Sandi" 
                  value={confirmPassword} 
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="border-t bg-muted/10 p-4 flex justify-end">
          <Button type="submit" disabled={loading} className="flex items-center gap-1">
            {loading ? <RefreshCw className="animate-spin" size={14} /> : <Save size={14} />}
            Simpan Perubahan
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
