"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CopyProtection } from "@/components/copy-protection";
import { ShortcutsModal } from "@/components/shortcuts-modal";
import { SettingsToast } from "@/components/settings-toast";
import { useState, useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { useGlobalShortcuts } from "@/hooks/use-global-shortcuts";
import { useThemeSync } from "@/hooks/use-theme-sync";
import { useSupabaseSync } from "@/hooks/use-supabase-sync";
import { ExportPdfModal } from "@/components/export-pdf-modal";

function OnlineStatusListener() {
  const setOffline = useAppStore((s) => s.setOffline);

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);

    setOffline(!navigator.onLine);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [setOffline]);

  return null;
}

function GlobalShortcutsProvider() {
  useGlobalShortcuts();
  return null;
}

function ThemeSyncProvider() {
  useThemeSync();
  return null;
}

function SupabaseSyncProvider() {
  useSupabaseSync();
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <OnlineStatusListener />
        <ThemeSyncProvider />
        <SupabaseSyncProvider />
        <GlobalShortcutsProvider />
        <CopyProtection />
        <ShortcutsModal />
        <ExportPdfModal />
        <SettingsToast />
        {children}
      </TooltipProvider>
    </QueryClientProvider>
  );
}
