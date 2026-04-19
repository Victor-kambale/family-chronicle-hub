import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Users, Calendar, CreditCard, TrendingUp, ArrowUpRight, ArrowDownRight,
  AlertTriangle, Activity, Shield, DollarSign, Wallet, Globe
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import AdminActivityFeed from "@/components/admin/AdminActivityFeed";
import RefundSummaryWidget from "@/components/admin/RefundSummaryWidget";

const AdminOverview = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalEvents: 0,
    totalRevenue: 0,
    pendingBalance: 0,
    totalAdmins: 0,
    totalTransactions: 0,
    totalDeposits: 0,
    totalWithdrawals: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      const [profiles, events, transactions, withdrawals, admins] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("amount, status, type"),
        supabase.from("withdrawal_requests").select("amount, status"),
        supabase.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin"),
      ]);

      const allTxns = transactions.data ?? [];
      const allWithdrawals = withdrawals.data ?? [];

      setStats({
        totalUsers: profiles.count ?? 0,
        totalEvents: events.count ?? 0,
        totalRevenue: allTxns.filter(t => t.status === "completed").reduce((s, t) => s + Number(t.amount), 0),
        pendingBalance: allWithdrawals.filter(w => w.status === "pending").reduce((s, w) => s + Number(w.amount), 0),
        totalAdmins: admins.count ?? 0,
        totalTransactions: allTxns.length,
        totalDeposits: allTxns.filter(t => t.type === "deposit").reduce((s, t) => s + Number(t.amount), 0),
        totalWithdrawals: allWithdrawals.filter(w => w.status === "approved").reduce((s, w) => s + Number(w.amount), 0),
      });
    };
    fetchStats();
  }, []);

  const topCards = [
    { label: "Total Revenue", value: `$${stats.totalRevenue.toFixed(0)}`, icon: DollarSign, change: "12.5%", up: true },
    { label: "Total Customers", value: stats.totalUsers.toString(), icon: Users, change: "8.2%", up: true },
    { label: "Total Cards", value: stats.totalEvents.toString(), icon: CreditCard, change: "15.3%", up: true },
    { label: "Pending Balance", value: `$${stats.pendingBalance.toFixed(0)}`, icon: Wallet, change: "3.1%", up: false },
  ];

  const bottomCards = [
    { label: "Transactions", value: stats.totalTransactions.toString(), icon: TrendingUp, change: "22.4%", up: true },
    { label: "Total Deposits", value: `$${stats.totalDeposits.toFixed(0)}`, icon: ArrowUpRight, change: "18.7%", up: true },
    { label: "Total Withdrawals", value: `$${stats.totalWithdrawals.toFixed(0)}`, icon: ArrowDownRight, change: "5.2%", up: false },
    { label: "Memberships", value: stats.totalAdmins.toString(), icon: Globe, change: "32.1%", up: true },
  ];

  // Mock chart data
  const revenueData = [
    { day: "Mon", value: 4000 }, { day: "Tue", value: 3000 }, { day: "Wed", value: 5000 },
    { day: "Thu", value: 4500 }, { day: "Fri", value: 6000 }, { day: "Sat", value: 5500 }, { day: "Sun", value: 7000 },
  ];

  const pieData = [
    { name: "Visa", value: 40, color: "hsl(45, 100%, 51%)" },
    { name: "MasterCard", value: 30, color: "hsl(210, 100%, 56%)" },
    { name: "PayPal", value: 20, color: "hsl(142, 71%, 45%)" },
    { name: "Other", value: 10, color: "hsl(0, 0%, 40%)" },
  ];

  const StatCard = ({ card, i }: { card: typeof topCards[0]; i: number }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.05 }}
      className="p-5 rounded-xl bg-card border border-border hover:border-primary/20 transition-all duration-300 group"
    >
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-muted-foreground">{card.label}</p>
        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
          <card.icon className="h-5 w-5 text-primary" />
        </div>
      </div>
      <p className="text-3xl font-bold text-foreground tracking-tight">{card.value}</p>
      <div className="flex items-center gap-1 mt-2">
        {card.up ? (
          <ArrowUpRight className="h-3.5 w-3.5 text-[hsl(142,71%,45%)]" />
        ) : (
          <ArrowDownRight className="h-3.5 w-3.5 text-destructive" />
        )}
        <span className={`text-xs font-medium ${card.up ? "text-[hsl(142,71%,45%)]" : "text-destructive"}`}>
          {card.change}
        </span>
        <span className="text-xs text-muted-foreground">vs last week</span>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-6">
      {/* Top stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {topCards.map((card, i) => (
          <StatCard key={card.label} card={card} i={i} />
        ))}
      </div>

      {/* Bottom stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {bottomCards.map((card, i) => (
          <StatCard key={card.label} card={card} i={i + 4} />
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-xl border border-border bg-card p-6"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-display text-lg font-semibold text-foreground">Revenue Overview</h3>
            <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">Last 7 days</span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="goldGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(45, 100%, 51%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(45, 100%, 51%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 20%, 18%)" />
              <XAxis dataKey="day" stroke="hsl(220, 15%, 55%)" fontSize={12} />
              <YAxis stroke="hsl(220, 15%, 55%)" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(222, 41%, 10%)",
                  border: "1px solid hsl(222, 20%, 18%)",
                  borderRadius: "8px",
                  color: "hsl(48, 100%, 96%)",
                }}
              />
              <Area type="monotone" dataKey="value" stroke="hsl(45, 100%, 51%)" fill="url(#goldGradient)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Card Types Distribution */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="rounded-xl border border-border bg-card p-6"
        >
          <h3 className="font-display text-lg font-semibold text-foreground mb-6">Card Types Distribution</h3>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(222, 41%, 10%)",
                    border: "1px solid hsl(222, 20%, 18%)",
                    borderRadius: "8px",
                    color: "hsl(48, 100%, 96%)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-4 justify-center mt-4">
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                <span className="text-muted-foreground">{d.name}</span>
                <span className="text-foreground font-medium">{d.value}%</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Refund Summary + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RefundSummaryWidget />
        <AdminActivityFeed />
      </div>
    </div>
  );
};

export default AdminOverview;
