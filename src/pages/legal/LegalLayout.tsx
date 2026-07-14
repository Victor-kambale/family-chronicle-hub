import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowLeft, Scale } from "lucide-react";

const pages = [
  { to: "/legal/terms", label: "Terms of Service" },
  { to: "/legal/privacy", label: "Privacy Policy" },
  { to: "/legal/cookies", label: "Cookies" },
  { to: "/legal/dmca", label: "DMCA" },
  { to: "/legal/payouts", label: "Payout Terms" },
];

const LegalLayout = () => {
  const loc = useLocation();
  return (
    <div className="min-h-screen bg-aurora-warm">
      <div className="absolute inset-0 bg-grid-soft opacity-20 pointer-events-none" />
      <div className="relative container mx-auto px-4 py-10 max-w-5xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>
        <div className="flex items-center gap-3 mb-8">
          <div className="p-2 rounded-lg bg-primary/10"><Scale className="h-5 w-5 text-primary" /></div>
          <h1 className="font-display text-3xl font-bold">Legal Center</h1>
        </div>
        <div className="grid md:grid-cols-[220px_1fr] gap-8">
          <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
            {pages.map((p) => (
              <Link
                key={p.to}
                to={p.to}
                className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                  loc.pathname === p.to
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </Link>
            ))}
          </nav>
          <article className="prose prose-slate dark:prose-invert max-w-none bg-card/70 backdrop-blur rounded-xl border border-border p-6 md:p-10 shadow-sm">
            <Outlet />
          </article>
        </div>
      </div>
    </div>
  );
};

export default LegalLayout;
