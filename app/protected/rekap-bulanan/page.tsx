import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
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
import { BarChart3, Printer } from "lucide-react";

const formatSumberDana = (key: string) => {
  const mapping: Record<string, string> = {
    kas_jemaat: "KAS JEMAAT",
    hibah_pokja_pembangunan: "HIBAH POKJA PEMBANGUNAN",
  };
  return mapping[key] || key.toUpperCase();
};

const BULAN_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

interface PageProps {
  searchParams: Promise<{
    bulan?: string;
    tahun?: string;
    sumber_dana?: string;
  }>;
}

export default async function RekapBulananPage({ searchParams }: PageProps) {
  const { bulan: sBulan, tahun: sTahun, sumber_dana: sSumberDana } = await searchParams;
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const today = new Date();
  const activeBulan = sBulan ? parseInt(sBulan) : today.getMonth() + 1;
  const activeTahun = sTahun ? parseInt(sTahun) : today.getFullYear();
  const activeSumberDana = sSumberDana || "";

  const activeBulanLabel = BULAN_OPTIONS.find((b) => b.value === activeBulan)?.label || "";

  const supabase = await createClient();

  // Load distinct sources for filter
  const { data: distinctSources } = await supabase
    .from("proyek_pagu_sumber_dana")
    .select("sumber_dana")
    .order("sumber_dana");

  const sourcesList = distinctSources
    ? Array.from(new Set(distinctSources.map((s) => s.sumber_dana)))
    : [];

  // Date range
  const startDateStr = `${activeTahun}-${String(activeBulan).padStart(2, "0")}-01`;
  const nextMonthBulan = activeBulan === 12 ? 1 : activeBulan + 1;
  const nextMonthTahun = activeBulan === 12 ? activeTahun + 1 : activeTahun;
  const endDateStr = `${nextMonthTahun}-${String(nextMonthBulan).padStart(2, "0")}-01`;

  // Fetch report logs within month
  let query = supabase
    .from("laporan_penggunaan")
    .select(`
      *,
      pengajuan!inner (
        id,
        nama_kegiatan,
        sumber_dana,
        total_dana_diajukan,
        proyek (
          no_proyek,
          nama_proyek
        )
      )
    `)
    .gte("tgl_laporan", startDateStr)
    .lt("tgl_laporan", endDateStr)
    .order("tgl_laporan", { ascending: true });

  if (activeSumberDana) {
    query = query.eq("pengajuan.sumber_dana", activeSumberDana);
  }

  const { data: laporanList } = await query;

  // Group rekap
  const groupedData: Record<
    string,
    {
      label: string;
      rows: Array<{
        nomor_proyek: string;
        uraian: string;
        diminta: number;
        pengeluaran: number;
        saldo: number;
      }>;
      total_diminta: number;
      total_pengeluaran: number;
      total_saldo: number;
    }
  > = {};

  if (laporanList) {
    laporanList.forEach((item: any) => {
      const p = item.pengajuan;
      const s = p.sumber_dana;
      const diminta = Number(p.total_dana_diajukan);
      const pengeluaran = Number(item.total_realisasi);
      const saldo = diminta - pengeluaran;

      if (!groupedData[s]) {
        groupedData[s] = {
          label: formatSumberDana(s),
          rows: [],
          total_diminta: 0,
          total_pengeluaran: 0,
          total_saldo: 0,
        };
      }

      groupedData[s].rows.push({
        nomor_proyek: p.proyek?.no_proyek || "-",
        uraian: p.nama_kegiatan || p.proyek?.nama_proyek || "-",
        diminta,
        pengeluaran,
        saldo,
      });

      groupedData[s].total_diminta += diminta;
      groupedData[s].total_pengeluaran += pengeluaran;
      groupedData[s].total_saldo += saldo;
    });
  }

  const yearsOption = [];
  for (let y = 2024; y <= today.getFullYear() + 1; y++) {
    yearsOption.push(y);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Rekap Bulanan</h1>
          <p className="text-sm text-muted-foreground">
            Laporan bulanan realisasi penggunaan anggaran Kas URTG.
          </p>
        </div>

        <Button variant="outline" size="sm" className="hidden md:flex items-center gap-1.5">
          <Printer className="h-4 w-4" />
          Cetak Rekap
        </Button>
      </div>

      {/* Filter Card */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Filter Periode & Sumber Dana
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-wrap gap-4 items-end">
            <div className="flex flex-col gap-1.5 min-w-[150px]">
              <label htmlFor="filter_bulan" className="text-xs font-semibold text-muted-foreground">
                Bulan
              </label>
              <select
                id="filter_bulan"
                name="bulan"
                defaultValue={activeBulan}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
              >
                {BULAN_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value} className="dark:text-black">
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-[120px]">
              <label htmlFor="filter_tahun" className="text-xs font-semibold text-muted-foreground">
                Tahun
              </label>
              <select
                id="filter_tahun"
                name="tahun"
                defaultValue={activeTahun}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
              >
                {yearsOption.map((y) => (
                  <option key={y} value={y} className="dark:text-black">
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 min-w-[180px]">
              <label htmlFor="filter_sumber" className="text-xs font-semibold text-muted-foreground">
                Sumber Dana
              </label>
              <select
                id="filter_sumber"
                name="sumber_dana"
                defaultValue={activeSumberDana}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-zinc-950"
              >
                <option value="" className="dark:text-black">Semua Sumber Dana</option>
                {sourcesList.map((src) => (
                  <option key={src} value={src} className="dark:text-black">
                    {formatSumberDana(src)}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" variant="secondary" size="sm">
              Tampilkan Rekap
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Grouped Tables */}
      <div className="space-y-6">
        {Object.entries(groupedData).length > 0 ? (
          Object.entries(groupedData).map(([key, group]) => (
            <Card key={key} className="shadow-sm">
              <CardHeader className="bg-muted/30 px-6 py-4 border-b">
                <CardTitle className="text-base font-bold text-primary">
                  {group.label}
                </CardTitle>
                <CardDescription>
                  Realisasi dana periode {activeBulanLabel} {activeTahun}.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/10 text-xs font-semibold uppercase text-muted-foreground border-b">
                    <tr>
                      <th className="px-6 py-3">No. Proyek</th>
                      <th className="px-6 py-3">Uraian Kegiatan / Proyek</th>
                      <th className="px-6 py-3 text-right">Dana Diajukan</th>
                      <th className="px-6 py-3 text-right">Realisasi Pengeluaran</th>
                      <th className="px-6 py-3 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {group.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-muted/10">
                        <td className="px-6 py-4 font-mono text-xs">{row.nomor_proyek}</td>
                        <td className="px-6 py-4 font-medium">{row.uraian}</td>
                        <td className="px-6 py-4 text-right">{formatRupiah(row.diminta)}</td>
                        <td className="px-6 py-4 text-right">{formatRupiah(row.pengeluaran)}</td>
                        <td
                          className={`px-6 py-4 text-right font-medium ${
                            row.saldo >= 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          {formatRupiah(row.saldo)}
                        </td>
                      </tr>
                    ))}
                    {/* Totals row */}
                    <tr className="bg-muted/50 font-bold border-t">
                      <td colSpan={2} className="px-6 py-4 uppercase">
                        Total {group.label}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {formatRupiah(group.total_diminta)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {formatRupiah(group.total_pengeluaran)}
                      </td>
                      <td
                        className={`px-6 py-4 text-right font-bold ${
                          group.total_saldo >= 0
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {formatRupiah(group.total_saldo)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card className="shadow-sm">
            <CardContent className="px-6 py-8 text-center text-muted-foreground">
              Tidak ada data rekap bulanan untuk periode ini.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Signature section if print/preview is needed */}
      {Object.entries(groupedData).length > 0 && (
        <div className="hidden print:flex justify-between mt-12 px-12 text-sm">
          <div className="flex flex-col items-center">
            <span>Mengetahui,</span>
            <span className="font-bold mt-16">Puji Tawan Widodo</span>
            <span className="text-xs text-muted-foreground">Ketua URTG</span>
          </div>
          <div className="flex flex-col items-center">
            <span>Penyusun Laporan,</span>
            <span className="font-bold mt-16">Pribadi Utomo</span>
            <span className="text-xs text-muted-foreground">Korbid Penata Layanan</span>
          </div>
        </div>
      )}
    </div>
  );
}
