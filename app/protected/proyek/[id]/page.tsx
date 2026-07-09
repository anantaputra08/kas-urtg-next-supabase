import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft, Edit2, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserProfile } from "@/lib/supabase/profile";
import { notFound, redirect } from "next/navigation";

const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
  };
  return mapping[key] || key;
};

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function ProyekShowPage({ params }: PageProps) {
  const { id } = await params;
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // 1. Fetch Project
  const { data: proyek } = await supabase
    .from("proyek")
    .select(`
      *,
      anggaran_tahunan (
        id,
        tahun
      )
    `)
    .eq("id", id)
    .maybeSingle();

  if (!proyek) {
    notFound();
  }

  // 2. Fetch Pagu Sumber Dana
  const { data: paguList } = await supabase
    .from("proyek_pagu_sumber_dana")
    .select("*")
    .eq("proyek_id", proyek.id);

  const totalPagu = paguList
    ? paguList.reduce((acc, p) => acc + Number(p.nominal), 0)
    : 0;

  // 3. Fetch Submissions (Pengajuan) with their reports for this project
  const { data: pengajuanList } = await supabase
    .from("pengajuan")
    .select(`
      *,
      laporan_penggunaan (
        status,
        total_realisasi,
        sisa_dana
      )
    `)
    .eq("proyek_id", proyek.id)
    .order("created_at", { ascending: false });

  let totalCair = 0;
  let totalDiajukan = 0;

  if (pengajuanList) {
    pengajuanList.forEach((p: any) => {
      totalDiajukan += Number(p.total_dana_diajukan);
      
      const laporan = p.laporan_penggunaan;
      if (laporan && (laporan.status === "diterima" || laporan.status === "disetujui")) {
        totalCair += Number(laporan.total_realisasi);
      } else if (p.status === "cair" || p.status === "dicairkan") {
        totalCair += Number(p.jumlah_cair);
      }
    });
  }

  const sisaPagu = totalPagu - totalCair;
  const akumulasiDiminta = Number(proyek.uang_sdh_diminta_sblm_sistem) + totalDiajukan;

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  return (
    <div className="flex flex-col gap-6">
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/proyek">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali ke Proyek
          </Link>
        </Button>

        {isAdminOrBendahara && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/protected/proyek/${proyek.id}/edit`}>
              <Edit2 className="mr-1.5 h-4 w-4" />
              Edit Proyek
            </Link>
          </Button>
        )}
      </div>

      {/* Project Title */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm bg-muted px-2.5 py-1 rounded font-semibold text-muted-foreground border">
            {proyek.no_proyek}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
              proyek.status === "berjalan"
                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                : "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            {proyek.status}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          {proyek.nama_proyek}
        </h1>
        <p className="text-sm text-muted-foreground">
          Tahun Anggaran:{" "}
          <Link
            href={`/protected/anggaran-tahunan/${proyek.anggaran_tahunan?.id}`}
            className="font-semibold text-primary hover:underline"
          >
            {proyek.anggaran_tahunan?.tahun}
          </Link>
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium tracking-wider">
              Total Pagu Proyek
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{formatRupiah(totalPagu)}</div>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium tracking-wider">
              Sisa Pagu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-primary">{formatRupiah(sisaPagu)}</div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Dicairkan: {formatRupiah(totalCair)}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium tracking-wider">
              Akumulasi Diminta
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{formatRupiah(akumulasiDiminta)}</div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Sebelum sistem: {formatRupiah(proyek.uang_sdh_diminta_sblm_sistem)}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium tracking-wider">
              Catatan Proyek
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground line-clamp-2">
              {proyek.catatan || "Tidak ada catatan."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pagu per Sumber Dana breakdown */}
      <Card className="shadow-sm">
        <CardHeader className="px-6 py-4 border-b">
          <CardTitle className="text-base font-semibold">Detail Sumber Dana & Pagu</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Sumber Dana</th>
                <th className="px-6 py-3 text-right">Nominal Pagu</th>
                <th className="px-6 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {paguList && paguList.length > 0 ? (
                paguList.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-4 font-semibold">
                      {formatSumberDana(p.sumber_dana)}
                    </td>
                    <td className="px-6 py-4 text-right font-medium">{formatRupiah(p.nominal)}</td>
                    <td className="px-6 py-4 text-muted-foreground text-xs">{p.catatan || "-"}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-muted-foreground">
                    Belum ada alokasi pagu sumber dana.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Submissions (Pengajuan) Card */}
      <Card className="shadow-sm">
        <CardHeader className="px-6 py-4 border-b flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Daftar Pengajuan Dana</CardTitle>
            <CardDescription>
              Semua riwayat pengajuan dana yang terkait dengan proyek ini.
            </CardDescription>
          </div>
          {isAdminOrBendahara && (
            <Button asChild size="sm">
              <Link href={`/protected/pengajuan/create?proyek_id=${proyek.id}`}>
                Buat Pengajuan
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Periode</th>
                  <th className="px-6 py-3">Nama Kegiatan</th>
                  <th className="px-6 py-3">Sumber Dana</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Diajukan</th>
                  <th className="px-6 py-3 text-right">Dicairkan</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pengajuanList && pengajuanList.length > 0 ? (
                  pengajuanList.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-medium">
                        <Link
                          href={`/protected/pengajuan/${p.id}`}
                          className="flex items-center gap-1 text-primary hover:underline"
                        >
                          {p.periode}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="px-6 py-4">{p.nama_kegiatan}</td>
                      <td className="px-6 py-4 text-xs font-medium">
                        {formatSumberDana(p.sumber_dana)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            p.status === "cair"
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                              : p.status === "draft"
                              ? "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                              : p.status === "diajukan"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                              : p.status === "disetujui"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {formatRupiah(p.total_dana_diajukan)}
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-green-600 dark:text-green-400">
                        {p.status === "cair" ? formatRupiah(p.jumlah_cair) : "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada pengajuan dana untuk proyek ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
