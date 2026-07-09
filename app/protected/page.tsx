import { createClient } from "@/lib/supabase/server";
import { formatRupiah, cn } from "@/lib/utils";
import Link from "next/link";
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  FileText,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getUserProfile } from "@/lib/supabase/profile";
import { redirect } from "next/navigation";

// Source fund mapping helper
const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
  };
  return mapping[key] || key;
};

export default async function DashboardPage() {
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // 1. Get Active Year (Anggaran Tahunan Terbaru)
  const { data: anggaranTahunan } = await supabase
    .from("anggaran_tahunan")
    .select("*")
    .order("tahun", { ascending: false })
    .limit(1)
    .maybeSingle();

  let totalPagu = 0;
  let sisaPagu = 0;
  let totalCair = 0;
  const paguSumberDanaGroup: Record<string, number> = {};

  if (anggaranTahunan) {
    // Get all projects for this year
    const { data: proyekList } = await supabase
      .from("proyek")
      .select("id, status")
      .eq("anggaran_tahunan_id", anggaranTahunan.id);

    if (proyekList && proyekList.length > 0) {
      const proyekIds = proyekList.map((p) => p.id);

      // Get pagu for these projects
      const { data: paguList } = await supabase
        .from("proyek_pagu_sumber_dana")
        .select("sumber_dana, nominal")
        .in("proyek_id", proyekIds);

      if (paguList) {
        paguList.forEach((p) => {
          totalPagu += Number(p.nominal);
          paguSumberDanaGroup[p.sumber_dana] =
            (paguSumberDanaGroup[p.sumber_dana] || 0) + Number(p.nominal);
        });
      }

      // Get total cair or realisasi
      const { data: pengajuanList } = await supabase
        .from("pengajuan")
        .select(`
          status,
          jumlah_cair,
          laporan_penggunaan (
            status,
            total_realisasi
          )
        `)
        .in("proyek_id", proyekIds);

      if (pengajuanList) {
        pengajuanList.forEach((p: any) => {
          const laporan = p.laporan_penggunaan;
          if (laporan && (laporan.status === "diterima" || laporan.status === "disetujui")) {
            totalCair += Number(laporan.total_realisasi);
          } else if (p.status === "cair" || p.status === "dicairkan") {
            totalCair += Number(p.jumlah_cair);
          }
        });
      }

      sisaPagu = totalPagu - totalCair;
    }
  }

  // 2. Count metrics
  const { count: jumlahProyekBerjalan } = await supabase
    .from("proyek")
    .select("*", { count: "exact", head: true })
    .eq("status", "berjalan");

  const { count: pengajuanDraft } = await supabase
    .from("pengajuan")
    .select("*", { count: "exact", head: true })
    .eq("status", "draft");

  const { count: pengajuanMenungguCair } = await supabase
    .from("pengajuan")
    .select("*", { count: "exact", head: true })
    .in("status", ["diajukan", "disetujui"]);

  // 3. Get latest submissions
  const { data: pengajuanTerbaru } = await supabase
    .from("pengajuan")
    .select(`
      id,
      periode,
      nama_kegiatan,
      status,
      total_dana_diajukan,
      proyek (
        no_proyek,
        nama_proyek
      )
    `)
    .order("created_at", { ascending: false })
    .limit(8);

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Dashboard {profile.role?.replace("_", " ")}
          </p>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Kas URTG
          </h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan internal pengajuan, pagu, dan laporan penggunaan dana URTG.
          </p>
        </div>

        {isAdminOrBendahara && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="default">
              <Link href="/protected/anggaran-tahunan/create">
                <Plus className="mr-2 h-4 w-4" />
                Tambah Tahun Anggaran
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/protected/proyek/create">
                <Plus className="mr-2 h-4 w-4" />
                Tambah Proyek
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Metrics Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total Pagu */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pagu Tahun Aktif ({anggaranTahunan?.tahun || "-"})
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRupiah(totalPagu)}</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {Object.entries(paguSumberDanaGroup).map(([source, val]) => (
                <span
                  key={source}
                  className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium"
                >
                  {formatSumberDana(source)}: {formatRupiah(val)}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Sisa Pagu */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Sisa Pagu
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRupiah(sisaPagu)}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Telah dicairkan: {formatRupiah(totalCair)}
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Proyek Berjalan */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Proyek Berjalan
            </CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{jumlahProyekBerjalan || 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Proyek aktif yang sedang berjalan
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Menunggu Proses */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Menunggu Proses
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(pengajuanDraft || 0) + (pengajuanMenungguCair || 0)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Draft: {pengajuanDraft || 0} | Diajukan/Disetujui:{" "}
              {pengajuanMenungguCair || 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Submissions Table */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b px-6 py-4">
          <div>
            <CardTitle className="text-base font-semibold">
              Pengajuan Terbaru
            </CardTitle>
            <CardDescription>
              Daftar pengajuan dana URTG terakhir dalam sistem.
            </CardDescription>
          </div>
          {isAdminOrBendahara && (
            <Button asChild size="sm">
              <Link href="/protected/pengajuan/create">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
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
                  <th className="px-6 py-3">Proyek</th>
                  <th className="px-6 py-3">Nama Kegiatan</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Total Diajukan</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pengajuanTerbaru && pengajuanTerbaru.length > 0 ? (
                  pengajuanTerbaru.map((item: any) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-medium">
                        <Link
                          href={`/protected/pengajuan/${item.id}`}
                          className="flex items-center gap-1 text-primary hover:underline"
                        >
                          {item.periode}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs">
                          {item.proyek?.no_proyek}
                        </span>
                        <div className="text-xs text-muted-foreground">
                          {item.proyek?.nama_proyek}
                        </div>
                      </td>
                      <td className="px-6 py-4">{item.nama_kegiatan}</td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
                            item.status === "cair" &&
                              "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
                            item.status === "draft" &&
                              "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300",
                            item.status === "diajukan" &&
                              "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
                            item.status === "disetujui" &&
                              "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
                            item.status === "ditolak" &&
                              "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
                          )}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {formatRupiah(item.total_dana_diajukan)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada data pengajuan terbaru.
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
