import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
import Link from "next/link";
import { Plus, Eye } from "lucide-react";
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

export default async function LaporanPenggunaanIndexPage() {
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // Fetch all reports
  const { data: laporanList } = await supabase
    .from("laporan_penggunaan")
    .select(`
      *,
      pengajuan (
        id,
        nama_kegiatan,
        total_dana_diajukan,
        proyek (
          no_proyek,
          nama_proyek
        )
      ),
      dibuat_oleh:profiles!laporan_penggunaan_dibuat_oleh_id_fkey(name)
    `)
    .order("created_at", { ascending: false });

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Laporan Penggunaan Dana
          </h1>
          <p className="text-sm text-muted-foreground">
            Daftar laporan pertanggungjawaban realisasi penggunaan dana pengajuan.
          </p>
        </div>

        {isAdminOrBendahara && (
          <Button asChild variant="default">
            <Link href="/protected/laporan-penggunaan/create">
              <Plus className="mr-2 h-4 w-4" />
              Buat Laporan
            </Link>
          </Button>
        )}
      </div>

      {/* Table Card */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-4">Tanggal Laporan</th>
                  <th className="px-6 py-4">Kegiatan / Pengajuan</th>
                  <th className="px-6 py-4">Proyek</th>
                  <th className="px-6 py-4">Pelapor</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Realisasi</th>
                  <th className="px-6 py-4 text-right">Sisa Uang</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {laporanList && laporanList.length > 0 ? (
                  laporanList.map((item: any) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-semibold">{item.tgl_laporan}</td>
                      <td className="px-6 py-4 font-medium">
                        <Link
                          href={`/protected/pengajuan/${item.pengajuan?.id}`}
                          className="text-primary hover:underline"
                        >
                          {item.pengajuan?.nama_kegiatan}
                        </Link>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs">
                        {item.pengajuan?.proyek?.no_proyek}
                        <div className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                          {item.pengajuan?.proyek?.nama_proyek}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs">{item.dibuat_oleh?.name || "Sistem"}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            item.status === "diterima" || item.status === "disetujui"
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                              : item.status === "draft"
                              ? "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                              : item.status === "diajukan"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                          }`}
                        >
                          {item.status?.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold">
                        {formatRupiah(item.total_realisasi)}
                      </td>
                      <td
                        className={`px-6 py-4 text-right font-semibold ${
                          item.sisa_dana >= 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {formatRupiah(item.sisa_dana)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/protected/laporan-penggunaan/${item.id}`}>
                            <Eye className="mr-1.5 h-4 w-4" />
                            Detail
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada laporan pertanggungjawaban dana.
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
