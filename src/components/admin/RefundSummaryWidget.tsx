import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { RotateCcw, TrendingDown, BarChart3 } from "lucide-react";

interface RefundLog {
  created_at: string;
  details: { amount?: number; reason?: string } | null;
}

const RefundSummaryWidget = () => {
  const [stats, setStats] = useState({
    totalThisMonth: 0,
    countThisMonth: 0,
    refundRate: 0,
    topReasons: [] as { reason: string; count: number }[],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const [refundsRes, completedRes] = await Promise.all([
        supabase.from("activity_logs").select("created_at, details").eq("action", "transaction_refunded"),
        supabase.from("transactions").select("id, status", { count: "exact", head: true }).eq("status", "completed"),
      ]);

      const refunds = (refundsRes.data || []) as RefundLog[];
      const monthRefunds = refunds.filter((r) => new Date(r.created_at) >= startOfMonth);
      const totalThisMonth = monthRefunds.reduce((s, r) => s + Number(r.details?.amount || 0), 0);

      const reasonCounts: Record<string, number> = {};
      refunds.forEach((r) => {
        const reason = r.details?.reason || "Unknown";
        reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
      });
      const topReasons = Object.entries(reasonCounts)
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);

      const completedCount = completedRes.count ?? 0;
      const totalConsidered = completedCount + refunds.length;
      const refundRate = totalConsidered > 0 ? (refunds.length / totalConsidered) * 100 : 0;

      setStats({ totalThisMonth, countThisMonth: monthRefunds.length, refundRate, topReasons });
      setLoading(false);
    };
    fetchData();
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-border bg-card p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-display text-lg font-semibold text-foreground flex items-center gap-2">
          <RotateCcw className="h-5 w-5 text-[hsl(280,60%,50%)]" />
          Refund Summary
        </h3>
        <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">This month</span>
      </div>

      {loading ? (
        <div className="h-32 flex items-center justify-center text-sm text-muted-foreground">Loading...</div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-muted/40 border border-border">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <TrendingDown className="h-3.5 w-3.5" />
                Refunded This Month
              </div>
              <p className="text-2xl font-bold text-destructive font-mono">
                ${stats.totalThisMonth.toFixed(2)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{stats.countThisMonth} refund(s)</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/40 border border-border">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <BarChart3 className="h-3.5 w-3.5" />
                Refund Rate
              </div>
              <p className="text-2xl font-bold text-foreground font-mono">
                {stats.refundRate.toFixed(2)}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">of all transactions</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Top Reasons</p>
            {stats.topReasons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No refunds yet</p>
            ) : (
              <div className="space-y-2">
                {stats.topReasons.map((r, i) => {
                  const max = stats.topReasons[0].count;
                  const pct = (r.count / max) * 100;
                  return (
                    <div key={r.reason} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-foreground">{r.reason}</span>
                        <span className="text-muted-foreground font-mono">{r.count}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ delay: 0.1 * i, duration: 0.6 }}
                          className="h-full bg-[hsl(280,60%,50%)] rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default RefundSummaryWidget;
