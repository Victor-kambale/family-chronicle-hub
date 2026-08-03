import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const tiers = [
  {
    name: "Free",
    price: "$0",
    desc: "Perfect for getting started",
    features: [
      "Member profiles & directory",
      "Timeline posts",
      "Create events with RSVP",
      "Private messaging",
      "1 GB media storage",
    ],
    cta: "Create free account",
    amount: null as number | null,
    featured: false,
  },
  {
    name: "Family",
    price: "$9",
    period: "/month",
    desc: "Everything your family needs",
    features: [
      "Unlimited members",
      "Video publishing & likes/comments",
      "Creator earnings per view",
      "Analytics dashboard",
      "25 GB media storage",
    ],
    cta: "Subscribe — $9",
    amount: 9,
    featured: true,
  },
  {
    name: "Legacy",
    price: "$29",
    period: "/month",
    desc: "For large families & organisations",
    features: [
      "Everything in Family",
      "Withdrawals & payout management",
      "Admin dashboard & audit log",
      "Priority support",
      "100 GB media storage",
    ],
    cta: "Subscribe — $29",
    amount: 29,
    featured: false,
  },
];

const PricingSection = () => {
  const { user } = useAuth();

  const hrefFor = (amount: number | null, name: string) => {
    if (amount === null) return user ? "/dashboard" : "/auth";
    if (!user) return "/auth";
    return `/checkout?type=subscription&amount=${amount}&title=${encodeURIComponent(`${name} plan`)}`;
  };

  return (
    <section id="pricing" className="py-16 sm:py-24 bg-card">
      <div className="container mx-auto px-4">
        <div className="text-center mb-10 sm:mb-16">
          <p className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-primary mb-3">Pricing</p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-4">
            Plans for Every Family
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg max-w-xl mx-auto">
            Start free and upgrade as your family grows. Paid plans check out through our secure payment page.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-8 max-w-5xl mx-auto">
          {tiers.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className={`relative rounded-2xl p-6 sm:p-8 border ${
                tier.featured
                  ? "border-primary shadow-warm bg-background md:scale-105"
                  : "border-border bg-background"
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full gradient-warm text-xs font-bold text-primary-foreground whitespace-nowrap">
                  Most Popular
                </div>
              )}
              <h3 className="font-display text-xl sm:text-2xl font-bold text-foreground">{tier.name}</h3>
              <p className="text-muted-foreground text-sm mt-1 mb-4">{tier.desc}</p>
              <div className="mb-6">
                <span className="text-3xl sm:text-4xl font-bold text-foreground">{tier.price}</span>
                {tier.period && <span className="text-muted-foreground">{tier.period}</span>}
              </div>
              <Link to={hrefFor(tier.amount, tier.name)} className="block">
                <Button
                  className="w-full mb-6"
                  variant={tier.featured ? "default" : "outline"}
                >
                  {tier.cta}
                </Button>
              </Link>
              <ul className="space-y-3">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[13px] sm:text-sm text-muted-foreground">
                    <Check className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        <p className="text-center text-xs text-muted-foreground mt-8 max-w-xl mx-auto">
          Storage limits are shown as plan allowances; quota enforcement is rolling out next. See our{" "}
          <Link to="/legal/terms" className="underline hover:text-foreground">Terms</Link> and{" "}
          <Link to="/legal/payouts" className="underline hover:text-foreground">Payout policy</Link>.
        </p>
      </div>
    </section>
  );
};

export default PricingSection;
