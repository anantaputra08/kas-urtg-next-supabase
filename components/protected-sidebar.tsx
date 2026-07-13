"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CircleUserRound,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  CalendarDays,
  FolderKanban,
  FileSpreadsheet,
  FileClock,
  BarChart3,
  History,
  Users2,
} from "lucide-react";

import { LogoutButton } from "@/components/logout-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Profile } from "@/lib/types";

export function ProtectedSidebar() {
  const pathname = usePathname();
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar();
  const compact = state === "collapsed" && !isMobile;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);

  useEffect(() => {
    async function loadProfileAndPermissions() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        // Load Profile
        const { data: prof } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        // Load Role Name
        const { data: userRole } = await supabase
          .from("user_roles")
          .select(`
            roles (
              name
            )
          `)
          .eq("user_id", user.id)
          .maybeSingle();

        const roleName = (userRole as any)?.roles?.name || "bendahara_urtg";

        if (prof) {
          setProfile({
            ...(prof as any),
            role: roleName,
          } as Profile);
        } else {
          setProfile({
            id: user.id,
            name: user.user_metadata?.name || "User",
            email: user.email || "",
            role: roleName,
            created_at: user.created_at,
            updated_at: user.created_at,
          });
        }

        // Load Permissions via RPC
        const { data: perms } = await supabase.rpc("get_user_permissions", {
          user_id: user.id,
        });

        if (perms) {
          setPermissions((perms as any[]).map((item) => item.permission_name));
        }
      }
    }
    loadProfileAndPermissions();
  }, []);

  const role = profile?.role || "bendahara_urtg";

  // Navigation items based on permissions
  const navigationItems = [
    {
      title: "Dashboard",
      href: "/protected",
      icon: LayoutDashboard,
      permission: "view dashboard",
    },
    {
      title: "Profil Saya",
      href: "/protected/profile",
      icon: CircleUserRound,
      permission: "view dashboard",
    },
    {
      title: "Anggaran Tahunan",
      href: "/protected/anggaran-tahunan",
      icon: CalendarDays,
      permission: "view dashboard",
    },
    {
      title: "Proyek",
      href: "/protected/proyek",
      icon: FolderKanban,
      permission: "view proyek",
    },
    {
      title: "Pengajuan Uang",
      href: "/protected/pengajuan",
      icon: FileSpreadsheet,
      permission: "view pengajuan",
    },
    {
      title: "Laporan Penggunaan",
      href: "/protected/laporan-penggunaan",
      icon: FileClock,
      permission: "view laporan",
    },
    {
      title: "Rekap Bulanan",
      href: "/protected/rekap-bulanan",
      icon: BarChart3,
      permission: "view rekap",
    },
    {
      title: "Import Historis",
      href: "/protected/import-historis",
      icon: History,
      permission: "import historis",
    },
    {
      title: "Kelola User",
      href: "/protected/users",
      icon: Users2,
      permission: "manage users",
    },
  ];

  const visibleItems = navigationItems.filter(
    (item) => permissions.includes(item.permission) || item.permission === "view dashboard"
  );

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/protected"
          className={cn(
            "flex items-center gap-3 rounded-xl border border-sidebar-border/80 bg-sidebar-primary px-3 py-3 text-sidebar-primary-foreground",
            compact && "justify-center px-0",
          )}
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-sm font-semibold uppercase">
            {role.substring(0, 2)}
          </span>
          <span className={cn("min-w-0", compact && "hidden")}>
            <span className="block text-sm font-semibold truncate max-w-[150px]">
              {profile?.name || "Kas App"}
            </span>
            <span className="block text-[10px] uppercase font-bold tracking-wider text-sidebar-primary-foreground/70">
              {role.replace("_", " ")}
            </span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu Utama</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleItems.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/protected" && pathname.startsWith(item.href));
                const Icon = item.icon;

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.href}>
                        <Icon className="size-4 shrink-0" />
                        <span className={cn(compact && "hidden")}>
                          {item.title}
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator />
        <div
          className={cn(
            "flex items-center gap-2 rounded-xl border border-sidebar-border/80 bg-sidebar-accent/50 p-2",
            compact && "justify-center",
          )}
        >
          <ThemeSwitcher />
          <span
            className={cn(
              "text-xs text-sidebar-foreground/70",
              compact && "hidden",
            )}
          >
            Tema
          </span>
        </div>
        <LogoutButton />
      </SidebarFooter>
    </Sidebar>
  );
}
