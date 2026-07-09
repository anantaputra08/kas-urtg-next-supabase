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
import { formatRupiah } from "@/lib/utils";

interface EditProps {
  params: Promise<{
    id: string;
  }>;
}

export default function EditLaporanPage({ params }: EditProps) {
  const { id } = use(params);
  const router = useRouter();

  const [laporan, setLaporan] = useState<any>(null);
  const [tglLaporan, setTglLaporan] = useState("");
  const [status, setStatus] = useState("draft");
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [details, setDetails] = useState<Array<{ id?: number; uraian_realisasi: string; jumlah: string; keterangan: string }>>([]);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      const { data: lap, error: fetchErr } = await supabase
        .from("laporan_penggunaan")
        .select(`
          *,
          pengajuan (
            total_dana_diajukan,
            jumlah_cair,
            nama_kegiatan
          ),
          details:laporan_detail(*)
        `)
        .eq("id", id)
        .maybeSingle();

      if (fetchErr || !lap) {
        setError("Laporan tidak ditemukan.");
        setIsLoading(false);
        return;
      }

      setLaporan(lap);
      setTglLaporan(lap.tgl_laporan);
      setStatus(lap.status);
      setCatatanRevisi(lap.catatan_revisi || "");

      if (lap.details && lap.details.length > 0) {
        setDetails(
          lap.details.map((d: any) => ({
            id: d.id,
            uraian_realisasi: d.uraian_realisasi,
            jumlah: d.jumlah.toString(),
            keterangan: d.keterangan || "",
          }))
        );
      } else {
        setDetails([{ uraian_realisasi: "", jumlah: "", keterangan: "" }]);
      }

      setIsLoading(false);
    }

    loadData();
  }, [id]);

  const addDetailRow = () => {
    setDetails([...details, { uraian_realisasi: "", jumlah: "", keterangan: "" }]);
  };

  const removeDetailRow = (index: number) => {
    const updated = [...details];
    updated.splice(index, 1);
    setDetails(updated);
  };

  const updateDetailRow = (
    index: number,
    key: "uraian_realisasi" | "jumlah" | "keterangan",
    value: string
  ) => {
    const updated = [...details];
    updated[index][key] = value;
    setDetails(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    const supabase = createClient();

    try {
      const totalRealisasi = details.reduce((acc, d) => acc + (parseFloat(d.jumlah) || 0), 0);
      const diajukan = laporan.pengajuan ? Number(laporan.pengajuan.total_dana_diajukan) : 0;
      const sisaDana = diajukan - totalRealisasi;

      // 1. Update Laporan
      const { error: updateErr } = await supabase
        .from("laporan_penggunaan")
        .update({
          tgl_laporan: tglLaporan,
          total_realisasi: totalRealisasi,
          sisa_dana: sisaDana,
          status,
          catatan_revisi: status === "perlu_revisi" ? catatanRevisi : null,
        })
        .eq("id", id);

      if (updateErr) throw updateErr;

      // 2. Delete existing details
      const { error: deleteErr } = await supabase
        .from("laporan_detail")
        .delete()
        .eq("laporan_id", id);

      if (deleteErr) throw deleteErr;

      // 3. Insert updated details
      const detailRows = details.map((d, idx) => ({
        laporan_id: parseInt(id),
        uraian_realisasi: d.uraian_realisasi,
        jumlah: parseFloat(d.jumlah) || 0,
        keterangan: d.keterangan || null,
        urutan: idx + 1,
      }));

      const { error: detailError } = await supabase
        .from("laporan_detail")
        .insert(detailRows);

      if (detailError) throw detailError;

      // 4. If status is diterima (accepted), update the associated pengajuan to selesai
      if (status === "diterima") {
        await supabase
          .from("pengajuan")
          .update({ status: "selesai" })
          .eq("id", laporan.pengajuan_id);
      }

      router.push(`/protected/laporan-penggunaan/${id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat memperbarui laporan.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading data laporan...</div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/protected/laporan-penggunaan/${id}`}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Edit Laporan Penggunaan</CardTitle>
          <CardDescription>
            Perbarui data pertanggungjawaban realisasi kegiatan untuk:{" "}
            <span className="font-semibold text-primary">{laporan.pengajuan?.nama_kegiatan}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Kegiatan Terkait</Label>
                <div className="h-9 flex items-center px-3 border roundedbg-muted/50 text-sm">
                  {laporan.pengajuan?.nama_kegiatan}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="tgl_laporan">Tanggal Laporan</Label>
                <Input
                  id="tgl_laporan"
                  type="date"
                  value={tglLaporan}
                  onChange={(e) => setTglLaporan(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Selected Pengajuan summary */}
            <div className="rounded-lg border p-4 bg-muted/30 text-sm space-y-2">
              <div className="font-semibold text-primary">Detail Keuangan Pengajuan:</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Dana Diajukan: </span>
                  <span className="font-bold">{formatRupiah(laporan.pengajuan?.total_dana_diajukan)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Jumlah Pencairan: </span>
                  <span className="font-bold text-green-600 dark:text-green-400">
                    {formatRupiah(laporan.pengajuan?.jumlah_cair)}
                  </span>
                </div>
              </div>
            </div>

            {/* Details Section */}
            <div className="space-y-4 rounded-lg border p-4 bg-muted/20">
              <div className="flex items-center justify-between border-b pb-2">
                <Label className="text-base font-semibold">Rincian Realisasi Penggunaan</Label>
                <Button type="button" size="sm" variant="outline" onClick={addDetailRow}>
                  <Plus className="mr-1 h-4 w-4" />
                  Tambah Rincian
                </Button>
              </div>

              {details.map((row, index) => (
                <div key={index} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-[2] space-y-1.5">
                    <Label htmlFor={`uraian_${index}`} className="text-xs">
                      Uraian Realisasi
                    </Label>
                    <Input
                      id={`uraian_${index}`}
                      value={row.uraian_realisasi}
                      onChange={(e) => updateDetailRow(index, "uraian_realisasi", e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex-[1.5] space-y-1.5">
                    <Label htmlFor={`jumlah_${index}`} className="text-xs">
                      Jumlah (IDR)
                    </Label>
                    <Input
                      id={`jumlah_${index}`}
                      type="number"
                      value={row.jumlah}
                      onChange={(e) => updateDetailRow(index, "jumlah", e.target.value)}
                      min="1"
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

            <div className="space-y-2">
              <Label htmlFor="status">Status Laporan</Label>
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
                <option value="diterima" className="dark:text-black">
                  Diterima (Selesai/Realisasi Klop)
                </option>
                <option value="perlu_revisi" className="dark:text-black">
                  Perlu Revisi
                </option>
              </select>
            </div>

            {status === "perlu_revisi" && (
              <div className="space-y-2">
                <Label htmlFor="catatan_revisi">Catatan Revisi</Label>
                <textarea
                  id="catatan_revisi"
                  value={catatanRevisi}
                  onChange={(e) => setCatatanRevisi(e.target.value)}
                  placeholder="Rincian bagian yang harus direvisi..."
                  className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm"
                />
              </div>
            )}

            {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" asChild disabled={isSaving}>
                <Link href={`/protected/laporan-penggunaan/${id}`}>Batal</Link>
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Menyimpan..." : "Perbarui Laporan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
