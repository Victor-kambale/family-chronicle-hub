import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Activity, Shield, UserPlus, CreditCard, AlertTriangle, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: any;
  created_at: string;
}

const actionIcons: Record<string, any> = {
  role_change: Shield,
  user_signup: UserPlus,
  transaction: CreditCard,
  login: Eye,
  default: Activity,
};

const actionColors: Record<string, string> = {
  role_change: "bg-primary/15 text-primary border-primary/30",
  user_signup: "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30",
  transaction: "bg-[hsl(210,100%,56%)]/15 text-[hsl(210,100%,56%)] border-[hsl(210,100%,56%)]/30",
  suspicious: "bg-destructive/15 text-destructive border-destructive/30",
  default: "bg-muted text-muted-foreground border-border",
};

const AdminActivityFeed = () => {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      const { data } = await supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      setLogs(data ?? []);
      setLoading(false);
    };
    fetchLogs();

    // Subscribe to realtime updates
    const channel = supabase
      .channel("activity-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity_logs" },
        (payload) => {
          setLogs((prev) => [payload.new as ActivityLog, ...prev].slice(0, 50));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const getIcon = (action: string) => {
    const Icon = actionIcons[action] || actionIcons.default;
    return Icon;
  };

  const getColor = (action: string) => {
    return actionColors[action] || actionColors.default;
  };

  const timeAgo = (date: string) => {
    const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(date).toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-5 w-5 text-primary" />
          <h3 className="font-display text-lg font-semibold text-foreground">Activity Feed</h3>
        </div>
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          <h3 className="font-display text-lg font-semibold text-foreground">Live Activity Feed</h3>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
          </span>
        </div>
        <Badge className="bg-muted text-muted-foreground border-border text-xs">{logs.length} events</Badge>
      </div>

      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-30" />
              No activity recorded yet
            </div>
          ) : (
            logs.map((log) => {
              const Icon = getIcon(log.action);
              return (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/30 transition-colors"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${getColor(log.action)}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">
                      <span className="font-medium">{log.action.replace(/_/g, " ")}</span>
                      {log.target_type && (
                        <span className="text-muted-foreground"> · {log.target_type}</span>
                      )}
                    </p>
                    {log.details && (
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {typeof log.details === "object" ? JSON.stringify(log.details) : log.details}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                    {timeAgo(log.created_at)}
                  </span>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AdminActivityFeed;
