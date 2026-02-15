import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, Calendar, CreditCard, TrendingUp, ArrowUpRight, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const AdminOverview = () => {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalEvents: 0,
    totalRevenue: 0,
    pendingWithdrawals: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const [profiles, events, transactions, withdrawals] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("amount").eq("status", "completed"),
        supabase.from("withdrawal_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);

      setStats({
        totalUsers: profiles.count ?? 0,
        totalEvents: events.count ?? 0,
        totalRevenue: transactions.data?.reduce((sum, t) => sum + Number(t.amount), 0) ?? 0,
        pendingWithdrawals: withdrawals.count ?? 0,
      });
    };
    fetchStats();
  }, []);

  const cards = [
    { label: "Total Users", value: stats.totalUsers, icon: Users, color: "text-primary" },
    { label: "Total Events", value: stats.totalEvents, icon: Calendar, color: "text-primary" },
    { label: "Revenue", value: `$${stats.totalRevenue.toFixed(2)}`, icon: CreditCard, color: "text-primary" },
    { label: "Pending Withdrawals", value: stats.pendingWithdrawals, icon: AlertTriangle, color: "text-destructive" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Admin Overview</h1>
        <p className="text-muted-foreground mt-1">Platform-wide statistics and management.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="p-5 rounded-xl bg-card border border-border hover:shadow-elevated transition-shadow"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-lg gradient-warm flex items-center justify-center">
                <card.icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <ArrowUpRight className={`h-4 w-4 ${card.color}`} />
            </div>
            <p className="text-2xl font-bold text-foreground">{card.value}</p>
            <p className="text-sm text-muted-foreground">{card.label}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default AdminOverview;
