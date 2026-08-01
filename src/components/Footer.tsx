import { Heart, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const Footer = () => {
  const { user, isAdmin } = useAuth();
  const authed = !!user;

  const columns = [
    {
      title: "Platform",
      links: [
        { label: "Features", to: "/#features" },
        { label: "Pricing", to: "/#pricing" },
        { label: "Videos & Blog", to: authed ? "/dashboard/videos" : "/auth" },
        { label: "Family Tree", to: authed ? "/dashboard/family" : "/auth" },
        ...(isAdmin ? [{ label: "Admin panel", to: "/admin" }] : []),
      ],
    },
    {
      title: "Community",
      links: [
        { label: "Events", to: authed ? "/dashboard/events" : "/auth" },
        { label: "Timeline", to: authed ? "/dashboard/timeline" : "/auth" },
        { label: "Members", to: authed ? "/dashboard/members" : "/auth" },
        { label: "Messages", to: authed ? "/dashboard/messages" : "/auth" },
        { label: authed ? "My dashboard" : "Sign in / Sign up", to: authed ? "/dashboard" : "/auth" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Terms of Service", to: "/legal/terms" },
        { label: "Privacy Policy", to: "/legal/privacy" },
        { label: "Cookies", to: "/legal/cookies" },
        { label: "DMCA", to: "/legal/dmca" },
        { label: "Payout Terms", to: "/legal/payouts" },
      ],
    },
  ];

  return (
    <footer className="bg-foreground py-12 sm:py-16">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10 sm:mb-12">
          <div className="col-span-2 md:col-span-1">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <Heart className="h-5 w-5 text-primary" fill="hsl(var(--primary))" />
              <span className="font-display text-lg font-bold text-background">FamilyApp</span>
            </Link>
            <p className="text-sm text-background/60">
              Connecting families, preserving legacies, and celebrating life's moments together.
            </p>
            <a
              href="mailto:support@familyapp.com"
              className="mt-4 inline-flex items-center gap-2 text-sm text-background/60 hover:text-background transition-colors"
            >
              <Mail className="h-4 w-4" /> support@familyapp.com
            </a>
          </div>

          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h4 className="font-display font-semibold text-background mb-4">{col.title}</h4>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-background/50 hover:text-background transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-background/10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-background/40">© 2026 FamilyApp. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/legal/terms" className="text-xs text-background/40 hover:text-background">Terms</Link>
            <Link to="/legal/privacy" className="text-xs text-background/40 hover:text-background">Privacy</Link>
            <Link to="/legal/cookies" className="text-xs text-background/40 hover:text-background">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
