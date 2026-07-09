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

const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "Kas Jemaat",
    hibah_pokja_pembangunan: "Hibah Pokja Pembangunan",
  };
  return mapping[key] || key;
};

export default async function AnggaranTahunanIndexPage() {
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // Fetch all Anggaran Tahunan
  const { data: anggaranList } = await supabase
    .from("anggaran_tahunan")
    .select("*")
    .order("tahun", { ascending: false });

  // For each anggaran, we need projects to compute pagu details and sisa pagu
  const listWithDetails = await Promise.all(
    (anggaranList || []).map(async (anggaran) => {
      // Get all projects for this year
      const { data: proyekList } = await supabase
        .from("proyek")
        .select("id")
        .eq("anggaran_tahunan_id", anggaran.id);

      let totalPagu = 0;
      let totalCair = 0;
      const paguGroup: Record<string, number> = {};

      if (proyekList && proyekList.length > 0) {
        const ids = proyekList.map((p) => p.id);

        // Get nominals
        const { data: paguList } = await supabase
          .from("proyek_pagu_sumber_dana")
          .select("sumber_dana, nominal")
          .in("proyek_id", ids);

        if (paguList) {
          paguList.forEach((p) => {
            totalPagu += Number(p.nominal);
            paguGroup[p.sumber_dana] = (paguGroup[p.sumber_dana] || 0) + Number(p.nominal);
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
          .in("proyek_id", ids);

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
      }

      return {
        ...anggaran,
        totalPagu,
        sisaPagu: totalPagu - totalCair,
        paguGroup,
      };
    })
  );

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
            Anggaran Tahunan
          </h1>
          <p className="text-sm text-muted-foreground">
            Daftar tahun anggaran berjalan. Nominal pagu diinput pada masing-masing proyek.
          </p>
        </div>

        {isAdminOrBendahara && (
          <Button asChild variant="default">
            <Link href="/protected/anggaran-tahunan/create">
              <Plus className="mr-2 h-4 w-4" />
              Tambah Anggaran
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
                  <th className="px-6 py-4">Tahun</th>
                  <th className="px-6 py-4">Keterangan</th>
                  <th className="px-6 py-4">Sumber Dana</th>
                  <th className="px-6 py-4 text-right">Total Pagu Proyek</th>
                  <th className="px-6 py-4 text-right">Sisa Pagu</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {listWithDetails.length > 0 ? (
                  listWithDetails.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-bold text-base">
                        {item.tahun}
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">
                        {item.keterangan || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          {Object.entries(item.paguGroup).map(([source, val]) => (
                            <div key={source} className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-muted-foreground">
                                {formatSumberDana(source)}:
                              </span>
                              <span>{formatRupiah(val as number)}</span>
                            </div>
                          ))}
                          {Object.keys(item.paguGroup).length === 0 && (
                            <span className="text-xs text-muted-foreground">
                              Belum ada pagu proyek
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold">
                        {formatRupiah(item.totalPagu)}
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-primary">
                        {formatRupiah(item.sisaPagu)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/protected/anggaran-tahunan/${item.id}`}>
                            <Eye className="mr-1.5 h-4 w-4" />
                            Detail
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada tahun anggaran.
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
