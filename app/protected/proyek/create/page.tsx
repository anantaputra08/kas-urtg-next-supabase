"use client";

import { useEffect, useState } from "react";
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
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { AnggaranTahunan } from "@/lib/types";

const SUMBER_DANA_OPTIONS = [
  { value: "kas_jemaat", label: "Kas Jemaat" },
  { value: "hibah_pokja_pembangunan", label: "Hibah Pokja Pembangunan" },
];

export default function CreateProyekPage() {
  const router = useRouter();
  const [anggaranList, setAnggaranList] = useState<AnggaranTahunan[]>([]);
  const [anggaranTahunanId, setAnggaranTahunanId] = useState<string>("");
  const [noProyek, setNoProyek] = useState("");
  const [namaProyek, setNamaProyek] = useState("");
  const [uangSblmSistem, setUangSblmSistem] = useState("0");
  const [status, setStatus] = useState("berjalan");
  const [catatan, setCatatan] = useState("");
  const [paguList, setPaguList] = useState<Array<{ sumber_dana: string; nominal: string }>>([
    { sumber_dana: "kas_jemaat", nominal: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadAnggaran() {
      const supabase = createClient();
      const { data } = await supabase
        .from("anggaran_tahunan")
        .select("*")
        .order("tahun", { ascending: false });

      if (data) {
        setAnggaranList(data as AnggaranTahunan[]);
        if (data.length > 0) {
          setAnggaranTahunanId(data[0].id.toString());
        }
      }
    }
    loadAnggaran();
  }, []);

  const addPaguRow = () => {
    setPaguList([...paguList, { sumber_dana: "hibah_pokja_pembangunan", nominal: "" }]);
  };

  const removePaguRow = (index: number) => {
    const updated = [...paguList];
    updated.splice(index, 1);
    setPaguList(updated);
  };

  const updatePaguRow = (index: number, key: "sumber_dana" | "nominal", value: string) => {
    const updated = [...paguList];
    updated[index][key] = value;
    setPaguList(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const supabase = createClient();

    if (!anggaranTahunanId) {
      setError("Pilih tahun anggaran terlebih dahulu.");
      setIsLoading(false);
      return;
    }

    try {
      // Validate unique no_proyek
      const { data: existing } = await supabase
        .from("proyek")
        .select("id")
        .eq("no_proyek", noProyek)
        .maybeSingle();

      if (existing) {
        setError(`No proyek "${noProyek}" sudah terdaftar.`);
        setIsLoading(false);
        return;
      }

      // 1. Insert Project
      const { data: proyek, error: proyekError } = await supabase
        .from("proyek")
        .insert({
          anggaran_tahunan_id: parseInt(anggaranTahunanId),
          no_proyek: noProyek,
          nama_proyek: namaProyek,
          uang_sdh_diminta_sblm_sistem: parseFloat(uangSblmSistem) || 0,
          status,
          catatan: catatan || null,
          sumber_dana_default: paguList[0]?.sumber_dana || "kas_jemaat",
        })
        .select()
        .single();

      if (proyekError) throw proyekError;

      // 2. Insert Pagu Sumber Dana details
      const paguRows = paguList.map((p) => ({
        proyek_id: proyek.id,
        sumber_dana: p.sumber_dana,
        nama_sumber_dana:
          SUMBER_DANA_OPTIONS.find((opt) => opt.value === p.sumber_dana)?.label ||
          p.sumber_dana,
        nominal: parseFloat(p.nominal) || 0,
      }));

      const { error: paguError } = await supabase
        .from("proyek_pagu_sumber_dana")
        .insert(paguRows);

      if (paguError) throw paguError;

      router.push("/protected/proyek");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat menyimpan proyek.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/proyek">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Tambah Proyek Baru</CardTitle>
          <CardDescription>
            Definisikan proyek dan tentukan pagu anggaran berdasarkan masing-masing sumber dana.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="anggaran_tahunan_id">Tahun Anggaran</Label>
                <select
                  id="anggaran_tahunan_id"
                  value={anggaranTahunanId}
                  onChange={(e) => setAnggaranTahunanId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  <option value="" disabled className="dark:text-black">
                    Pilih tahun...
                  </option>
                  {anggaranList.map((a) => (
                    <option key={a.id} value={a.id} className="dark:text-black">
                      {a.tahun}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="no_proyek">Nomor Proyek (Unique)</Label>
                <Input
                  id="no_proyek"
                  placeholder="PR-2026-001"
                  value={noProyek}
                  onChange={(e) => setNoProyek(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nama_proyek">Nama Proyek</Label>
              <Input
                id="nama_proyek"
                placeholder="Pembangunan Ruang Kelas Baru"
                value={namaProyek}
                onChange={(e) => setNamaProyek(e.target.value)}
                required
              />
            </div>

            {/* Pagu Sumber Dana Section */}
            <div className="space-y-4 rounded-lg border p-4 bg-muted/20">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Pagu Anggaran Proyek</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addPaguRow}
                  disabled={paguList.length >= SUMBER_DANA_OPTIONS.length}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Tambah Sumber
                </Button>
              </div>

              {paguList.map((row, index) => (
                <div key={index} className="flex gap-4 items-end">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor={`sumber_dana_${index}`}>Sumber Dana</Label>
                    <select
                      id={`sumber_dana_${index}`}
                      value={row.sumber_dana}
                      onChange={(e) => updatePaguRow(index, "sumber_dana", e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                    >
                      {SUMBER_DANA_OPTIONS.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          className="dark:text-black"
                          disabled={paguList.some(
                            (item, i) => i !== index && item.sumber_dana === opt.value
                          )}
                        >
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1 space-y-2">
                    <Label htmlFor={`nominal_${index}`}>Nominal Pagu (IDR)</Label>
                    <Input
                      id={`nominal_${index}`}
                      type="number"
                      placeholder="10000000"
                      value={row.nominal}
                      onChange={(e) => updatePaguRow(index, "nominal", e.target.value)}
                      min="1"
                      required
                    />
                  </div>

                  {paguList.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:bg-red-100 hover:text-red-900"
                      onClick={() => removePaguRow(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="uang_sdh_diminta">Uang Diminta Sebelum Sistem (IDR)</Label>
                <Input
                  id="uang_sdh_diminta"
                  type="number"
                  placeholder="0"
                  value={uangSblmSistem}
                  onChange={(e) => setUangSblmSistem(e.target.value)}
                  min="0"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status Proyek</Label>
                <select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  <option value="berjalan" className="dark:text-black">
                    Berjalan
                  </option>
                  <option value="selesai" className="dark:text-black">
                    Selesai
                  </option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="catatan">Catatan / Deskripsi</Label>
              <textarea
                id="catatan"
                placeholder="Catatan tambahan mengenai proyek ini..."
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" asChild disabled={isLoading}>
                <Link href="/protected/proyek">Batal</Link>
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Menyimpan..." : "Simpan Proyek"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
