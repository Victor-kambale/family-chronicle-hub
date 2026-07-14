import { Heart } from "lucide-react";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="bg-foreground py-16">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Heart className="h-5 w-5 text-primary" fill="hsl(var(--primary))" />
              <span className="font-display text-lg font-bold text-background">FamilyApp</span>
            </div>
            <p className="text-sm text-background/60">
              Connecting families, preserving legacies, and celebrating life's moments together.
            </p>
          </div>

          {[
            { title: "Platform", links: [{ label: "Features", to: "/#features" }, { label: "Pricing", to: "/#pricing" }, { label: "Videos", to: "/dashboard/videos" }] },
            { title: "Community", links: [{ label: "Events", to: "/dashboard/events" }, { label: "Timeline", to: "/dashboard/timeline" }, { label: "Sign in", to: "/auth" }] },
            { title: "Legal", links: [{ label: "Terms of Service", to: "/legal/terms" }, { label: "Privacy Policy", to: "/legal/privacy" }, { label: "Cookies", to: "/legal/cookies" }, { label: "DMCA", to: "/legal/dmca" }, { label: "Payout Terms", to: "/legal/payouts" }] },
          ].map((col) => (
            <div key={col.title}>
              <h4 className="font-display font-semibold text-background mb-4">{col.title}</h4>
              <ul className="space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="text-sm text-background/50 hover:text-background transition-colors">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-background/10 pt-8 text-center">
          <p className="text-sm text-background/40">© 2026 FamilyApp. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
