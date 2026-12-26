import React, { Suspense, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar, SidebarContent } from "./Sidebar";
import { Header } from "./Header";
import { ErrorBoundary } from "../shared/ErrorBoundary";
import { Sheet, SheetContent } from "../ui/sheet";
import { useUIStore } from "../../store/uiStore";
import { cn } from "../../lib/utils";
import { Loader2 } from "lucide-react";

export const AppLayout: React.FC = () => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { isSidebarCollapsed } = useUIStore();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Desktop Persistent Sidebar */}
      <Sidebar />

      {/* Mobile Drawer using shadcn Sheet */}
      <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <SheetContent side="start" className="p-0 w-72 sm:max-w-xs border-e border-border h-full max-h-screen overflow-hidden">
          <SidebarContent
            isCollapsed={false}
            onItemClick={() => setMobileDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main Layout Content Area - Logical start margin */}
      <div
        className={cn(
          "flex flex-col min-h-screen bg-primary transition-all duration-300 ease-in-out",
          isSidebarCollapsed ? "lg:ps-20" : "lg:ps-64"
        )}
      >
        <Header onMobileMenuToggle={() => setMobileDrawerOpen(true)} />

        <main className="flex-1 overflow-hidden rounded-t-[32px] bg-background px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 pb-16">
          <div className="mx-auto w-full max-w-7xl">
          <ErrorBoundary key={location.pathname}>
            <Suspense
              fallback={
                <div className="flex items-center justify-center py-24">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
};
