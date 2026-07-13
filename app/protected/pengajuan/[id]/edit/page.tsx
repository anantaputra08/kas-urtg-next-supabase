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
import { Proyek, ProyekPaguSumberDana } from "@/lib/types";
import { formatRupiah } from "@/lib/utils";

const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
  };
  return mapping[key] || key;
};

const BULAN_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

const TEMPAT_OPTIONS = [
  { value: "gereja_induk", label: "Gereja Induk" },
  { value: "wisma_kasih", label: "Wisma Kasih" },
  { value: "kapanditan", label: "Kapanditan" },
  { value: "kebon", label: "Kebon" },
  { value: "kampung_anyar", label: "Kampung Anyar" },
  { value: "gambar", label: "Gambar" },
];

interface EditProps {
  params: Promise<{
    id: string;
  }>;
}

export default function EditPengajuanPage({ params }: EditProps) {
  const { id } = use(params);
  const router = useRouter();

  const [proyekList, setProyekList] = useState<Proyek[]>([]);
  const [proyekId, setProyekId] = useState<string>("");
  const [paguSources, setPaguSources] = useState<ProyekPaguSumberDana[]>([]);

  const [dari, setDari] = useState("URTG");
  const [bulan, setBulan] = useState<number>(new Date().getMonth() + 1);
  const [namaKegiatan, setNamaKegiatan] = useState("");
  const [tempatPelaksanaan, setTempatPelaksanaan] = useState<string[]>([]);
  const [sumberDana, setSumberDana] = useState("");
  const [sumberInput, setSumberInput] = useState("sistem");
  const [status, setStatus] = useState("draft");

  const [details, setDetails] = useState<Array<{ uraian_kegiatan: string; jumlah_diminta: string; keterangan: string }>>([]);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      // Load active projects
      const { data: proys } = await supabase
        .from("proyek")
        .select("*")
        .eq("status", "berjalan")
        .order("no_proyek", { ascending: true });
      if (proys) setProyekList(proys as Proyek[]);

      // Load submission details
      const { data: peng, error: pErr } = await supabase
        .from("pengajuan")
        .select(`
          *,
          details:pengajuan_detail(*)
        `)
        .eq("id", id)
        .maybeSingle();

      if (pErr || !peng) {
        setError("Pengajuan tidak ditemukan.");
        setIsLoading(false);
        return;
      }

      setProyekId(peng.proyek_id.toString());
      setDari(peng.dari);
      setNamaKegiatan(peng.nama_kegiatan);
      setSumberDana(peng.sumber_dana);
      setSumberInput(peng.sumber_input);
      setStatus(peng.status);

      // Parse Bulan
      if (peng.waktu_kegiatan_mulai) {
        const d = new Date(peng.waktu_kegiatan_mulai);
        setBulan(d.getMonth() + 1);
      }

      // Parse Tempat Pelaksanaan
      if (peng.tempat_pelaksanaan) {
        const splitted = peng.tempat_pelaksanaan.split(",").map((s: string) => s.trim());
        const selectedValues = TEMPAT_OPTIONS.filter((opt) =>
          splitted.includes(opt.label)
        ).map((opt) => opt.value);
        setTempatPelaksanaan(selectedValues);
      }

      // Set Details
      if (peng.details && peng.details.length > 0) {
        setDetails(
          peng.details.map((d: any) => ({
            uraian_kegiatan: d.uraian_kegiatan,
            jumlah_diminta: new Intl.NumberFormat("id-ID").format(Number(d.jumlah_diminta)),
            keterangan: d.keterangan || "",
          }))
        );
      } else {
        setDetails([{ uraian_kegiatan: "", jumlah_diminta: "", keterangan: "" }]);
      }

      setIsLoading(false);
    }
    loadData();
  }, [id]);

  useEffect(() => {
    if (!proyekId) return;

    async function loadPaguSources() {
      const supabase = createClient();
      const { data } = await supabase
        .from("proyek_pagu_sumber_dana")
        .select("*")
        .eq("proyek_id", proyekId);

      if (data) {
        setPaguSources(data as ProyekPaguSumberDana[]);
      }
    }
    loadPaguSources();
  }, [proyekId]);

  const toggleTempat = (val: string) => {
    if (tempatPelaksanaan.includes(val)) {
      setTempatPelaksanaan(tempatPelaksanaan.filter((t) => t !== val));
    } else {
      setTempatPelaksanaan([...tempatPelaksanaan, val]);
    }
  };

  const addDetailRow = () => {
    setDetails([...details, { uraian_kegiatan: "", jumlah_diminta: "", keterangan: "" }]);
  };

  const removeDetailRow = (index: number) => {
    const updated = [...details];
    updated.splice(index, 1);
    setDetails(updated);
  };

  const capitalizeWords = (str: string) => {
    if (!str) return "";
    return str
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const formatNumberInput = (value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) return "";
    return new Intl.NumberFormat("id-ID").format(parseInt(clean, 10));
  };

  const updateDetailRow = (
    index: number,
    key: "uraian_kegiatan" | "jumlah_diminta" | "keterangan",
    value: string
  ) => {
    const updated = [...details];
    if (key === "uraian_kegiatan" || key === "keterangan") {
      updated[index][key] = capitalizeWords(value);
    } else if (key === "jumlah_diminta") {
      updated[index][key] = formatNumberInput(value);
    }
    setDetails(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    if (tempatPelaksanaan.length === 0) {
      setError("Pilih minimal satu tempat pelaksanaan.");
      setIsSaving(false);
      return;
    }

    const supabase = createClient();

    try {
      // Get related project budget year
      const { data: proyek } = await supabase
        .from("proyek")
        .select(`
          *,
          anggaran_tahunan (
            tahun
          )
        `)
        .eq("id", proyekId)
        .single();

      if (!proyek) throw new Error("Proyek tidak ditemukan.");

      const tahun = proyek.anggaran_tahunan.tahun;
      const bulanLabel = BULAN_OPTIONS.find((b) => b.value === bulan)?.label || "";
      const periode = `${bulanLabel} ${tahun}`;

      // Date ranges
      const startDate = `${tahun}-${String(bulan).padStart(2, "0")}-01`;
      const lastDay = new Date(tahun, bulan, 0).getDate();
      const endDate = `${tahun}-${String(bulan).padStart(2, "0")}-${lastDay}`;

      const totalDiajukan = details.reduce((acc, d) => {
        const cleanVal = d.jumlah_diminta.replace(/\./g, "");
        return acc + (parseFloat(cleanVal) || 0);
      }, 0);

      const tempatLabels = tempatPelaksanaan
        .map((t) => TEMPAT_OPTIONS.find((opt) => opt.value === t)?.label || t)
        .join(", ");

      // 1. Update Pengajuan
      const { error: updateErr } = await supabase
        .from("pengajuan")
        .update({
          proyek_id: parseInt(proyekId),
          dari: capitalizeWords(dari),
          periode,
          nama_kegiatan: capitalizeWords(namaKegiatan),
          waktu_kegiatan_mulai: startDate,
          waktu_kegiatan_selesai: endDate,
          tempat_pelaksanaan: tempatLabels,
          sumber_dana: sumberDana,
          total_dana_diajukan: totalDiajukan,
          status,
          sumber_input: sumberInput,
        })
        .eq("id", id);

      if (updateErr) throw updateErr;

      // 2. Delete existing details
      const { error: deleteErr } = await supabase
        .from("pengajuan_detail")
        .delete()
        .eq("pengajuan_id", id);

      if (deleteErr) throw deleteErr;

      // 3. Insert updated details
      const detailRows = details.map((d, idx) => {
        const cleanVal = d.jumlah_diminta.replace(/\./g, "");
        return {
          pengajuan_id: parseInt(id),
          uraian_kegiatan: capitalizeWords(d.uraian_kegiatan),
          jumlah_diminta: parseFloat(cleanVal) || 0,
          keterangan: d.keterangan ? capitalizeWords(d.keterangan) : null,
          urutan: idx + 1,
        };
      });

      const { error: detailError } = await supabase
        .from("pengajuan_detail")
        .insert(detailRows);

      if (detailError) throw detailError;

      router.push(`/protected/pengajuan/${id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat memperbarui pengajuan.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading pengajuan...</div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/protected/pengajuan/${id}`}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Edit Pengajuan</CardTitle>
          <CardDescription>Perbarui data pengajuan dana kegiatan.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="proyek_id">Proyek</Label>
                <select
                  id="proyek_id"
                  value={proyekId}
                  onChange={(e) => setProyekId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  {proyekList.map((p) => (
                    <option key={p.id} value={p.id} className="dark:text-black">
                      {p.no_proyek} - {p.nama_proyek}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dari">Dari (Pemohon)</Label>
                <Input
                  id="dari"
                  value={dari}
                  onChange={(e) => setDari(capitalizeWords(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="bulan">Bulan Pelaksanaan</Label>
                <select
                  id="bulan"
                  value={bulan}
                  onChange={(e) => setBulan(parseInt(e.target.value))}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  {BULAN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="dark:text-black">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sumber_dana">Sumber Dana</Label>
                <select
                  id="sumber_dana"
                  value={sumberDana}
                  onChange={(e) => setSumberDana(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  {paguSources.map((src) => (
                    <option key={src.id} value={src.sumber_dana} className="dark:text-black">
                      {formatSumberDana(src.sumber_dana)} - Pagu: {formatRupiah(src.nominal)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nama_kegiatan">Nama Kegiatan</Label>
              <Input
                id="nama_kegiatan"
                value={namaKegiatan}
                onChange={(e) => setNamaKegiatan(capitalizeWords(e.target.value))}
                required
              />
            </div>

            {/* Tempat Pelaksanaan Checkboxes */}
            <div className="space-y-2">
              <Label>Tempat Pelaksanaan</Label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 rounded-lg border p-4">
                {TEMPAT_OPTIONS.map((opt) => (
                  <div key={opt.value} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`tempat_${opt.value}`}
                      checked={tempatPelaksanaan.includes(opt.value)}
                      onChange={() => toggleTempat(opt.value)}
                      className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                    />
                    <label htmlFor={`tempat_${opt.value}`} className="text-sm font-medium">
                      {opt.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Details Section */}
            <div className="space-y-4 rounded-lg border p-4 bg-muted/20">
              <div className="flex items-center justify-between border-b pb-2">
                <Label className="text-base font-semibold">Rincian Anggaran</Label>
                <Button type="button" size="sm" variant="outline" onClick={addDetailRow}>
                  <Plus className="mr-1 h-4 w-4" />
                  Tambah Rincian
                </Button>
              </div>

              {details.map((row, index) => (
                <div key={index} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-[2] space-y-1.5">
                    <Label htmlFor={`uraian_${index}`} className="text-xs">
                      Uraian Kegiatan
                    </Label>
                    <Input
                      id={`uraian_${index}`}
                      value={row.uraian_kegiatan}
                      onChange={(e) => updateDetailRow(index, "uraian_kegiatan", e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex-[1.5] space-y-1.5">
                    <Label htmlFor={`jumlah_${index}`} className="text-xs">
                      Jumlah Diminta (IDR)
                    </Label>
                    <Input
                      id={`jumlah_${index}`}
                      type="text"
                      placeholder="150.000"
                      value={row.jumlah_diminta}
                      onChange={(e) => updateDetailRow(index, "jumlah_diminta", e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex-[2] space-y-1.5">
                    <Label htmlFor={`ket_${index}`} className="text-xs">
                      Keterangan
                    </Label>
                    <Input
                      id={`ket_${index}`}
                      value={row.keterangan}
                      onChange={(e) => updateDetailRow(index, "keterangan", e.target.value)}
                    />
                  </div>

                  {details.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:bg-red-100 hover:text-red-900 mb-0.5"
                      onClick={() => removeDetailRow(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="sumber_input">Sumber Input</Label>
                <select
                  id="sumber_input"
                  value={sumberInput}
                  onChange={(e) => setSumberInput(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  <option value="sistem" className="dark:text-black">
                    Sistem
                  </option>
                  <option value="historis" className="dark:text-black">
                    Historis
                  </option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  <option value="draft" className="dark:text-black">
                    Draft
                  </option>
                  <option value="diajukan" className="dark:text-black">
                    Diajukan (Siap Approval)
                  </option>
                </select>
              </div>
            </div>

            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" asChild disabled={isSaving}>
                <Link href={`/protected/pengajuan/${id}`}>Batal</Link>
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Perbarui Pengajuan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
