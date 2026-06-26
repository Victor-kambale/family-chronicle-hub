import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Wallet, TrendingUp, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import PayoutRequestDialog from "@/components/PayoutRequestDialog";

interface EarningsRow {
  total_earned: number;
  total_paid_out: number;
  pending_balance: number;
  currency: string;
}

const CreatorWallet = () => {
  const { user } = useAuth();
  const [earnings, setEarnings] = useState<EarningsRow | null>(null);
  const [rate, setRate] = useState<number>(0.001);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [e, c] = await Promise.all([
        (supabase as any)
          .from("creator_earnings")
          .select("total_earned,total_paid_out,pending_balance,currency")
          .eq("creator_id", user.id)
          .maybeSingle(),
        (supabase as any)
          .from("monetization_config")
          .select("base_rate_per_view")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);
      setEarnings(
        e.data ?? { total_earned: 0, total_paid_out: 0, pending_balance: 0, currency: "USD" }
      );
      if (c.data?.base_rate_per_view) setRate(Number(c.data.base_rate_per_view));
      setLoading(false);
    })();
  }, [user]);

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: earnings?.currency || "USD", minimumFractionDigits: 2 }).format(n || 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl glass-dark glow-anim p-6"
    >
      <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-amber-500/20 blur-3xl float-anim pointer-events-none" />
      <div className="absolute -bottom-20 -left-10 w-60 h-60 rounded-full bg-yellow-300/10 blur-3xl pointer-events-none" />

      <div className="relative flex items-start justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center shadow-lg">
            <Wallet className="h-5 w-5 text-black" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-200/60">Creator Wallet</p>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              Earnings Ledger
              <Sparkles className="h-4 w-4 text-amber-300" />
            </h3>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2 py-1 rounded-full glass-gold text-amber-100">
          {fmt(rate)} / view
        </span>
      </div>

      <div className="relative">
        <p className="text-xs text-amber-200/60 mb-1">Total Earned</p>
        <p className="font-display text-5xl font-black gradient-gold-pan leading-none tabular-nums">
          {loading ? "—" : fmt(earnings?.total_earned ?? 0)}
        </p>
        <div className="mt-2 flex items-center gap-1 text-xs text-emerald-300">
          <TrendingUp className="h-3 w-3" />
          live updates from every view
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-3 mt-6">
        <div className="p-3 rounded-xl glass-gold">
          <p className="text-[10px] uppercase tracking-wider text-amber-200/70">Pending</p>
          <p className="text-lg font-bold text-white tabular-nums">{fmt(earnings?.pending_balance ?? 0)}</p>
        </div>
        <div className="p-3 rounded-xl glass-gold">
          <p className="text-[10px] uppercase tracking-wider text-amber-200/70">Paid out</p>
          <p className="text-lg font-bold text-white tabular-nums">{fmt(earnings?.total_paid_out ?? 0)}</p>
        </div>
      </div>

      <button className="relative mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-black font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity">
        Request payout <ArrowUpRight className="h-4 w-4" />
      </button>
    </motion.div>
  );
};

export default CreatorWallet;
