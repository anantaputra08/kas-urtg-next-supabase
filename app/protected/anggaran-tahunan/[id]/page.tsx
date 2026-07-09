import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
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

export default async function AnggaranTahunanShowPage({ params }: PageProps) {
  const { id } = await params;
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const supabase = await createClient();

  // 1. Fetch Anggaran Tahunan
  const { data: anggaran } = await supabase
    .from("anggaran_tahunan")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!anggaran) {
    notFound();
  }

  // 2. Fetch Projects related to this Anggaran
  const { data: proyekList } = await supabase
    .from("proyek")
    .select("*")
    .eq("anggaran_tahunan_id", anggaran.id)
    .order("no_proyek", { ascending: true });

  let totalPagu = 0;
  let totalCair = 0;
  const paguSumberDanaGroup: Record<string, number> = {};

  const projectsWithDetails = proyekList
    ? await Promise.all(
        proyekList.map(async (proyek) => {
          // Fetch pagu sources
          const { data: paguList } = await supabase
            .from("proyek_pagu_sumber_dana")
            .select("*")
            .eq("proyek_id", proyek.id);

          let totalPaguProyek = 0;
          const sourcesSummary: string[] = [];

          if (paguList) {
            paguList.forEach((p) => {
              totalPaguProyek += Number(p.nominal);
              totalPagu += Number(p.nominal);
              paguSumberDanaGroup[p.sumber_dana] =
                (paguSumberDanaGroup[p.sumber_dana] || 0) + Number(p.nominal);

              sourcesSummary.push(
                `${formatSumberDana(p.sumber_dana)}: ${formatRupiah(p.nominal)}`
              );
            });
          }

          // Fetch total cair and total diajukan
          const { data: pengajuanList } = await supabase
            .from("pengajuan")
            .select(`
              status,
              jumlah_cair,
              total_dana_diajukan,
              laporan_penggunaan (
                status,
                total_realisasi
              )
            `)
            .eq("proyek_id", proyek.id);

          let totalCairProyek = 0;
          let totalDiajukanProyek = 0;

          if (pengajuanList) {
            pengajuanList.forEach((p: any) => {
              totalDiajukanProyek += Number(p.total_dana_diajukan);
              
              const laporan = p.laporan_penggunaan;
              if (laporan && (laporan.status === "diterima" || laporan.status === "disetujui")) {
                totalCairProyek += Number(laporan.total_realisasi);
                totalCair += Number(laporan.total_realisasi);
              } else if (p.status === "cair" || p.status === "dicairkan") {
                totalCairProyek += Number(p.jumlah_cair);
                totalCair += Number(p.jumlah_cair);
              }
            });
          }

          return {
            ...proyek,
            totalPaguProyek,
            akumulasiDiminta: Number(proyek.uang_sdh_diminta_sblm_sistem) + totalDiajukanProyek,
            sourcesSummary: sourcesSummary.join(" + ") || "Belum ada pagu",
          };
        })
      )
    : [];

  const sisaPagu = totalPagu - totalCair;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/protected/anggaran-tahunan">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Kembali ke Anggaran
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
          Anggaran Tahunan {anggaran.tahun}
        </h1>
        <p className="text-sm text-muted-foreground">
          Sisa Pagu: <span className="font-semibold text-primary">{formatRupiah(sisaPagu)}</span>
        </p>
      </div>

      {/* Breakdown Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium tracking-wider">
              Total Pagu Proyek
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRupiah(totalPagu)}</div>
          </CardContent>
        </Card>

        {Object.entries(paguSumberDanaGroup).map(([source, val]) => (
          <Card key={source} className="shadow-sm">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs uppercase font-medium tracking-wider">
                Pagu {formatSumberDana(source)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatRupiah(val)}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Projects List Card */}
      <Card className="shadow-sm">
        <CardHeader className="border-b px-6 py-4">
          <CardTitle className="text-base font-semibold">Proyek</CardTitle>
          <CardDescription>
            Daftar proyek yang dialokasikan pada tahun anggaran {anggaran.tahun}.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">No. Proyek</th>
                  <th className="px-6 py-3">Nama Proyek</th>
                  <th className="px-6 py-3">Ringkasan Sumber Dana</th>
                  <th className="px-6 py-3 text-right">Pagu Proyek</th>
                  <th className="px-6 py-3 text-right">Akumulasi Diminta</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {projectsWithDetails.length > 0 ? (
                  projectsWithDetails.map((proyek) => (
                    <tr key={proyek.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-medium">
                        <Link
                          href={`/protected/proyek/${proyek.id}`}
                          className="flex items-center gap-1 font-mono text-xs text-primary hover:underline"
                        >
                          {proyek.no_proyek}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="px-6 py-4">{proyek.nama_proyek}</td>
                      <td className="px-6 py-4 text-xs text-muted-foreground">
                        {proyek.sourcesSummary}
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {formatRupiah(proyek.totalPaguProyek)}
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {formatRupiah(proyek.akumulasiDiminta)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                      Belum ada proyek yang terdaftar untuk tahun anggaran ini.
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
