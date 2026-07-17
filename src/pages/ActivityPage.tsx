import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Activity, Heart, MessageSquare, UserPlus, Mail, Loader2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Notif {
  id: string;
  type: string;
  body: string | null;
  target_type: string | null;
  target_id: string | null;
  actor_id: string | null;
  created_at: string;
  read_at: string | null;
}

const iconFor = (t: string) => {
  switch (t) {
    case "like": return <Heart className="h-4 w-4 text-rose-500" />;
    case "comment": return <MessageSquare className="h-4 w-4 text-amber-500" />;
    case "follow": return <UserPlus className="h-4 w-4 text-emerald-500" />;
    case "message": return <Mail className="h-4 w-4 text-sky-500" />;
    default: return <Activity className="h-4 w-4 text-muted-foreground" />;
  }
};

export default function ActivityPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notif[]>([]);
  const [actors, setActors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    const { data } = await (supabase as any)
      .from("notifications")
      .select("*")
      .eq("recipient_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    const rows = (data as Notif[]) ?? [];
    setItems(rows);
    const ids = Array.from(new Set(rows.map((r) => r.actor_id).filter(Boolean))) as string[];
    if (ids.length) {
      const { data: profs } = await (supabase as any)
        .from("profiles").select("user_id, full_name").in("user_id", ids);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name ?? "Member"; });
      setActors(map);
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <Activity className="h-6 w-6 text-amber-500" />
        <h1 className="text-2xl font-display font-bold">Activity</h1>
      </div>

      <div className="rounded-xl border border-border/60 bg-card/60 backdrop-blur divide-y">
        {loading && (
          <div className="p-6 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>
        )}
        {!loading && items.length === 0 && (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No activity yet. Follow members, like videos, and start conversations to fill your feed.
          </div>
        )}
        {items.map((n) => (
          <div key={n.id} className={`p-4 flex items-start gap-3 ${!n.read_at ? "bg-amber-50/40 dark:bg-amber-950/10" : ""}`}>
            <div className="mt-0.5">{iconFor(n.type)}</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm">
                <span className="font-semibold">{n.actor_id ? actors[n.actor_id] ?? "Someone" : "System"}</span>{" "}
                <span className="text-muted-foreground">{n.body ?? n.type}</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
