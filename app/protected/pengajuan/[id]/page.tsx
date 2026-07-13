"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { ArrowLeft, Edit, FileText, CheckCircle, Check, Coins } from "lucide-react";
import { Profile, Pengajuan } from "@/lib/types";
import { PrintButton } from "@/components/print-button";

const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
  };
  return mapping[key] || key;
};

const formatIndonesianDate = (dateStr: string) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

interface DetailProps {
  params: Promise<{
    id: string;
  }>;
}

export default function PengajuanDetailPage({ params }: DetailProps) {
  const { id } = use(params);
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pengajuan, setPengajuan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Status update form states
  const [actionStatus, setActionStatus] = useState("");
  const [tglCair, setTglCair] = useState("");
  const [jumlahCair, setJumlahCair] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      let userRole: any = null;
      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        const { data: uRole } = await supabase
          .from("user_roles")
          .select(`
            roles (
              name
            )
          `)
          .eq("user_id", user.id)
          .maybeSingle();

        const roleName = (uRole as any)?.roles?.name || null;

        if (prof) {
          const fullProfile = {
            ...prof,
            role: roleName,
          } as Profile;
          setProfile(fullProfile);
          userRole = roleName;
        }
      }

      const { data: peng, error: fetchErr } = await supabase
        .from("pengajuan")
        .select(`
          *,
          proyek (
            id,
            no_proyek,
            nama_proyek,
            uang_sdh_diminta_sblm_sistem
          ),
          dibuat_oleh:profiles!pengajuan_dibuat_oleh_id_fkey(name),
          disetujui_ketua:profiles!pengajuan_disetujui_ketua_id_fkey(name),
          details:pengajuan_detail(*),
          laporan:laporan_penggunaan(id, status)
        `)
        .eq("id", id)
        .maybeSingle();

      if (fetchErr) {
        setError(fetchErr.message);
      } else if (!peng) {
        setError("Pengajuan tidak ditemukan.");
      } else {
        // Fetch pagu nominal
        const { data: paguData } = await supabase
          .from("proyek_pagu_sumber_dana")
          .select("nominal")
          .eq("proyek_id", peng.proyek_id)
          .eq("sumber_dana", peng.sumber_dana)
          .maybeSingle();

        peng.pagu_anggaran = paguData?.nominal || 0;

        setPengajuan(peng);
        
        // Dynamically set document title for printing filename
        document.title = `Nota Pengajuan - ${peng.proyek?.no_proyek} - ${peng.periode}`;

        if (peng.status === "disetujui_ketua" && userRole === "bendahara_urtg") {
          setActionStatus("dicairkan");
        } else {
          setActionStatus(peng.status);
        }
        setTglCair(peng.tgl_cair || new Date().toISOString().substring(0, 10));
        setJumlahCair(peng.jumlah_cair?.toString() || peng.total_dana_diajukan?.toString());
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
      const updateData: Record<string, any> = {
        status: actionStatus,
      };

      if (actionStatus === "disetujui_ketua") {
        updateData.disetujui_ketua_id = profile?.id;
        updateData.tgl_diajukan = new Date().toISOString().substring(0, 10);
      }

      if (actionStatus === "dicairkan" || actionStatus === "cair") {
        updateData.tgl_cair = tglCair;
        updateData.jumlah_cair = parseFloat(jumlahCair) || 0;
      }

      // Update Pengajuan status
      const { error: updateErr } = await supabase
        .from("pengajuan")
        .update(updateData)
        .eq("id", id);

      if (updateErr) throw updateErr;

      // Auto-generate Laporan Penggunaan draft if status becomes disetujui_ketua
      if (actionStatus === "disetujui_ketua") {
        // Check if report draft already exists
        const { data: existingReport } = await supabase
          .from("laporan_penggunaan")
          .select("id")
          .eq("pengajuan_id", id)
          .maybeSingle();

        if (!existingReport) {
          // Default tanggal laporan is end of this month
          const date = new Date(pengajuan.waktu_kegiatan_mulai || new Date());
          const endOfMonthDate = new Date(date.getFullYear(), date.getMonth() + 1, 0);
          const tglLaporan = endOfMonthDate.toISOString().substring(0, 10);

          const { data: laporanDraft, error: rError } = await supabase
            .from("laporan_penggunaan")
            .insert({
              pengajuan_id: parseInt(id),
              dibuat_oleh_id: profile?.id,
              tgl_laporan: tglLaporan,
              status: "draft",
              total_realisasi: 0,
              sisa_dana: pengajuan.total_dana_diajukan,
            })
            .select()
            .single();

          if (rError) throw rError;

          // Add details
          const detailRows = pengajuan.details.map((d: any) => ({
            laporan_id: laporanDraft.id,
            uraian_realisasi: d.uraian_kegiatan,
            jumlah: d.jumlah_diminta,
            keterangan: d.keterangan,
            urutan: d.urutan,
          }));

          const { error: detailsErr } = await supabase
            .from("laporan_detail")
            .insert(detailRows);

          if (detailsErr) throw detailsErr;
        }
      }

      // Reload
      router.refresh();
      window.location.reload();
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui status pengajuan.");
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <div className="text-sm text-muted-foreground p-6">Loading detail pengajuan...</div>;
  }

  if (error || !pengajuan) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <p className="text-red-500 font-semibold">{error}</p>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/protected/pengajuan">Kembali</Link>
        </Button>
      </div>
    );
  }

  const isKetua = profile?.role === "ketua_urtg";
  const isBendaharaOrAdmin =
    profile?.role === "bendahara_urtg" || profile?.role === "admin_urtg";

  return (
    <>
      <div className="flex flex-col gap-6 max-w-4xl no-print">
        {/* Navigation */}
        <div className="flex items-center justify-between no-print">
          <Button asChild variant="ghost" size="sm">
            <Link href="/protected/pengajuan">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Kembali
            </Link>
          </Button>

          <div className="flex gap-2">
            <PrintButton label="Cetak PDF" />
            {pengajuan.status === "draft" && isBendaharaOrAdmin && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/protected/pengajuan/${id}/edit`}>
                  <Edit className="mr-1.5 h-4 w-4" />
                  Edit Pengajuan
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Main Info */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase bg-muted border px-2 py-0.5 rounded font-mono font-bold">
              {pengajuan.periode}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                pengajuan.status === "cair" || pengajuan.status === "dicairkan" || pengajuan.status === "selesai"
                  ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                  : pengajuan.status === "draft"
                  ? "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                  : pengajuan.status === "diajukan"
                  ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                  : pengajuan.status === "disetujui" || pengajuan.status === "disetujui_ketua"
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                  : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
              }`}
            >
              {pengajuan.status?.replace("_", " ")}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{pengajuan.nama_kegiatan}</h1>
          <p className="text-sm text-muted-foreground">
            Proyek:{" "}
            <Link
              href={`/protected/proyek/${pengajuan.proyek?.id}`}
              className="font-mono text-xs font-bold text-primary hover:underline"
            >
              {pengajuan.proyek?.no_proyek} - {pengajuan.proyek?.nama_proyek}
            </Link>
          </p>
        </div>

        {/* Detail Information Card */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold">Metadata Pengajuan</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pemohon / Dari:</span>
                <span className="font-semibold">{pengajuan.dari}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dibuat Oleh:</span>
                <span className="font-semibold">{pengajuan.dibuat_oleh?.name || "Sistem"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Waktu Kegiatan:</span>
                <span className="font-semibold">
                  {pengajuan.waktu_kegiatan_mulai} s.d. {pengajuan.waktu_kegiatan_selesai}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tempat Pelaksanaan:</span>
                <span className="font-semibold">{pengajuan.tempat_pelaksanaan}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold">Keuangan & Dana</CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sumber Dana Pagu:</span>
                <span className="font-semibold">{formatSumberDana(pengajuan.sumber_dana)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dana Diajukan:</span>
                <span className="font-bold text-base">{formatRupiah(pengajuan.total_dana_diajukan)}</span>
              </div>
              {pengajuan.status === "disetujui_ketua" && (
                <div className="flex justify-between text-xs text-muted-foreground italic">
                  <span>Disetujui Ketua:</span>
                  <span>{pengajuan.disetujui_ketua?.name || "-"}</span>
                </div>
              )}
              {(pengajuan.status === "dicairkan" || pengajuan.status === "cair" || pengajuan.status === "selesai") && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tanggal Cair:</span>
                    <span className="font-semibold">{pengajuan.tgl_cair}</span>
                  </div>
                  <div className="flex justify-between text-green-600 dark:text-green-400">
                    <span className="font-semibold">Jumlah Dicairkan:</span>
                    <span className="font-bold text-base">{formatRupiah(pengajuan.jumlah_cair)}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Rincian Anggaran Details Table */}
        <Card className="shadow-sm">
          <CardHeader className="px-6 py-4 border-b">
            <CardTitle className="text-base font-semibold">Rincian Anggaran</CardTitle>
            <CardDescription>Uraian lengkap pengeluaran kegiatan yang diajukan.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Uraian Kegiatan</th>
                  <th className="px-6 py-3 text-right">Jumlah Diminta</th>
                  <th className="px-6 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pengajuan.details && pengajuan.details.length > 0 ? (
                  pengajuan.details.map((d: any) => (
                    <tr key={d.id}>
                      <td className="px-6 py-4 font-medium">{d.uraian_kegiatan}</td>
                      <td className="px-6 py-4 text-right font-semibold">{formatRupiah(d.jumlah_diminta)}</td>
                      <td className="px-6 py-4 text-muted-foreground text-xs">{d.keterangan || "-"}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">
                      Tidak ada rincian anggaran.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Approval / Action Section */}
        {((isKetua && pengajuan.status === "diajukan") ||
          (isBendaharaOrAdmin &&
            (pengajuan.status === "draft" || pengajuan.status === "disetujui_ketua"))) && (
          <Card className="shadow-sm border-primary/30 bg-primary/5 no-print">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Tindakan Persetujuan & Pencairan</CardTitle>
              <CardDescription>Perbarui status pengajuan ini untuk langkah alur kerja berikutnya.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdateStatus} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 items-end">
                  <div className="space-y-2">
                    <Label htmlFor="action_status">Pilih Status Baru</Label>
                    {profile?.role === "bendahara_urtg" && pengajuan.status === "disetujui_ketua" ? (
                      <div className="flex h-9 w-full items-center rounded-md border border-input bg-muted px-3 py-1 text-sm shadow-sm font-semibold">
                        Cairkan Uang
                      </div>
                    ) : (
                      <select
                        id="action_status"
                        value={actionStatus}
                        onChange={(e) => setActionStatus(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
                        required
                      >
                        {pengajuan.status === "draft" && (
                          <>
                            <option value="draft" className="dark:text-black">Draft</option>
                            <option value="diajukan" className="dark:text-black">Ajukan ke Ketua</option>
                          </>
                        )}
                        {isKetua && pengajuan.status === "diajukan" && (
                          <>
                            <option value="diajukan" className="dark:text-black">Menunggu Ketua</option>
                            <option value="disetujui_ketua" className="dark:text-black">Setujui & Buat Draft Laporan</option>
                            <option value="ditolak" className="dark:text-black">Tolak Pengajuan</option>
                          </>
                        )}
                        {isBendaharaOrAdmin && pengajuan.status === "disetujui_ketua" && (
                          <>
                            <option value="disetujui_ketua" className="dark:text-black">Disetujui Ketua</option>
                            <option value="dicairkan" className="dark:text-black">Cairkan Uang</option>
                          </>
                        )}
                      </select>
                    )}
                  </div>

                  {/* Additional inputs for dicairkan */}
                  {(actionStatus === "dicairkan" || actionStatus === "cair") && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="tgl_cair">Tanggal Cair</Label>
                        <Input
                          id="tgl_cair"
                          type="date"
                          value={tglCair}
                          onChange={(e) => setTglCair(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="jumlah_cair">Jumlah Pencairan (IDR)</Label>
                        <Input
                          id="jumlah_cair"
                          type="number"
                          value={jumlahCair}
                          onChange={(e) => setJumlahCair(e.target.value)}
                          required
                        />
                      </div>
                    </>
                  )}
                </div>

                {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

                <div className="flex justify-end">
                  <Button type="submit" disabled={isUpdating}>
                    {isUpdating ? "Memproses..." : "Perbarui Status"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Link to Laporan Penggunaan if exists, else show Create button if approved/cair */}
        {pengajuan.laporan ? (
          <Card className="shadow-sm border-green-200 bg-green-500/5 no-print">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-green-700 dark:text-green-300">
                  <FileText className="h-4 w-4" />
                  Laporan Penggunaan Tersedia
                </CardTitle>
                <CardDescription>
                  Halaman pelaporan realisasi dana untuk kegiatan ini sudah dibuat.
                </CardDescription>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href={`/protected/laporan-penggunaan/${pengajuan.laporan.id}`}>
                  Lihat Laporan
                </Link>
              </Button>
            </CardHeader>
          </Card>
        ) : (
          ["disetujui_ketua", "dicairkan", "cair", "selesai"].includes(pengajuan.status) && (
            <Card className="shadow-sm border-blue-200 bg-blue-500/5 no-print">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
                    <FileText className="h-4 w-4" />
                    Laporan Penggunaan Belum Dibuat
                  </CardTitle>
                  <CardDescription>
                    Realisasi dana untuk kegiatan ini belum dilaporkan.
                  </CardDescription>
                </div>
                {isBendaharaOrAdmin && (
                  <Button asChild size="sm" variant="default">
                    <Link href={`/protected/laporan-penggunaan/create?pengajuan_id=${pengajuan.id}`}>
                      Buat Laporan
                    </Link>
                  </Button>
                )}
              </CardHeader>
            </Card>
          )
        )}
      </div>

      {/* Print-only layout replicating the Laravel URTG PDF */}
      <div className="print-only hidden print:block">
        <style dangerouslySetInnerHTML={{ __html: `
          @page {
              size: A4 portrait;
              margin: 0;
          }
          @media print {
              header, nav, aside, footer, [role="navigation"], [data-sidebar="sidebar"], .no-print {
                  display: none !important;
              }
              body {
                  background-color: #fff !important;
                  color: #000 !important;
                  margin: 0 !important;
                  padding: 0 !important;
              }
          }
          .print-container {
              color: #000;
              font-family: "Times New Roman", Times, serif;
              font-size: 18px;
              line-height: 1.22;
              padding: 58px 36px 42px 36px !important;
              box-sizing: border-box !important;
          }
          .print-title {
              font-size: 20px;
              margin: 0 0 36px;
              text-align: center;
              text-transform: uppercase;
              font-weight: bold;
          }
          .print-meta {
              border-collapse: collapse;
              margin-bottom: 30px;
              width: 100%;
          }
          .print-meta, .print-meta tr, .print-meta td {
              border: none !important;
              background: transparent !important;
              background-color: transparent !important;
              box-shadow: none !important;
              padding: 2px 0 !important;
              vertical-align: top;
          }
          .print-meta .print-label {
              white-space: nowrap;
              width: 170px;
          }
          .print-meta .print-colon {
              text-align: center;
              width: 18px;
          }
          .print-table {
              border-collapse: collapse;
              table-layout: fixed;
              width: 100%;
          }
          .print-table th,
          .print-table td {
              border: 0.8px solid #000 !important;
              padding: 6px 10px;
              vertical-align: top;
          }
          .print-table th {
              font-size: 16px;
              font-weight: bold;
              line-height: 1.12;
              text-align: center;
              vertical-align: middle;
          }
          .print-table .print-money {
              text-align: right;
              white-space: nowrap;
          }
          .print-table .print-center {
              text-align: center;
          }
          .print-table .print-total-label,
          .print-table .print-total-value {
              font-weight: bold;
          }
          .print-activity-lines {
              margin: 0;
              padding-left: 0;
          }
          .print-activity-lines div {
              margin-bottom: 7px;
              padding-left: 20px;
              text-indent: -14px;
          }
          .print-signatures {
              margin: 90px auto 0;
              text-align: center;
              width: 100%;
          }
          .print-signatures, .print-signatures tr, .print-signatures td {
              border: none !important;
              background: transparent !important;
              background-color: transparent !important;
              box-shadow: none !important;
              vertical-align: top;
          }
          .print-signatures td {
              width: 50%;
          }
          .print-signatures .print-left {
              padding-left: 56px;
              padding-right: 54px;
          }
          .print-signatures .print-right {
              padding-left: 54px;
              padding-right: 56px;
          }
          .print-signatures .print-name {
              padding-top: 86px;
              font-weight: bold;
              text-decoration: underline;
          }
        ` }} />

        <div className="print-container">
          <h1 className="print-title">Nota Pengajuan Anggaran PKT GKJW {pengajuan.periode?.split(" ").pop()}</h1>

          <table className="print-meta">
            <tbody>
              <tr><td className="print-label">Dari</td><td className="print-colon">:</td><td>{pengajuan.dari}</td></tr>
              <tr><td className="print-label">Nomor Proyek</td><td className="print-colon">:</td><td>{pengajuan.proyek?.no_proyek}</td></tr>
              <tr><td className="print-label">Nama Proyek</td><td className="print-colon">:</td><td>{pengajuan.proyek?.nama_proyek}</td></tr>
              <tr><td className="print-label">Bentuk Kegiatan</td><td className="print-colon">:</td><td>{pengajuan.nama_kegiatan}</td></tr>
              <tr><td className="print-label">Waktu Pelaksanaan</td><td className="print-colon">:</td><td>{pengajuan.periode}</td></tr>
              <tr><td className="print-label">Tempat Pelaksanaan</td><td className="print-colon">:</td><td>{pengajuan.tempat_pelaksanaan || '-'}</td></tr>
              <tr><td className="print-label">Sumber Dana</td><td className="print-colon">:</td><td>{formatSumberDana(pengajuan.sumber_dana).toUpperCase()}</td></tr>
              <tr><td className="print-label">Pagu Anggaran</td><td className="print-colon">:</td><td>{formatRupiah(pengajuan.pagu_anggaran)}</td></tr>
            </tbody>
          </table>

          <table className="print-table">
            <thead>
              <tr>
                <th style={{ width: '20%' }}>Jumlah yang sudah<br/>dimintakan</th>
                <th style={{ width: '20%' }}>Jumlah yang<br/>dimintakan</th>
                <th style={{ width: '40%' }}>Uraian kegiatan</th>
                <th style={{ width: '20%' }}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="print-money">{formatRupiah(pengajuan.uang_sdh_diminta)}</td>
                <td className="print-money">{formatRupiah(pengajuan.total_dana_diajukan)}</td>
                <td>
                  <div className="print-activity-lines">
                    {pengajuan.details && pengajuan.details.length > 0 ? (
                      pengajuan.details.map((detail: any, idx: number) => (
                        <div key={idx}>- {detail.uraian_kegiatan}</div>
                      ))
                    ) : (
                      <div>-</div>
                    )}
                  </div>
                </td>
                <td>
                  {pengajuan.details && pengajuan.details.map((detail: any, idx: number) => (
                    detail.keterangan ? <div key={idx}>{detail.keterangan}</div> : null
                  ))}
                </td>
              </tr>
              <tr>
                <td className="print-center print-total-label">Jumlah</td>
                <td className="print-money print-total-value">{formatRupiah(pengajuan.total_dana_diajukan)}</td>
                <td></td>
                <td></td>
              </tr>
            </tbody>
          </table>

          <table className="print-signatures">
            <tbody>
              <tr>
                <td className="print-left">
                  <div>Mengetahui,</div>
                  <div>Koordinator Penata Layanan</div>
                  <div className="print-name">Pribadi Utomo</div>
                </td>
                <td className="print-right">
                  <div>Blitar, {formatIndonesianDate(pengajuan.tgl_diajukan || pengajuan.created_at)}</div>
                  <div>Ketua URTG</div>
                  <div className="print-name">Puji Tawan Widodo</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
