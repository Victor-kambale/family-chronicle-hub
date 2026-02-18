import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Users, Calendar, CreditCard, TrendingUp, ArrowUpRight, AlertTriangle, Activity, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

const AdminOverview = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalEvents: 0,
    totalRevenue: 0,
    pendingWithdrawals: 0,
    totalAdmins: 0,
    totalTransactions: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const [profiles, events, transactions, withdrawals, admins] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("amount, status"),
        supabase.from("withdrawal_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin"),
      ]);

      setStats({
        totalUsers: profiles.count ?? 0,
        totalEvents: events.count ?? 0,
        totalRevenue: transactions.data?.filter(t => t.status === "completed").reduce((sum, t) => sum + Number(t.amount), 0) ?? 0,
        pendingWithdrawals: withdrawals.count ?? 0,
        totalAdmins: admins.count ?? 0,
        totalTransactions: transactions.data?.length ?? 0,
      });
    };
    fetchStats();
  }, []);

  const cards = [
    { label: "Total Users", value: stats.totalUsers, icon: Users, gradient: "from-primary to-accent" },
    { label: "Total Events", value: stats.totalEvents, icon: Calendar, gradient: "from-primary to-accent" },
    { label: "Revenue", value: `$${stats.totalRevenue.toFixed(2)}`, icon: CreditCard, gradient: "from-primary to-accent" },
    { label: "Pending Withdrawals", value: stats.pendingWithdrawals, icon: AlertTriangle, gradient: "from-destructive to-accent" },
    { label: "Admins", value: stats.totalAdmins, icon: Shield, gradient: "from-primary to-accent" },
    { label: "Transactions", value: stats.totalTransactions, icon: Activity, gradient: "from-primary to-accent" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-3xl font-bold text-foreground"
        >
          Welcome back, Admin
        </motion.h1>
        <p className="text-muted-foreground mt-1">
          Platform overview • Logged in as <span className="text-primary font-medium">{user?.email}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="group p-5 rounded-xl bg-card border border-border hover:shadow-elevated hover:border-primary/20 transition-all duration-300"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${card.gradient} flex items-center justify-center shadow-warm`}>
                <card.icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-3xl font-bold text-foreground tracking-tight">{card.value}</p>
            <p className="text-sm text-muted-foreground mt-1">{card.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="rounded-xl border border-border bg-card p-6"
      >
        <h3 className="font-display text-lg font-semibold text-foreground mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Manage Users", href: "/admin/users", icon: Users },
            { label: "View Events", href: "/admin/events", icon: Calendar },
            { label: "Transactions", href: "/admin/transactions", icon: CreditCard },
            { label: "Withdrawals", href: "/admin/withdrawals", icon: AlertTriangle },
          ].map((action) => (
            <a
              key={action.label}
              href={action.href}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 transition-all text-center group"
            >
              <action.icon className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
              <span className="text-sm font-medium text-foreground">{action.label}</span>
            </a>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default AdminOverview;
