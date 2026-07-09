import { createClient } from "@/lib/supabase/server";
import { formatRupiah } from "@/lib/utils";
import Link from "next/link";
import { Plus, Eye, Calendar } from "lucide-react";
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
  }>;
}

export default async function PengajuanIndexPage({ searchParams }: PageProps) {
  const { bulan: sBulan, tahun: sTahun } = await searchParams;
  const profile = await getUserProfile();
  if (!profile) {
    redirect("/auth/login");
  }

  const today = new Date();
  const activeBulan = sBulan ? parseInt(sBulan) : today.getMonth() + 1;
  const activeTahun = sTahun ? parseInt(sTahun) : today.getFullYear();

  const activeBulanLabel = BULAN_OPTIONS.find((b) => b.value === activeBulan)?.label || "";
  const activePeriode = `${activeBulanLabel} ${activeTahun}`;

  const supabase = await createClient();

  // Fetch submissions that match either:
  // 1. periode equals activePeriode
  // 2. atau waktu_kegiatan_mulai falls in activeBulan & activeTahun
  const startDateStr = `${activeTahun}-${String(activeBulan).padStart(2, "0")}-01`;
  const nextMonthBulan = activeBulan === 12 ? 1 : activeBulan + 1;
  const nextMonthTahun = activeBulan === 12 ? activeTahun + 1 : activeTahun;
  const endDateStr = `${nextMonthTahun}-${String(nextMonthBulan).padStart(2, "0")}-01`;

  const { data: pengajuanList } = await supabase
    .from("pengajuan")
    .select(`
      *,
      proyek (
        no_proyek,
        nama_proyek
      ),
      dibuat_oleh:profiles!pengajuan_dibuat_oleh_id_fkey(name),
      disetujui_ketua:profiles!pengajuan_disetujui_ketua_id_fkey(name)
    `)
    .or(`periode.eq."${activePeriode}",and(waktu_kegiatan_mulai.gte.${startDateStr},waktu_kegiatan_mulai.lt.${endDateStr})`)
    .order("created_at", { ascending: false });

  const isAdminOrBendahara =
    profile.role === "admin_urtg" || profile.role === "bendahara_urtg";

  // Build years option (e.g. from 2024 to today + 1)
  const yearsOption = [];
  for (let y = 2024; y <= today.getFullYear() + 1; y++) {
    yearsOption.push(y);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Pengajuan</h1>
          <p className="text-sm text-muted-foreground">
            Daftar pengajuan dana URTG berdasarkan periode waktu kegiatan.
          </p>
        </div>

        {isAdminOrBendahara && (
          <Button asChild variant="default">
            <Link href="/protected/pengajuan/create">
              <Plus className="mr-2 h-4 w-4" />
              Buat Pengajuan
            </Link>
          </Button>
        )}
      </div>

      {/* Filter Card */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Filter Periode Kegiatan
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

            <Button type="submit" variant="secondary" size="sm">
              Terapkan Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Submissions Table */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground">
                <tr>
                  <th className="px-6 py-4">Periode</th>
                  <th className="px-6 py-4">Proyek</th>
                  <th className="px-6 py-4">Nama Kegiatan</th>
                  <th className="px-6 py-4">Dibuat Oleh</th>
                  <th className="px-6 py-4">Sumber Dana</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Total Diajukan</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pengajuanList && pengajuanList.length > 0 ? (
                  pengajuanList.map((item: any) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="px-6 py-4 font-semibold">{item.periode}</td>
                      <td className="px-6 py-4 font-mono text-xs">
                        {item.proyek?.no_proyek}
                        <div className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                          {item.proyek?.nama_proyek}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium">{item.nama_kegiatan}</td>
                      <td className="px-6 py-4 text-xs">
                        {item.dibuat_oleh?.name || "Sistem"}
                      </td>
                      <td className="px-6 py-4 text-xs">{formatSumberDana(item.sumber_dana)}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            item.status === "cair" || item.status === "dicairkan" || item.status === "selesai"
                              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                              : item.status === "draft"
                              ? "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300"
                              : item.status === "diajukan"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                              : item.status === "disetujui" || item.status === "disetujui_ketua"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
                              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                          }`}
                        >
                          {item.status?.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold">
                        {formatRupiah(item.total_dana_diajukan)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/protected/pengajuan/${item.id}`}>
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
                      Tidak ada pengajuan dana untuk periode ini.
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
