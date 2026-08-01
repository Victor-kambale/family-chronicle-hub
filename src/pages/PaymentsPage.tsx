import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { CreditCard, Loader2, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

interface Tx {
  id: string;
  amount: number;
  currency: string | null;
  description: string | null;
  status: string | null;
  type: string;
  created_at: string;
}

const PaymentsPage = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("transactions")
        .select("id, amount, currency, description, status, type, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (active) {
        setRows((data as Tx[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user]);

  const badge = (s: string | null) => {
    const map: Record<string, string> = {
      paid: "bg-primary/15 text-primary",
      completed: "bg-primary/15 text-primary",
      pending: "bg-amber-500/15 text-amber-600",
      pending_verification: "bg-amber-500/15 text-amber-600",
      failed: "bg-destructive/15 text-destructive",
      refunded: "bg-muted text-muted-foreground",
    };
    return map[s ?? ""] ?? "bg-muted text-muted-foreground";
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-2 rounded-lg bg-primary/10 shrink-0"><CreditCard className="h-5 w-5 text-primary" /></span>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate">Payments</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Your contributions, tickets and payouts</p>
          </div>
        </div>
        <Button asChild size="sm"><Link to="/checkout">Make a payment</Link></Button>
      </header>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/80 backdrop-blur p-8 text-center space-y-3">
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
          <Button asChild size="sm" variant="outline"><Link to="/checkout">Start your first payment</Link></Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((t) => {
            const out = t.type?.toLowerCase().includes("withdraw");
            return (
              <li key={t.id} className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 sm:p-4 flex items-center gap-3">
                <span className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center ${out ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                  {out ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{t.description || t.type}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(t.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold tabular-nums">
                    {(t.currency ?? "USD")} {Number(t.amount).toFixed(2)}
                  </p>
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${badge(t.status)}`}>
                    {t.status ?? "unknown"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default PaymentsPage;
