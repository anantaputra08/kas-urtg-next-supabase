"use client";

import { useEffect, useState, use } from "react";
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
import { AnggaranTahunan, Proyek, ProyekPaguSumberDana } from "@/lib/types";

const SUMBER_DANA_OPTIONS = [
  { value: "kas_jemaat", label: "Kas Jemaat" },
  { value: "hibah_pokja_pembangunan", label: "Hibah Pokja Pembangunan" },
];

interface EditProps {
  params: Promise<{
    id: string;
  }>;
}

export default function EditProyekPage({ params }: EditProps) {
  const { id } = use(params);
  const router = useRouter();
  const [anggaranList, setAnggaranList] = useState<AnggaranTahunan[]>([]);
  const [anggaranTahunanId, setAnggaranTahunanId] = useState<string>("");
  const [noProyek, setNoProyek] = useState("");
  const [namaProyek, setNamaProyek] = useState("");
  const [uangSblmSistem, setUangSblmSistem] = useState("0");
  const [status, setStatus] = useState("berjalan");
  const [catatan, setCatatan] = useState("");
  const [paguList, setPaguList] = useState<Array<{ sumber_dana: string; nominal: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      // Load years list
      const { data: years } = await supabase
        .from("anggaran_tahunan")
        .select("*")
        .order("tahun", { ascending: false });
      if (years) setAnggaranList(years as AnggaranTahunan[]);

      // Load project details
      const { data: proyek } = await supabase
        .from("proyek")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!proyek) {
        setError("Proyek tidak ditemukan.");
        setIsLoading(false);
        return;
      }

      setAnggaranTahunanId(proyek.anggaran_tahunan_id.toString());
      setNoProyek(proyek.no_proyek);
      setNamaProyek(proyek.nama_proyek);
      setUangSblmSistem(proyek.uang_sdh_diminta_sblm_sistem.toString());
      setStatus(proyek.status);
      setCatatan(proyek.catatan || "");

      // Load project pagu list
      const { data: pagu } = await supabase
        .from("proyek_pagu_sumber_dana")
        .select("*")
        .eq("proyek_id", id);

      if (pagu && pagu.length > 0) {
        setPaguList(
          pagu.map((p) => ({
            sumber_dana: p.sumber_dana,
            nominal: p.nominal.toString(),
          }))
        );
      } else {
        setPaguList([{ sumber_dana: "kas_jemaat", nominal: "" }]);
      }

      setIsLoading(false);
    }

    loadData();
  }, [id]);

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
    setIsSaving(true);
    setError(null);

    const supabase = createClient();

    try {
      // 1. Update Project
      const { error: proyekError } = await supabase
        .from("proyek")
        .update({
          anggaran_tahunan_id: parseInt(anggaranTahunanId),
          no_proyek: noProyek,
          nama_proyek: namaProyek,
          uang_sdh_diminta_sblm_sistem: parseFloat(uangSblmSistem) || 0,
          status,
          catatan: catatan || null,
          sumber_dana_default: paguList[0]?.sumber_dana || "kas_jemaat",
        })
        .eq("id", id);

      if (proyekError) throw proyekError;

      // 2. Delete existing Pagu Sumber Dana
      const { error: deleteError } = await supabase
        .from("proyek_pagu_sumber_dana")
        .delete()
        .eq("proyek_id", id);

      if (deleteError) throw deleteError;

      // 3. Insert updated Pagu
      const paguRows = paguList.map((p) => ({
        proyek_id: parseInt(id),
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

      router.push(`/protected/proyek/${id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat memperbarui proyek.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading proyek...</div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/protected/proyek/${id}`}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali ke Detail
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Edit Proyek</CardTitle>
          <CardDescription>Perbarui data proyek dan pagu alokasi anggaran.</CardDescription>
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
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" asChild disabled={isSaving}>
                <Link href={`/protected/proyek/${id}`}>Batal</Link>
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Perbarui Proyek"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
