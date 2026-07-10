import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Users, Calendar, CreditCard, TrendingUp, ArrowUpRight, Activity } from "lucide-react";
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLORS = ["hsl(142,71%,45%)", "hsl(217,91%,60%)", "hsl(38,92%,50%)", "hsl(0,84%,60%)", "hsl(280,65%,60%)", "hsl(180,60%,45%)", "hsl(45,93%,47%)"];

const AdminAnalytics = () => {
  const [data, setData] = useState({ users: 0, events: 0, revenue: 0, transactions: 0, pending: 0, completed: 0, visitors: 0, uniqueVisitors: 0 });
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [methodData, setMethodData] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [trafficData, setTrafficData] = useState<any[]>([]);
  const [topPages, setTopPages] = useState<{ path: string; count: number }[]>([]);

  useEffect(() => {
    const fetchAll = async () => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const [profiles, events, txns, views] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("events").select("id", { count: "exact", head: true }),
        supabase.from("transactions").select("*"),
        (supabase as any).from("page_views").select("path,session_id,created_at").gte("created_at", since).limit(5000),
      ]);
      const allTxns = txns.data ?? [];
      const completedTxns = allTxns.filter((t) => t.status === "completed");
      const pageViews = (views.data as { path: string; session_id: string | null; created_at: string }[]) ?? [];
      const uniqueSessions = new Set(pageViews.map(v => v.session_id).filter(Boolean));

      setData({
        users: profiles.count ?? 0,
        events: events.count ?? 0,
        revenue: completedTxns.reduce((s, t) => s + Number(t.amount), 0),
        transactions: allTxns.length,
        pending: allTxns.filter((t) => t.status === "pending" || t.status === "pending_verification").length,
        completed: completedTxns.length,
        visitors: pageViews.length,
        uniqueVisitors: uniqueSessions.size,
      });

      // Daily maps (last 30 days)
      const dailyMap: Record<string, { date: string; volume: number; revenue: number; count: number }> = {};
      const trafficMap: Record<string, { date: string; views: number; visitors: Set<string> }> = {};
      const now = new Date();
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        dailyMap[key] = { date: key, volume: 0, revenue: 0, count: 0 };
        trafficMap[key] = { date: key, views: 0, visitors: new Set() };
      }
      allTxns.forEach((t) => {
        const key = new Date(t.created_at).toISOString().slice(0, 10);
        if (dailyMap[key]) {
          dailyMap[key].count += 1;
          dailyMap[key].volume += Number(t.amount);
          if (t.status === "completed") dailyMap[key].revenue += Number(t.amount);
        }
      });
      pageViews.forEach((v) => {
        const key = new Date(v.created_at).toISOString().slice(0, 10);
        if (trafficMap[key]) {
          trafficMap[key].views += 1;
          if (v.session_id) trafficMap[key].visitors.add(v.session_id);
        }
      });
      const daily = Object.values(dailyMap).map(d => ({
        ...d,
        label: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      }));
      setDailyData(daily);
      setTrafficData(Object.values(trafficMap).map(t => ({
        label: new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        views: t.views,
        visitors: t.visitors.size,
      })));

      // Top pages
      const pageMap: Record<string, number> = {};
      pageViews.forEach(v => { pageMap[v.path] = (pageMap[v.path] || 0) + 1; });
      setTopPages(Object.entries(pageMap).map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count).slice(0, 8));

      // Revenue trend (cumulative)
      let cumulative = 0;
      setRevenueData(daily.map(d => {
        cumulative += d.revenue;
        return { ...d, cumulative };
      }));

      // Payment method breakdown from descriptions
      const methodMap: Record<string, number> = {};
      allTxns.forEach((t) => {
        const desc = t.description || "";
        const viaMatch = desc.match(/via (.+)$/i);
        const method = viaMatch ? viaMatch[1] : t.type || "Other";
        methodMap[method] = (methodMap[method] || 0) + 1;
      });
      setMethodData(Object.entries(methodMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value));
    };
    fetchAll();
  }, []);

  const metrics = [
    { label: "Total Users", value: data.users, icon: Users, description: "Registered accounts" },
    { label: "Page Views (30d)", value: data.visitors.toLocaleString(), icon: Activity, description: "Real visitor hits" },
    { label: "Unique Visitors (30d)", value: data.uniqueVisitors.toLocaleString(), icon: Users, description: "Distinct sessions" },
    { label: "Total Events", value: data.events, icon: Calendar, description: "Created events" },
    { label: "Total Revenue", value: `$${data.revenue.toFixed(2)}`, icon: CreditCard, description: "Completed payments" },
    { label: "Transactions", value: data.transactions, icon: TrendingUp, description: `${data.pending} pending · ${data.completed} completed` },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Analytics</h1>
        <p className="text-muted-foreground text-sm mt-1">Platform-wide analytics and revenue reports.</p>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="p-5 rounded-xl bg-card border border-border hover:border-primary/20 transition-all duration-300 group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-11 h-11 rounded-xl bg-muted flex items-center justify-center">
                <m.icon className="h-5 w-5 text-primary" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <p className="text-3xl font-bold text-foreground tracking-tight">{m.value}</p>
            <p className="text-sm text-muted-foreground">{m.label}</p>
            <p className="text-xs text-muted-foreground/60 mt-1">{m.description}</p>
          </motion.div>
        ))}
      </div>

      {/* Traffic (real visitors) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="lg:col-span-2 p-5 rounded-xl bg-card border border-border">
          <h2 className="text-lg font-semibold text-foreground mb-4">Traffic (30 days)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={trafficData}>
              <defs>
                <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(217,91%,60%)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(217,91%,60%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="visGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(38,92%,50%)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(38,92%,50%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Legend />
              <Area type="monotone" dataKey="views" name="Page views" stroke="hsl(217,91%,60%)" fill="url(#viewsGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="visitors" name="Unique visitors" stroke="hsl(38,92%,50%)" fill="url(#visGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="p-5 rounded-xl bg-card border border-border">
          <h2 className="text-lg font-semibold text-foreground mb-4">Top pages</h2>
          <ul className="space-y-2">
            {topPages.length === 0 && <li className="text-sm text-muted-foreground">No traffic yet — visit a few pages to seed data.</li>}
            {topPages.map((p) => (
              <li key={p.path} className="flex items-center justify-between text-sm border-b border-border/50 pb-1.5 last:border-0">
                <span className="font-mono text-xs truncate mr-2 text-foreground">{p.path || "/"}</span>
                <span className="tabular-nums font-semibold text-primary">{p.count}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Trend */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="p-5 rounded-xl bg-card border border-border">
          <h2 className="text-lg font-semibold text-foreground mb-4">Revenue Trend (30 days)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(142,71%,45%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(142,71%,45%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `$${v}`} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                formatter={(value: number) => [`$${value.toFixed(2)}`, "Cumulative Revenue"]}
              />
              <Area type="monotone" dataKey="cumulative" stroke="hsl(142,71%,45%)" fill="url(#revGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Daily Volume */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="p-5 rounded-xl bg-card border border-border">
          <h2 className="text-lg font-semibold text-foreground mb-4">Daily Transaction Volume</h2>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                formatter={(value: number, name: string) => [name === "count" ? value : `$${value.toFixed(2)}`, name === "count" ? "Transactions" : "Volume"]}
              />
              <Legend />
              <Bar dataKey="volume" name="Volume ($)" fill="hsl(217,91%,60%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="count" name="Count" fill="hsl(280,65%,60%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Payment Method Breakdown */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="p-5 rounded-xl bg-card border border-border">
        <h2 className="text-lg font-semibold text-foreground mb-4">Payment Method Breakdown</h2>
        <div className="flex flex-col md:flex-row items-center gap-6">
          <ResponsiveContainer width="100%" height={280} className="max-w-xs">
            <PieChart>
              <Pie
                data={methodData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={3}
                dataKey="value"
                label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
              >
                {methodData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex-1 grid grid-cols-2 gap-2">
            {methodData.map((m, i) => (
              <div key={m.name} className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span className="text-muted-foreground">{m.name}</span>
                <span className="font-semibold text-foreground ml-auto">{m.value}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default AdminAnalytics;
