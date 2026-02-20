import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronRight, ChevronLeft, Sparkles, LayoutDashboard, Users, CreditCard, Shield, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

const steps = [
  {
    icon: Sparkles,
    title: "Welcome to FYATU Admin",
    description: "This is your powerful command center. Let's take a quick tour of the key features available to you.",
    highlight: "Get started in under 2 minutes",
  },
  {
    icon: LayoutDashboard,
    title: "Dashboard Overview",
    description: "View real-time metrics including revenue, total users, transactions, and pending balances. Charts show weekly trends at a glance.",
    highlight: "8 key metric cards + live charts",
  },
  {
    icon: Users,
    title: "User Management",
    description: "Search, filter, and manage all platform users. Grant or revoke admin/moderator roles, view activity history, and monitor signups.",
    highlight: "Role-based access control",
  },
  {
    icon: CreditCard,
    title: "Payment Methods",
    description: "Configure multiple payment gateways including Stripe, PayPal, QR codes (WeChat, Alipay, UnionPay, Cash App), and Mobile Money. Upload and manage QR codes.",
    highlight: "Multi-gateway support",
  },
  {
    icon: Shield,
    title: "Security & Activity",
    description: "Monitor real-time activity feed showing role changes, user actions, and suspicious activity. All actions are logged and auditable.",
    highlight: "Real-time monitoring",
  },
  {
    icon: BarChart3,
    title: "Analytics & Reports",
    description: "Deep analytics on revenue, user growth, transaction volumes, and platform health. Export reports and track KPIs over time.",
    highlight: "Data-driven decisions",
  },
];

const TOUR_STORAGE_KEY = "fyatu_admin_tour_completed";

const AdminOnboardingTour = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const completed = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!completed) {
      const timer = setTimeout(() => setIsOpen(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleComplete = () => {
    localStorage.setItem(TOUR_STORAGE_KEY, "true");
    setIsOpen(false);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  if (!isOpen) return null;

  const step = steps[currentStep];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="w-full max-w-lg rounded-2xl bg-card border border-border overflow-hidden"
        >
          {/* Header with gradient */}
          <div className="relative p-8 pb-6 bg-gradient-to-br from-primary/20 via-card to-card">
            <button
              onClick={handleComplete}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-muted/50 transition-colors"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/20 flex items-center justify-center mb-4">
              <step.icon className="h-7 w-7 text-primary" />
            </div>

            <h2 className="font-display text-2xl font-bold text-foreground mb-2">{step.title}</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">{step.description}</p>

            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-medium text-primary">{step.highlight}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 pt-4 flex items-center justify-between border-t border-border">
            {/* Progress dots */}
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentStep(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === currentStep ? "w-6 bg-primary" : i < currentStep ? "w-1.5 bg-primary/40" : "w-1.5 bg-muted"
                  }`}
                />
              ))}
            </div>

            <div className="flex gap-2">
              {currentStep > 0 && (
                <Button variant="ghost" size="sm" onClick={handlePrev}>
                  <ChevronLeft className="h-4 w-4 mr-1" /> Back
                </Button>
              )}
              <Button size="sm" onClick={handleNext}>
                {currentStep === steps.length - 1 ? "Get Started" : "Next"}
                {currentStep < steps.length - 1 && <ChevronRight className="h-4 w-4 ml-1" />}
              </Button>
            </div>
          </div>

          {/* Step counter */}
          <div className="px-6 pb-4">
            <p className="text-xs text-muted-foreground text-center">
              Step {currentStep + 1} of {steps.length}
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default AdminOnboardingTour;
