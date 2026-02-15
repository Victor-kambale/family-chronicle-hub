import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Users, Calendar, CreditCard, TrendingUp } from "lucide-react";

const AdminAnalytics = () => {
  const [data, setData] = useState({ users: 0, events: 0, revenue: 0, transactions: 0 });

  useEffect(() => {
    const fetch = async () => {
      const [profiles, events, txns] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("amount, status"),
      ]);
      setData({
        users: profiles.count ?? 0,
        events: events.count ?? 0,
        revenue: txns.data?.filter((t) => t.status === "completed").reduce((s, t) => s + Number(t.amount), 0) ?? 0,
        transactions: txns.data?.length ?? 0,
      });
    };
    fetch();
  }, []);

  const metrics = [
    { label: "Total Users", value: data.users, icon: Users },
    { label: "Total Events", value: data.events, icon: Calendar },
    { label: "Total Revenue", value: `$${data.revenue.toFixed(2)}`, icon: CreditCard },
    { label: "Total Transactions", value: data.transactions, icon: TrendingUp },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Analytics</h1>
        <p className="text-muted-foreground mt-1">Platform-wide analytics and revenue reports.</p>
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
            <div className="w-10 h-10 rounded-lg gradient-warm flex items-center justify-center mb-3">
              <m.icon className="h-5 w-5 text-primary-foreground" />
            </div>
            <p className="text-2xl font-bold text-foreground">{m.value}</p>
            <p className="text-sm text-muted-foreground">{m.label}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default AdminAnalytics;
