"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { ArrowLeft, Edit, FileText, CheckCircle, AlertTriangle } from "lucide-react";
import { Profile } from "@/lib/types";
import { PrintButton } from "@/components/print-button";

interface DetailProps {
  params: Promise<{
    id: string;
  }>;
}

export default function LaporanDetailPage({ params }: DetailProps) {
  const { id } = use(params);
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [laporan, setLaporan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Status review state
  const [actionStatus, setActionStatus] = useState("");
  const [catatanRevisi, setCatatanRevisi] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        if (prof) setProfile(prof as Profile);
      }

      const { data: lap, error: fetchErr } = await supabase
        .from("laporan_penggunaan")
        .select(`
          *,
          pengajuan (
            id,
            nama_kegiatan,
            total_dana_diajukan,
            jumlah_cair,
            status,
            proyek (
              id,
              no_proyek,
              nama_proyek
            )
          ),
          dibuat_oleh:profiles!laporan_penggunaan_dibuat_oleh_id_fkey(name),
          details:laporan_detail(*)
        `)
        .eq("id", id)
        .maybeSingle();

      if (fetchErr) {
        setError(fetchErr.message);
      } else if (!lap) {
        setError("Laporan tidak ditemukan.");
      } else {
        setLaporan(lap);
        setActionStatus(lap.status);
        setCatatanRevisi(lap.catatan_revisi || "");
      }
      setIsLoading(false);
    }
    loadData();
  }, [id]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    setError(null);

    const supabase = createClient();

    try {
      const { error: updateErr } = await supabase
        .from("laporan_penggunaan")
        .update({
          status: actionStatus,
          catatan_revisi: actionStatus === "perlu_revisi" ? catatanRevisi : null,
        })
        .eq("id", id);

      if (updateErr) throw updateErr;

      // If Laporan status becomes diterima (approved/accepted), update the associated pengajuan to selesai
      if (actionStatus === "diterima" && laporan.pengajuan) {
        await supabase
          .from("pengajuan")
          .update({ status: "selesai" })
          .eq("id", laporan.pengajuan.id);
      }

      router.refresh();
      window.location.reload();
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui status laporan.");
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading detail laporan...</div>;
  }

  if (error || !laporan) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <p className="text-red-500 font-semibold">{error}</p>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/protected/laporan-penggunaan">Kembali</Link>
        </Button>
      </div>
    );
  }

  const isKetua = profile?.role === "ketua_urtg";
  const isBendaharaOrAdmin =
    profile?.role === "bendahara_urtg" || profile?.role === "admin_urtg";

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Navigation */}
      <div className="flex items-center justify-between no-print">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/laporan-penggunaan">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali
          </Link>
        </Button>

        <div className="flex gap-2">
          <PrintButton label="Cetak PDF" />
          {laporan.status === "draft" && isBendaharaOrAdmin && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/protected/laporan-penggunaan/${id}/edit`}>
                <Edit className="mr-1.5 h-4 w-4" />
                Edit Laporan
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Main Info */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="text-xs uppercase bg-muted border px-2 py-0.5 rounded font-mono font-bold">
            Realisasi Kegiatan
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
              laporan.status === "diterima" || laporan.status === "disetujui"
                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                : laporan.status === "draft"
                ? "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                : laporan.status === "diajukan"
                ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
            }`}
          >
            {laporan.status?.replace("_", " ")}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Laporan: {laporan.pengajuan?.nama_kegiatan}
        </h1>
        <p className="text-sm text-muted-foreground">
          Proyek:{" "}
          <Link
            href={`/protected/proyek/${laporan.pengajuan?.proyek?.id}`}
            className="font-mono text-xs font-bold text-primary hover:underline"
          >
            {laporan.pengajuan?.proyek?.no_proyek} - {laporan.pengajuan?.proyek?.nama_proyek}
          </Link>
        </p>
      </div>

      {/* Detail Metadata & Financials */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm font-semibold">Metadata Laporan</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tanggal Laporan:</span>
              <span className="font-semibold">{laporan.tgl_laporan}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Pelapor:</span>
              <span className="font-semibold">{laporan.dibuat_oleh?.name || "Sistem"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Terkait Pengajuan:</span>
              <Link
                href={`/protected/pengajuan/${laporan.pengajuan?.id}`}
                className="font-semibold text-primary hover:underline flex items-center gap-1 text-xs"
              >
                Lihat Pengajuan
                <FileText className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-sm font-semibold">Keuangan Laporan Realisasi</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dana Awal Cair:</span>
              <span className="font-semibold">{formatRupiah(laporan.pengajuan?.jumlah_cair)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Realisasi:</span>
              <span className="font-bold text-base">{formatRupiah(laporan.total_realisasi)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Sisa Uang (Klop):</span>
              <span
                className={`font-bold text-base ${
                  laporan.sisa_dana >= 0
                    ? "text-green-600 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {formatRupiah(laporan.sisa_dana)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revision Notice */}
      {laporan.status === "perlu_revisi" && laporan.catatan_revisi && (
        <Card className="shadow-sm border-amber-300 bg-amber-500/5">
          <CardHeader className="flex flex-row items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />
            <div>
              <CardTitle className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                Catatan Revisi dari Ketua / Admin
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">{laporan.catatan_revisi}</p>
            </div>
          </CardHeader>
        </Card>
      )}

      {/* Realisasi Details Table */}
      <Card className="shadow-sm">
        <CardHeader className="px-6 py-4 border-b">
          <CardTitle className="text-base font-semibold">Rincian Realisasi Penggunaan</CardTitle>
          <CardDescription>
            Uraian lengkap pengeluaran dan nota riil di lapangan.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Uraian Realisasi</th>
                <th className="px-6 py-3 text-right">Jumlah Uang</th>
                <th className="px-6 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {laporan.details && laporan.details.length > 0 ? (
                laporan.details.map((d: any) => (
                  <tr key={d.id}>
                    <td className="px-6 py-4 font-medium">{d.uraian_realisasi}</td>
                    <td className="px-6 py-4 text-right font-semibold">{formatRupiah(d.jumlah)}</td>
                    <td className="px-6 py-4 text-muted-foreground text-xs">{d.keterangan || "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">
                    Tidak ada rincian realisasi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Review Actions for Ketua & Admin */}
      {(isKetua || profile?.role === "admin_urtg") && laporan.status !== "diterima" && (
        <Card className="shadow-sm border-primary/30 bg-primary/5 no-print">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Tinjauan Pertanggungjawaban (Review)</CardTitle>
            <CardDescription>
              Ketua URTG atau Admin berwenang menerima laporan pertanggungjawaban atau meminta revisi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateStatus} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 items-end">
                <div className="space-y-2">
                  <Label htmlFor="review_status">Status Laporan</Label>
                  <select
                    id="review_status"
                    value={actionStatus}
                    onChange={(e) => setActionStatus(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                    required
                  >
                    <option value="draft" className="dark:text-black">Draft / Pending</option>
                    <option value="diterima" className="dark:text-black">Terima Laporan (Klop)</option>
                    <option value="perlu_revisi" className="dark:text-black">Perlu Revisi (Koreksi)</option>
                  </select>
                </div>

                {actionStatus === "perlu_revisi" && (
                  <div className="space-y-2 flex-1">
                    <Label htmlFor="catatan_revisi">Masukkan Catatan Revisi</Label>
                    <Input
                      id="catatan_revisi"
                      placeholder="Uraian nominal semen tidak sesuai dengan kuitansi..."
                      value={catatanRevisi}
                      onChange={(e) => setCatatanRevisi(e.target.value)}
                      required
                    />
                  </div>
                )}
              </div>

              {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

              <div className="flex justify-end">
                <Button type="submit" disabled={isUpdating}>
                  {isUpdating ? "Memproses..." : "Simpan Tinjauan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
