"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/utils";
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

function CreateLaporanPenggunaanForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryPengajuanId = searchParams.get("pengajuan_id");

  const [pengajuanList, setPengajuanList] = useState<any[]>([]);
  const [pengajuanId, setPengajuanId] = useState<string>("");
  const [selectedPengajuan, setSelectedPengajuan] = useState<any>(null);

  const [tglLaporan, setTglLaporan] = useState(new Date().toISOString().substring(0, 10));
  const [status, setStatus] = useState("draft");
  const [catatanRevisi, setCatatanRevisi] = useState("");

  const [details, setDetails] = useState<Array<{ uraian_realisasi: string; jumlah: string; keterangan: string }>>([
    { uraian_realisasi: "", jumlah: "", keterangan: "" },
  ]);

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadPengajuan() {
      const supabase = createClient();
      
      // Get all reports to exclude their pengajuan
      const { data: reports } = await supabase.from("laporan_penggunaan").select("pengajuan_id");
      const reportedIds = reports ? reports.map((r) => r.pengajuan_id) : [];

      // Query pengajuan
      let query = supabase
        .from("pengajuan")
        .select(`
          *,
          proyek (
            no_proyek,
            nama_proyek
          ),
          details:pengajuan_detail(*)
        `)
        .in("status", ["disetujui_ketua", "dicairkan", "cair", "selesai"])
        .order("created_at", { ascending: false });

      if (reportedIds.length > 0) {
        query = query.not("id", "in", `(${reportedIds.join(",")})`);
      }

      const { data } = await query;

      if (data) {
        setPengajuanList(data);
        if (queryPengajuanId) {
          setPengajuanId(queryPengajuanId);
        } else if (data.length > 0) {
          setPengajuanId(data[0].id.toString());
        }
      }
    }
    loadPengajuan();
  }, [queryPengajuanId]);

  useEffect(() => {
    if (!pengajuanId) return;
    const peng = pengajuanList.find((p) => p.id.toString() === pengajuanId);
    setSelectedPengajuan(peng || null);

    if (peng) {
      // Set default report date (end of the event month)
      if (peng.waktu_kegiatan_mulai) {
        const d = new Date(peng.waktu_kegiatan_mulai);
        const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        setTglLaporan(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${lastDay}`);
      }

      // Pre-populate details from submission details
      if (peng.details && peng.details.length > 0) {
        setDetails(
          peng.details.map((d: any) => ({
            uraian_realisasi: d.uraian_kegiatan,
            jumlah: d.jumlah_diminta.toString(),
            keterangan: d.keterangan || "",
          }))
        );
      }
    }
  }, [pengajuanId, pengajuanList]);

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
    setIsLoading(true);
    setError(null);

    if (!pengajuanId) {
      setError("Pilih pengajuan terlebih dahulu.");
      setIsLoading(false);
      return;
    }

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setError("User tidak terautentikasi.");
      setIsLoading(false);
      return;
    }

    try {
      const totalRealisasi = details.reduce((acc, d) => acc + (parseFloat(d.jumlah) || 0), 0);
      const diajukan = selectedPengajuan ? Number(selectedPengajuan.total_dana_diajukan) : 0;
      const sisaDana = diajukan - totalRealisasi;

      // 1. Insert Laporan
      const { data: laporan, error: laporanError } = await supabase
        .from("laporan_penggunaan")
        .insert({
          pengajuan_id: parseInt(pengajuanId),
          dibuat_oleh_id: user.id,
          tgl_laporan: tglLaporan,
          total_realisasi: totalRealisasi,
          sisa_dana: sisaDana,
          status,
          catatan_revisi: catatanRevisi || null,
        })
        .select()
        .single();

      if (laporanError) throw laporanError;

      // 2. Insert details
      const detailRows = details.map((d, idx) => ({
        laporan_id: laporan.id,
        uraian_realisasi: d.uraian_realisasi,
        jumlah: parseFloat(d.jumlah) || 0,
        keterangan: d.keterangan || null,
        urutan: idx + 1,
      }));

      const { error: detailError } = await supabase
        .from("laporan_detail")
        .insert(detailRows);

      if (detailError) throw detailError;

      // 3. If status is diterima (accepted), update the associated pengajuan to selesai
      if (status === "diterima") {
        await supabase
          .from("pengajuan")
          .update({ status: "selesai" })
          .eq("id", pengajuanId);
      }

      router.push(`/protected/laporan-penggunaan/${laporan.id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Terjadi kesalahan saat menyimpan laporan.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/laporan-penggunaan">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Buat Laporan Penggunaan Dana Baru</CardTitle>
          <CardDescription>
            Tautkan laporan pertanggungjawaban ke pengajuan dana yang telah dicairkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pengajuan_id">Pilih Kegiatan Pengajuan</Label>
                <select
                  id="pengajuan_id"
                  value={pengajuanId}
                  onChange={(e) => setPengajuanId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                  required
                >
                  <option value="" disabled className="dark:text-black">
                    Pilih pengajuan...
                  </option>
                  {pengajuanList.map((p) => (
                    <option key={p.id} value={p.id} className="dark:text-black">
                      {p.nama_kegiatan} ({p.periode}) - Proyek: {p.proyek?.no_proyek}
                    </option>
                  ))}
                </select>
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
            {selectedPengajuan && (
              <div className="rounded-lg border p-4 bg-muted/30 text-sm space-y-2">
                <div className="font-semibold text-primary">Detail Kegiatan Terkait:</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Dana Diajukan: </span>
                    <span className="font-bold">{formatRupiah(selectedPengajuan.total_dana_diajukan)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Jumlah Pencairan: </span>
                    <span className="font-bold text-green-600 dark:text-green-400">
                      {formatRupiah(selectedPengajuan.jumlah_cair)}
                    </span>
                  </div>
                </div>
              </div>
            )}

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
                      placeholder="Pembelian semen 2 sak"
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
                      placeholder="130000"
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
                      placeholder="No. Nota dsb. (Opsional)"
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
              <Button type="button" variant="outline" asChild disabled={isLoading}>
                <Link href="/protected/laporan-penggunaan">Batal</Link>
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Menyimpan..." : "Simpan Laporan"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function CreateLaporanPenggunaanPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading form...</div>}>
      <CreateLaporanPenggunaanForm />
    </Suspense>
  );
}
