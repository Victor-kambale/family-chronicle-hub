import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

const tiers = [
  {
    name: "Free",
    price: "$0",
    desc: "Perfect for getting started",
    features: ["5 Family Members", "Basic Timeline", "Event Creation", "Community Forums", "1GB Storage"],
    cta: "Get Started",
    featured: false,
  },
  {
    name: "Family",
    price: "$9",
    period: "/month",
    desc: "Everything your family needs",
    features: ["Unlimited Members", "Rich Media Timeline", "Calendar Sync", "Private Messaging", "Video Publishing", "25GB Storage", "Analytics Dashboard"],
    cta: "Start Free Trial",
    featured: true,
  },
  {
    name: "Legacy",
    price: "$29",
    period: "/month",
    desc: "For large families & organizations",
    features: ["Everything in Family", "Family Tree Mapping", "Monetization Tools", "Admin Dashboard", "Priority Support", "100GB Storage", "Custom Branding"],
    cta: "Contact Us",
    featured: false,
  },
];

const PricingSection = () => {
  return (
    <section id="pricing" className="py-24 bg-card">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary mb-3">Pricing</p>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-foreground mb-4">
            Plans for Every Family
          </h2>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Start free and upgrade as your family grows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {tiers.map((tier, i) => (
            <motion.div
              key={tier.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className={`relative rounded-2xl p-8 border ${
                tier.featured
                  ? "border-primary shadow-warm bg-background scale-105"
                  : "border-border bg-background"
              }`}
            >
              {tier.featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full gradient-warm text-xs font-bold text-primary-foreground">
                  Most Popular
                </div>
              )}
              <h3 className="font-display text-2xl font-bold text-foreground">{tier.name}</h3>
              <p className="text-muted-foreground text-sm mt-1 mb-4">{tier.desc}</p>
              <div className="mb-6">
                <span className="text-4xl font-bold text-foreground">{tier.price}</span>
                {tier.period && <span className="text-muted-foreground">{tier.period}</span>}
              </div>
              <Link to="/dashboard">
                <Button
                  className="w-full mb-6"
                  variant={tier.featured ? "default" : "outline"}
                >
                  {tier.cta}
                </Button>
              </Link>
              <ul className="space-y-3">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="h-4 w-4 text-primary flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PricingSection;
