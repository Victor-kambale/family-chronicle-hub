import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Heart, Menu, X, LogOut, Shield, Sparkles, BookOpen, Calendar,
  Video, MessageCircle, CreditCard, BarChart3, TreePine, Tag,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

const quickLinks = [
  { to: "/dashboard/timeline", icon: BookOpen, label: "Timeline" },
  { to: "/dashboard/events", icon: Calendar, label: "Events" },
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

      {open && (
        <div className="md:hidden bg-background border-b border-border px-4 pb-4 space-y-3">
          <a href="#features" className="block text-sm text-muted-foreground">Features</a>
          <a href="#stories" className="block text-sm text-muted-foreground">Stories</a>
          <a href="#pricing" className="block text-sm text-muted-foreground">Pricing</a>
          {!loading && !user && <Link to="/auth"><Button variant="outline" className="w-full" size="sm">Sign In</Button></Link>}
          {!loading && user && (
            <Button variant="ghost" className="w-full" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-1" /> Sign out
            </Button>
          )}
          {!loading && <Link to={ctaHref}><Button className="w-full" size="sm">{ctaLabel}</Button></Link>}
          {!loading && user && isAdmin && (
            <Link to="/admin"><Button variant="secondary" className="w-full" size="sm"><Shield className="h-4 w-4 mr-1" /> Admin</Button></Link>
          )}
        </div>
      )}
    </nav>
  );
};

export default LandingNav;
