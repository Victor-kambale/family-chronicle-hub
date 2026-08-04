import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard, Users, Calendar, BookOpen, Video,
  MessageCircle, CreditCard, BarChart3, TreePine, Settings,
  Heart, ChevronLeft, Menu, Activity, MessagesSquare
} from "lucide-react";
import { useState } from "react";
import MobileBottomNav from "./MobileBottomNav";
import { useAuth } from "@/hooks/useAuth";
import NotificationsBell from "./social/NotificationsBell";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/dashboard/timeline", icon: BookOpen, label: "Timeline" },
  { to: "/dashboard/events", icon: Calendar, label: "Events" },
  { to: "/dashboard/forum", icon: MessagesSquare, label: "Discussions" },
  { to: "/dashboard/family", icon: TreePine, label: "Family Tree" },
  { to: "/dashboard/videos", icon: Video, label: "Videos & Blog" },
  { to: "/dashboard/messages", icon: MessageCircle, label: "Messages" },
  { to: "/dashboard/activity", icon: Activity, label: "Activity" },
  { to: "/dashboard/members", icon: Users, label: "Members" },
  { to: "/dashboard/payments", icon: CreditCard, label: "Payments" },
  { to: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/dashboard/settings", icon: Settings, label: "Settings" },
];


const AppLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Member";
  const initials = (displayName as string).slice(0, 2).toUpperCase();

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-foreground/40 z-40 md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:relative z-50 h-full bg-sidebar text-sidebar-foreground transition-all duration-300 flex flex-col ${
          collapsed ? "w-16" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="flex items-center justify-between h-16 px-4 border-b border-sidebar-border">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-sidebar-primary" fill="hsl(var(--sidebar-primary))" />
              <span className="font-display text-lg font-bold">FamilyApp</span>
            </div>
          )}
          <button
            onClick={() => { setCollapsed(!collapsed); setMobileOpen(false); }}
            className="p-1.5 rounded-md hover:bg-sidebar-accent transition-colors text-sidebar-foreground"
          >
            <ChevronLeft className={`h-4 w-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
          </button>
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/dashboard"}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                } ${collapsed ? "justify-center" : ""}`
              }
            >
              <item.icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className={`flex items-center gap-3 ${collapsed ? "justify-center" : ""}`}>
            <div className="w-8 h-8 rounded-full gradient-warm flex items-center justify-center text-xs font-bold text-primary-foreground">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{displayName}</p>
                <p className="text-xs text-sidebar-foreground/50 truncate">{user?.email}</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border flex items-center px-4 bg-background">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 rounded-md hover:bg-muted transition-colors mr-3"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex-1" />
          <NotificationsBell />
        </header>
        <main className="relative flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 pb-24 md:pb-6 bg-aurora-warm">
          <div className="absolute inset-0 bg-grid-soft opacity-25 pointer-events-none" />
          <div className="relative z-10">
            <Outlet />
          </div>
        </main>

      </div>
      <MobileBottomNav />
    </div>
  );
};

export default AppLayout;
