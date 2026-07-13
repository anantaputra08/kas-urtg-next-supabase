import { AuthButton } from "@/components/auth-button";
import { ProtectedSidebar } from "@/components/protected-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import Link from "next/link";
import { Suspense } from "react";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider defaultOpen>
      <ProtectedSidebar />
      <SidebarInset>
        <div className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:px-6 no-print">
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            <div className="flex flex-col">
              <span className="text-sm font-semibold">Protected Dashboard</span>
              <span className="text-xs text-muted-foreground">
                Manage authenticated pages
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link
              href="/"
              className="hidden text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
            >
              Back to home
            </Link>
            <Suspense>
              <AuthButton />
            </Suspense>
          </div>
        </div>
        <div className="flex flex-1 flex-col p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
