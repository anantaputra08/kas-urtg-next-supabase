import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-gradient-to-tr from-zinc-50 via-zinc-100 to-zinc-200 dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-950">
      <div className="w-full max-w-md">
        <div className="flex flex-col gap-6">
          <Card className="border border-border/80 shadow-xl bg-card/70 backdrop-blur-md">
            <CardHeader className="text-center pb-2">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full animate-bounce">
                  <CheckCircle2 size={40} />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight">
                Pendaftaran Berhasil!
              </CardTitle>
              <CardDescription>Akun Anda telah berhasil dibuat</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <p className="text-sm text-muted-foreground text-center leading-relaxed">
                Silakan masuk ke aplikasi menggunakan email dan kata sandi yang telah Anda daftarkan. 
                <span className="block mt-2 font-medium text-amber-600 dark:text-amber-400">
                  Catatan: Jika akun Anda memerlukan verifikasi tambahan, silakan hubungi Administrator untuk persetujuan.
                </span>
              </p>
              <Button asChild className="w-full py-6 text-base font-semibold shadow-lg hover:shadow-emerald-500/10 transition-all">
                <Link href="/auth/login">
                  Masuk Sekarang
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
