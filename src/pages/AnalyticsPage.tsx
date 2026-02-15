import { motion } from "framer-motion";
import { BarChart3, TrendingUp, Users, Eye, DollarSign } from "lucide-react";

const metrics = [
  { label: "Total Revenue", value: "$1,240", change: "+22%", icon: DollarSign },
  { label: "Active Users", value: "156", change: "+8%", icon: Users },
  { label: "Content Views", value: "12.4K", change: "+34%", icon: Eye },
  { label: "Engagement Rate", value: "68%", change: "+5%", icon: TrendingUp },
];

const AnalyticsPage = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Analytics</h1>
        <p className="text-muted-foreground mt-1">Track engagement, growth, and revenue.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="p-5 rounded-xl bg-card border border-border"
          >
            <div className="flex items-center justify-between mb-3">
              <m.icon className="h-5 w-5 text-primary" />
              <span className="text-xs font-semibold text-primary">{m.change}</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{m.value}</p>
            <p className="text-sm text-muted-foreground">{m.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="rounded-xl bg-card border border-border p-8 flex items-center justify-center min-h-[300px]">
        <div className="text-center text-muted-foreground">
          <BarChart3 className="h-12 w-12 mx-auto mb-3 opacity-40" />
          <p className="font-display text-lg font-semibold">Charts Coming Soon</p>
          <p className="text-sm">Connect your backend to see real-time analytics.</p>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
