import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Button } from "@/components/ui/button";
import {
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  CalendarCheck,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <main className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 transition-colors duration-300">
      {/* Navbar */}
      <nav className="w-full flex justify-center border-b bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="w-full max-w-5xl flex justify-between items-center p-4 px-6 text-sm">
          <div className="flex gap-2 items-center font-bold text-lg tracking-tight text-primary">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-extrabold shadow-md shadow-primary/20">
              UR
            </span>
            <span>Kas URTG</span>
          </div>

          <div className="flex items-center gap-4">
            <ThemeSwitcher />
            {user ? (
              <Button asChild variant="default" size="sm" className="rounded-xl">
                <Link href="/protected" className="flex items-center gap-1">
                  Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm" className="rounded-xl">
                  <Link href="/auth/login">Login</Link>
                </Button>
                <Button asChild variant="default" size="sm" className="rounded-xl">
                  <Link href="/auth/sign-up">Daftar</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="flex-1 flex flex-col justify-center items-center px-6 py-20 text-center max-w-4xl mx-auto gap-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary dark:bg-primary/20">
          <ShieldCheck className="h-3.5 w-3.5" />
          Sistem Otorisasi Dinamis Berbasis Role & Permission
        </div>

        <div className="space-y-4">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl text-zinc-900 dark:text-zinc-50">
            Manajemen Keuangan Kas <span className="bg-gradient-to-r from-primary to-emerald-500 bg-clip-text text-transparent">URTG Jemaat</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Sistem informasi akuntabel untuk merencanakan anggaran, memverifikasi pengajuan dana, 
            dan melaporkan penggunaan realisasi keuangan Urusan Rumah Tangga Gereja GKJW Jemaat Blitar.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-4">
          <Button asChild size="lg" className="rounded-xl px-8 shadow-lg shadow-primary/10">
            <Link href={user ? "/protected" : "/auth/login"} className="flex items-center gap-2">
              Mulai Sekarang
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="rounded-xl px-8">
            <a href="#fitur">Pelajari Fitur</a>
          </Button>
        </div>
      </section>

      {/* Features Grid */}
      <section id="fitur" className="w-full bg-white dark:bg-zinc-900 py-20 border-t">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <h2 className="text-3xl font-bold tracking-tight">Alur Kerja Terintegrasi</h2>
            <p className="text-muted-foreground">
              Dirancang khusus untuk meminimalkan birokrasi manual dan meningkatkan transparansi laporan anggaran.
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {/* Card 1 */}
            <div className="p-6 rounded-2xl border bg-zinc-50/50 dark:bg-zinc-800/50 hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="p-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl w-fit">
                <FolderKanban className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">Pagu Sumber Dana</h3>
              <p className="text-sm text-muted-foreground">
                Pengelompokan pagu proyek tahunan berdasarkan sumber dana seperti Kas Jemaat, Hibah Pokja, dan Usaha Dana.
              </p>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-2xl border bg-zinc-50/50 dark:bg-zinc-800/50 hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl w-fit">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">Pengajuan & Pencairan</h3>
              <p className="text-sm text-muted-foreground">
                Formulir pengajuan rincian dana oleh Bendahara secara digital dengan persetujuan bertingkat dari Ketua URTG.
              </p>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-2xl border bg-zinc-50/50 dark:bg-zinc-800/50 hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="p-3 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-xl w-fit">
                <CalendarCheck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-bold">Laporan Realisasi</h3>
              <p className="text-sm text-muted-foreground">
                Pencatatan realisasi penggunaan dana di lapangan secara transparan lengkap dengan pelaporan sisa dana program.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full flex flex-col sm:flex-row items-center justify-between border-t bg-zinc-50 dark:bg-zinc-950 p-6 px-8 text-xs text-muted-foreground gap-4">
        <div>
          © {new Date().getFullYear()} Kas URTG GKJW Jemaat Blitar. All rights reserved.
        </div>
        <div className="flex items-center gap-6">
          <span>Powered by Next.js & Supabase</span>
        </div>
      </footer>
    </main>
  );
}
