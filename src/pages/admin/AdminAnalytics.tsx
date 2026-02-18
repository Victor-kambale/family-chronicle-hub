import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Users, Calendar, CreditCard, TrendingUp, ArrowUpRight, Activity } from "lucide-react";

const AdminAnalytics = () => {
  const [data, setData] = useState({ users: 0, events: 0, revenue: 0, transactions: 0, pending: 0, completed: 0 });

  useEffect(() => {
    const fetch = async () => {
      const [profiles, events, txns] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("amount, status"),
      ]);
      const allTxns = txns.data ?? [];
      setData({
        users: profiles.count ?? 0,
        events: events.count ?? 0,
        revenue: allTxns.filter((t) => t.status === "completed").reduce((s, t) => s + Number(t.amount), 0),
        transactions: allTxns.length,
        pending: allTxns.filter((t) => t.status === "pending").length,
        completed: allTxns.filter((t) => t.status === "completed").length,
      });
    };
    fetch();
  }, []);

  const metrics = [
    { label: "Total Users", value: data.users, icon: Users, description: "Registered accounts" },
    { label: "Total Events", value: data.events, icon: Calendar, description: "Created events" },
    { label: "Total Revenue", value: `$${data.revenue.toFixed(2)}`, icon: CreditCard, description: "Completed payments" },
    { label: "Total Transactions", value: data.transactions, icon: TrendingUp, description: "All transactions" },
    { label: "Pending", value: data.pending, icon: Activity, description: "Awaiting processing" },
    { label: "Completed", value: data.completed, icon: ArrowUpRight, description: "Successfully processed" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Analytics</h1>
        <p className="text-muted-foreground mt-1">Platform-wide analytics and revenue reports.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="p-5 rounded-xl bg-card border border-border hover:shadow-elevated hover:border-primary/20 transition-all duration-300 group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-11 h-11 rounded-xl gradient-warm flex items-center justify-center shadow-warm">
                <m.icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-3xl font-bold text-foreground tracking-tight">{m.value}</p>
            <p className="text-sm text-muted-foreground">{m.label}</p>
            <p className="text-xs text-muted-foreground/60 mt-1">{m.description}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default AdminAnalytics;
