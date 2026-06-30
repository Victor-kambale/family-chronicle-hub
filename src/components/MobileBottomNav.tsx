import { NavLink } from "react-router-dom";
import { LayoutDashboard, Calendar, Video, BookOpen, BarChart3 } from "lucide-react";

const items = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Home", end: true },
  { to: "/dashboard/timeline", icon: BookOpen, label: "Timeline" },
  { to: "/dashboard/videos", icon: Video, label: "Videos" },
  { to: "/dashboard/events", icon: Calendar, label: "Events" },
  { to: "/dashboard/analytics", icon: BarChart3, label: "Stats" },
];

const MobileBottomNav = () => {
  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-background/95 backdrop-blur-lg border-t border-border"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary mobile navigation"
    >
      <ul className="grid grid-cols-5">
        {items.map((it) => (
          <li key={it.to}>
            <NavLink
              to={it.to}
              end={it.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`flex items-center justify-center h-9 w-12 rounded-2xl transition-all ${
                      isActive ? "bg-primary/15 scale-105" : ""
                    }`}
                  >
                    <it.icon className="h-5 w-5" />
                  </div>
                  <span className="leading-none">{it.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default MobileBottomNav;
