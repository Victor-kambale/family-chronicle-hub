import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, Calendar, CreditCard, BarChart3,
  Shield, FileText, ChevronLeft, Menu, LogOut, AlertTriangle,
  Bell, Search, DollarSign, Globe, Sun, Moon, Wallet, RotateCcw, Keyboard, ScrollText, Video, Megaphone
} from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AdminOnboardingTour from "@/components/admin/AdminOnboardingTour";
import KeyboardShortcutsDialog from "@/components/admin/KeyboardShortcutsDialog";
import { AdminThemeProvider, useAdminTheme } from "@/hooks/useAdminTheme";

const adminNavItems = [
  { to: "/admin", icon: LayoutDashboard, label: "Overview", end: true },
  { to: "/admin/users", icon: Users, label: "Customers" },
  { to: "/admin/events", icon: Calendar, label: "Events" },
  { to: "/admin/transactions", icon: CreditCard, label: "Transactions" },
  { to: "/admin/withdrawals", icon: AlertTriangle, label: "Withdrawals" },
  { to: "/admin/payments", icon: Wallet, label: "Payment Methods" },
  { to: "/admin/content", icon: FileText, label: "Content Moderation" },
  { to: "/admin/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/admin/refunds", icon: RotateCcw, label: "Refund Log" },
  { to: "/admin/audit-log", icon: ScrollText, label: "Audit Log" },
  { to: "/admin/videos", icon: Video, label: "Videos" },
  { to: "/admin/ads", icon: Megaphone, label: "Ads" },
  { to: "/admin/errors", icon: AlertTriangle, label: "Errors" },
];

const AdminLayoutInner = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const { mode, toggle } = useAdminTheme();

  // Fetch & subscribe to pending transactions count
  useEffect(() => {
    const fetchPending = async () => {
      const { count } = await supabase
        .from("transactions")
        .select("*", { count: "exact", head: true })
        .in("status", ["pending", "pending_verification"]);
      setPendingCount(count ?? 0);
    };
    fetchPending();

    const channel = supabase
      .channel("admin-pending-transactions")
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, () => {
        fetchPending();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const currentPage = adminNavItems.find(
    (item) => item.end ? location.pathname === item.to : location.pathname.startsWith(item.to) && item.to !== "/admin"
  ) ?? adminNavItems[0];

  return (
    <div className={`${mode === "dark" ? "admin-theme" : "admin-light-theme"} flex h-screen bg-background overflow-hidden`}>
      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed md:relative z-50 h-full bg-sidebar text-sidebar-foreground transition-all duration-300 flex flex-col border-r border-sidebar-border ${
          collapsed ? "w-[72px]" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-sidebar-border">
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
                <Shield className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <span className="font-display text-base font-bold tracking-tight text-sidebar-foreground">FYATU</span>
                <p className="text-[10px] text-sidebar-foreground/40 leading-none">Admin Panel</p>
              </div>
            </div>
          )}
          {collapsed && (
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center mx-auto">
              <Shield className="h-5 w-5 text-primary-foreground" />
            </div>
          )}
          <button
            onClick={() => { setCollapsed(!collapsed); setMobileOpen(false); }}
            className="p-1.5 rounded-md hover:bg-sidebar-accent transition-colors text-sidebar-foreground hidden md:block"
          >
            <ChevronLeft className={`h-4 w-4 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`} />
          </button>
        </div>

        {/* Test Mode Badge */}
        {!collapsed && (
          <div className="px-3 pt-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-sidebar-accent border border-sidebar-border">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-medium text-sidebar-foreground/70">Test Mode</span>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
          {adminNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group relative ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                    : "text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                } ${collapsed ? "justify-center px-2" : ""}`
              }
            >
              <item.icon className="h-[18px] w-[18px] flex-shrink-0" />
              {!collapsed && (
                <span className="flex-1">{item.label}</span>
              )}
              {/* Pending transactions badge */}
              {item.to === "/admin/transactions" && pendingCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className={`flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold min-w-[18px] h-[18px] px-1 ${collapsed ? "absolute -top-1 -right-1" : ""}`}
                >
                  {pendingCount}
                </motion.span>
              )}
              {collapsed && (
                <span className="absolute left-full ml-2 px-2.5 py-1.5 rounded-md bg-card text-foreground text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 border border-border shadow-elevated">
                  {item.label}
                  {item.to === "/admin/transactions" && pendingCount > 0 && ` (${pendingCount})`}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="p-3 border-t border-sidebar-border space-y-2">
          <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            <div className="w-9 h-9 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground">
              {(user?.email ?? "A").charAt(0).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate text-sidebar-foreground">{user?.email?.split("@")[0]}</p>
                <p className="text-[10px] text-sidebar-foreground/40 truncate">Super Admin</p>
              </div>
            )}
          </div>
          <button
            onClick={signOut}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground/50 hover:bg-destructive/15 hover:text-destructive transition-colors w-full ${collapsed ? "justify-center px-2" : ""}`}
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top header bar */}
        <header className="h-16 border-b border-border flex items-center px-4 md:px-6 bg-card/50 backdrop-blur-md sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 rounded-md hover:bg-muted transition-colors mr-3"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Search */}
          <div className="relative hidden md:flex items-center">
            <Search className="absolute left-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search pages..."
              className="pl-10 w-64 bg-muted/50 border-border/50 text-foreground placeholder:text-muted-foreground focus:bg-muted"
            />
            <kbd className="absolute right-3 text-[10px] text-muted-foreground bg-background px-1.5 py-0.5 rounded border border-border">⌘K</kbd>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggle}
              className="rounded-lg hover:bg-muted"
              title={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {mode === "dark" ? <Sun className="h-4 w-4 text-primary" /> : <Moon className="h-4 w-4 text-muted-foreground" />}
            </Button>

            {/* Keyboard shortcuts hint */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "?" }))}
              className="rounded-lg hover:bg-muted hidden sm:flex"
              title="Keyboard shortcuts (press ?)"
            >
              <Keyboard className="h-4 w-4 text-muted-foreground" />
            </Button>

            {/* Notifications */}
            <button className="p-2 rounded-lg hover:bg-muted transition-colors relative">
              <Bell className="h-5 w-5 text-muted-foreground" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-primary rounded-full" />
            </button>

            {/* Language */}
            <button className="p-2 rounded-lg hover:bg-muted transition-colors hidden sm:flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">English</span>
            </button>

            {/* View Site */}
            <a href="/" className="text-xs text-primary font-medium hover:underline hidden sm:block">
              View Site
            </a>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 pb-20 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* Onboarding Tour */}
      <AdminOnboardingTour />

      {/* Keyboard shortcuts help (toggled with `?`) */}
      <KeyboardShortcutsDialog />
    </div>
  );
};

const AdminLayout = () => (
  <AdminThemeProvider>
    <AdminLayoutInner />
  </AdminThemeProvider>
);

export default AdminLayout;
