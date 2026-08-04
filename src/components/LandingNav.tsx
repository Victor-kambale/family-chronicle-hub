import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Heart, Menu, X, LogOut, Shield, Sparkles, BookOpen, Calendar,
  Video, MessageCircle, CreditCard, BarChart3, TreePine, Tag, MessagesSquare,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

const quickLinks = [
  { to: "/dashboard/timeline", icon: BookOpen, label: "Timeline" },
  { to: "/dashboard/events", icon: Calendar, label: "Events" },
  { to: "/dashboard/forum", icon: MessagesSquare, label: "Discussions" },
  { to: "/dashboard/videos", icon: Video, label: "Videos" },
  { to: "/dashboard/family", icon: TreePine, label: "Family Tree" },
  { to: "/dashboard/messages", icon: MessageCircle, label: "Messages" },
  { to: "/dashboard/payments", icon: CreditCard, label: "Payments" },
  { to: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/legal/terms", icon: Tag, label: "Legal" },
];


const LandingNav = () => {
  const [open, setOpen] = useState(false);
  const { user, isAdmin, loading, signOut } = useAuth();
  const navigate = useNavigate();

  const ctaHref = user ? "/dashboard" : "/auth";
  const ctaLabel = user ? "Open dashboard" : "Get Started";

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const handleSignOut = async () => {
    setOpen(false);
    await signOut();
    navigate("/", { replace: true });
  };


  return (
    <>
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">

      <div className="container mx-auto flex items-center justify-between h-16 px-4">
        <Link to="/" className="flex items-center gap-2">
          <Heart className="h-6 w-6 text-primary" fill="hsl(var(--primary))" />
          <span className="font-display text-xl font-bold text-foreground">FamilyApp</span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <a href="#features" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Features</a>
          <a href="#stories" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Stories</a>
          <a href="#pricing" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">Pricing</a>

          {/* Hide CTAs while session is resolving to prevent flash of wrong state */}
          {!loading && (
            <>
              {!user && (
                <Link to="/auth">
                  <Button variant="outline" size="sm">Sign In</Button>
                </Link>
              )}
              {user && (
                <Button variant="ghost" size="sm" onClick={handleSignOut} aria-label="Sign out">
                  <LogOut className="h-4 w-4 mr-1" /> Sign out
                </Button>
              )}
              <Link to={ctaHref}>
                <Button size="sm">{ctaLabel}</Button>
              </Link>
              {user && isAdmin && (
                <Link to="/admin">
                  <Button size="sm" variant="secondary" aria-label="Admin panel">
                    <Shield className="h-4 w-4 mr-1" /> Admin
                  </Button>
                </Link>
              )}
            </>
          )}
        </div>

        <button className="md:hidden text-foreground" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
    </nav>

      {/* Left slide-in drawer */}

      <div
        aria-hidden={!open}
        onClick={() => setOpen(false)}
        className={`md:hidden fixed inset-0 top-16 z-40 bg-foreground/40 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      <aside
        role="dialog"
        aria-label="Main menu"
        aria-hidden={!open}
        className={`md:hidden fixed left-0 top-16 bottom-0 z-[60] w-[86%] max-w-xs bg-card border-r border-border shadow-2xl overflow-y-auto transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 space-y-5">
          <div className="grid grid-cols-3 gap-2">
            {[
              { href: "#features", label: "Features" },
              { href: "#stories", label: "Stories" },
              { href: "#pricing", label: "Pricing" },
            ].map((s) => (
              <a
                key={s.href}
                href={s.href}
                onClick={() => setOpen(false)}
                className="text-center text-xs font-medium py-2 rounded-lg border border-border bg-background/60 text-muted-foreground hover:text-foreground hover:border-primary/50 transition-colors"
              >
                {s.label}
              </a>
            ))}
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 mb-2 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Explore
            </p>
            <div className="grid grid-cols-2 gap-2">
              {quickLinks.map((l, i) => (
                <Link
                  key={l.to}
                  to={user ? l.to : "/auth"}
                  onClick={() => setOpen(false)}
                  style={{ transitionDelay: open ? `${i * 30}ms` : "0ms" }}
                  className={`flex flex-col gap-1.5 p-3 rounded-xl border border-border bg-background/60 hover:bg-accent hover:border-primary/50 active:scale-95 transition-all duration-300 ${
                    open ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-3"
                  }`}
                >
                  <l.icon className="h-4 w-4 text-primary" />
                  <span className="text-xs font-medium text-foreground">{l.label}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {!loading && !user && (
              <Link to="/auth" onClick={() => setOpen(false)}>
                <Button variant="outline" className="w-full" size="sm">Sign In</Button>
              </Link>
            )}
            {!loading && (
              <Link to={ctaHref} onClick={() => setOpen(false)}>
                <Button className="w-full" size="sm">{ctaLabel}</Button>
              </Link>
            )}
            {!loading && user && isAdmin && (
              <Link to="/admin" onClick={() => setOpen(false)}>
                <Button variant="secondary" className="w-full" size="sm">
                  <Shield className="h-4 w-4 mr-1" /> Admin
                </Button>
              </Link>
            )}
            {!loading && user && (
              <Button variant="ghost" className="w-full" size="sm" onClick={handleSignOut}>
                <LogOut className="h-4 w-4 mr-1" /> Sign out
              </Button>
            )}
          </div>
        </div>
      </aside>
    </>

  );
};

export default LandingNav;
