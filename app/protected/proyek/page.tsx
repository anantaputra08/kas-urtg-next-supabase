import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
import Link from "next/link";
import { Plus, Eye, Edit2 } from "lucide-react";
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

export default async function ProyekIndexPage() {
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // Fetch all projects with annual budgets
  const { data: proyekList } = await supabase
    .from("proyek")
    .select(`
      *,
      anggaran_tahunan (
        tahun
      )
    `)
    .order("no_proyek", { ascending: true });

  const projectsWithPagu = proyekList
    ? await Promise.all(
        proyekList.map(async (proyek) => {
          // Fetch pagu sources
          const { data: paguList } = await supabase
            .from("proyek_pagu_sumber_dana")
            .select("nominal")
            .eq("proyek_id", proyek.id);

          const totalPagu = paguList
            ? paguList.reduce((acc, p) => acc + Number(p.nominal), 0)
            : 0;

          // Fetch total cair or realisasi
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
            .eq("proyek_id", proyek.id);

          let totalCair = 0;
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

          return {
            ...proyek,
            totalPagu,
            sisaPagu: totalPagu - totalCair,
          };
        })
      )
    : [];

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Proyek</h1>
          <p className="text-sm text-muted-foreground">
            Daftar proyek kas internal URTG.
          </p>
        </div>

        {isAdminOrBendahara && (
          <Button asChild variant="default">
            <Link href="/protected/proyek/create">
              <Plus className="mr-2 h-4 w-4" />
              Tambah Proyek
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
                  <th className="px-6 py-4">No. Proyek</th>
                  <th className="px-6 py-4">Nama Proyek</th>
                  <th className="px-6 py-4">Tahun Anggaran</th>
                  <th className="px-6 py-4 text-right">Pagu Proyek</th>
                  <th className="px-6 py-4 text-right">Sisa Pagu</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {projectsWithPagu.length > 0 ? (
                  projectsWithPagu.map((proyek) => (
                    <tr key={proyek.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-mono font-medium text-xs">
                        {proyek.no_proyek}
                      </td>
                      <td className="px-6 py-4 font-medium">{proyek.nama_proyek}</td>
                      <td className="px-6 py-4">
                        {proyek.anggaran_tahunan?.tahun || "-"}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold">
                        {formatRupiah(proyek.totalPagu)}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-primary">
                        {formatRupiah(proyek.sisaPagu)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            proyek.status === "berjalan"
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                              : "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                          }`}
                        >
                          {proyek.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex justify-center gap-1">
                          <Button asChild size="sm" variant="ghost">
                            <Link href={`/protected/proyek/${proyek.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          {isAdminOrBendahara && (
                            <Button asChild size="sm" variant="ghost">
                              <Link href={`/protected/proyek/${proyek.id}/edit`}>
                                <Edit2 className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada proyek terdaftar.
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
