"use client";

import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";

import { AppSidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { useSidebarStore } from "@/stores/sidebar-store";

interface SidebarLayoutProps {
  children: React.ReactNode;
}

function SidebarEdgeTrigger() {
  const { isOpen } = useSidebarStore();
  const { toggleSidebar } = useSidebar();
  const [isHovered, setIsHovered] = useState(false);
  const [showTrigger, setShowTrigger] = useState(false);
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Handle delayed hide for smoother experience
  useEffect(() => {
    if (isHovered) {
      // Clear any pending hide timeout
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = null;
      }
      setShowTrigger(true);
    } else {
      // Delay hiding by 300ms
      hideTimeoutRef.current = setTimeout(() => {
        setShowTrigger(false);
      }, 300);
    }

    return () => {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, [isHovered]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover detection zone
    <div
      className="fixed top-0 z-15 h-full w-8"
      style={{
        // Position at the right edge of the sidebar
        left: isOpen ? "calc(16rem - 18px)" : "calc(3rem - 18px)",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
    >
      {/* Trigger button - centered vertically on the right edge */}
      <div
        className={`absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out ${
          showTrigger
            ? "opacity-100 translate-x-[50%]"
            : "pointer-events-none opacity-0 translate-x-[40%]"
        }`}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleSidebar}
          className="bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--studio-border)] hover:border-[var(--studio-border-hover)] shadow-lg rounded-full transition-colors duration-150 mr-6"
        >
          <HugeiconsIcon
            icon={isOpen ? ArrowLeft01Icon : ArrowRight01Icon}
            strokeWidth={2}
          />
          <span className="sr-only">Toggle Sidebar</span>
        </Button>
      </div>
    </div>
  );
}

export function SidebarLayout({ children }: SidebarLayoutProps) {
  const { isOpen, setIsOpen } = useSidebarStore();

  return (
    <SidebarProvider open={isOpen} onOpenChange={setIsOpen}>
      <SidebarEdgeTrigger />
      <AppSidebar />
      <SidebarInset>
        <main className="flex-1">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
