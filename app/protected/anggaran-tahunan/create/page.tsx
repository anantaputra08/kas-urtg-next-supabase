"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CreateAnggaranTahunanPage() {
  const router = useRouter();
  const [tahun, setTahun] = useState<number>(new Date().getFullYear());
  const [keterangan, setKeterangan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const supabase = createClient();

    try {
      // Check if unique
      const { data: existing } = await supabase
        .from("anggaran_tahunan")
        .select("id")
        .eq("tahun", tahun)
        .maybeSingle();

      if (existing) {
        setError(`Tahun anggaran ${tahun} sudah ada.`);
        setIsLoading(false);
        return;
      }

      // Insert new annual budget
      const { error: insertError } = await supabase
        .from("anggaran_tahunan")
        .insert({
          tahun,
          keterangan: keterangan || null,
        });

      if (insertError) throw insertError;

      router.push("/protected/anggaran-tahunan");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat menyimpan data.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/anggaran-tahunan">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Tambah Anggaran Tahunan</CardTitle>
          <CardDescription>
            Masukkan detail tahun anggaran baru. Anda dapat membagikan pagu nominal untuk masing-masing proyek di halaman proyek.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tahun">Tahun Anggaran</Label>
              <Input
                id="tahun"
                type="number"
                min={2000}
                max={2100}
                value={tahun}
                onChange={(e) => setTahun(parseInt(e.target.value))}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="keterangan">Keterangan</Label>
              <Input
                id="keterangan"
                type="text"
                placeholder="Rencana anggaran pembangunan dan operasional"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
              />
            </div>

            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                asChild
                disabled={isLoading}
              >
                <Link href="/protected/anggaran-tahunan">Batal</Link>
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Menyimpan..." : "Simpan Anggaran"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
