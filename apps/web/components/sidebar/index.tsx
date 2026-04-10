"use client";

import {
  ArrowUp01Icon,
  File02Icon,
  FileAddIcon,
  Home01Icon,
  Image01Icon,
  PencilEdit02Icon,
  Search01Icon,
  Settings02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  SidebarRail,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth/hooks";

const toolItems = [
  {
    title: "Article Generation",
    url: "/article-generation",
    icon: FileAddIcon,
  },
  {
    title: "Article Review",
    url: "/article-review",
    icon: File02Icon,
  },
  {
    title: "Review Editor",
    url: "/article-review-stateless",
    icon: PencilEdit02Icon,
  },
  {
    title: "Fact Checker",
    url: "/fact-checker",
    icon: Search01Icon,
  },
  {
    title: "Image Generation",
    url: "/image-generation",
    icon: Image01Icon,
  },
];

export function AppSidebar() {
  const { user } = useAuth();
  const pathname = usePathname();

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  const isAdmin = user?.role === "admin";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/" />}
              tooltip="Home"
              className={`relative z-30 px-3 py-2 transition-all duration-150 ${pathname === "/" ? "bg-[var(--surface-2)] text-[var(--studio-text-1)]" : "text-[var(--studio-text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--studio-text-1)]"}`}
              isActive={pathname === "/"}
            >
              {pathname === "/" && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-[var(--studio-accent)] rounded-r-full" />
              )}
              <HugeiconsIcon icon={Home01Icon} />
              <span className="font-semibold">SEO Machine</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Tools</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {toolItems.map((item) => {
                const isActive =
                  pathname === item.url || pathname.startsWith(`${item.url}/`);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      render={<Link href={item.url} />}
                      tooltip={item.title}
                      className={`relative z-30 px-3 py-2 transition-all duration-150 ${isActive ? "bg-[var(--surface-2)] text-[var(--studio-text-1)]" : "text-[var(--studio-text-2)] hover:bg-[var(--surface-2)] hover:text-[var(--studio-text-1)]"}`}
                      isActive={isActive}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-[var(--studio-accent)] rounded-r-full" />
                      )}
                      <HugeiconsIcon icon={item.icon} />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-[var(--studio-border)]">
        <SidebarMenu>
          {/* User Menu */}
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                className="w-full focus:outline-none"
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                  />
                }
              >
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage
                    src={user?.image ?? undefined}
                    alt={user?.name ?? "User"}
                  />
                  <AvatarFallback className="rounded-lg bg-[var(--surface-3)] text-[var(--studio-text-2)]">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {user?.name ?? "User"}
                  </span>
                  <span className="truncate text-xs text-[var(--studio-text-3)]">
                    {user?.email ?? ""}
                  </span>
                </div>
                <HugeiconsIcon
                  icon={ArrowUp01Icon}
                  className="ml-auto size-4"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                side="top"
                align="end"
                sideOffset={4}
              >
                {isAdmin && (
                  <DropdownMenuItem render={<Link href="/admin" />}>
                    <HugeiconsIcon
                      icon={Settings02Icon}
                      className="mr-2 h-4 w-4"
                    />
                    Admin
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
