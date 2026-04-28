import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Search, ScrollText, Pin, PinOff, Share2, Trash2, Play, Plus } from "lucide-react";

interface AuditRow {
  id: string;
  user_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  actor_email?: string | null;
}

const SAVED_VIEW_ACTIONS = [
  "saved_view_created",
  "saved_view_applied",
  "saved_view_pinned",
  "saved_view_unpinned",
  "saved_view_shared_team",
  "saved_view_unshared_team",
  "saved_view_shared_public",
  "saved_view_unshared_public",
  "saved_view_deleted",
];

const ACTION_META: Record<string, { label: string; icon: typeof Pin; tone: string }> = {
  saved_view_created:          { label: "Created",         icon: Plus,    tone: "bg-primary/15 text-primary" },
  saved_view_applied:          { label: "Applied",         icon: Play,    tone: "bg-muted text-foreground" },
  saved_view_pinned:           { label: "Pinned",          icon: Pin,     tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  saved_view_unpinned:         { label: "Unpinned",        icon: PinOff,  tone: "bg-muted text-muted-foreground" },
  saved_view_shared_team:      { label: "Shared (team)",   icon: Share2,  tone: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  saved_view_unshared_team:    { label: "Unshared (team)", icon: Share2,  tone: "bg-muted text-muted-foreground" },
  saved_view_shared_public:    { label: "Shared (public)", icon: Share2,  tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  saved_view_unshared_public:  { label: "Unshared (public)", icon: Share2, tone: "bg-muted text-muted-foreground" },
  saved_view_deleted:          { label: "Deleted",         icon: Trash2,  tone: "bg-destructive/15 text-destructive" },
};

const formatTimestamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
};

const AdminAuditLog = () => {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 250);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("activity_logs")
        .select("id, user_id, action, target_type, target_id, details, created_at")
        .in("action", SAVED_VIEW_ACTIONS)
        .order("created_at", { ascending: false })
        .limit(500);

      const base = (data as AuditRow[]) ?? [];
      const userIds = Array.from(new Set(base.map((r) => r.user_id)));
      let emailMap: Record<string, string> = {};
      if (userIds.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, email")
          .in("user_id", userIds);
        emailMap = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p.email]));
      }
      if (cancelled) return;
      setRows(base.map((r) => ({ ...r, actor_email: emailMap[r.user_id] ?? null })));
      setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const name = (r.details as { name?: string } | null)?.name ?? "";
      return (
        name.toLowerCase().includes(q) ||
        (r.actor_email ?? "").toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q)
      );
    });
  }, [rows, debounced]);

  return (
    <div className="space-y-6" data-testid="admin-audit-log">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
            <ScrollText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold">Audit Log</h1>
            <p className="text-sm text-muted-foreground">Saved view activity across the admin team</p>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name, email, or action…"
            className="pl-10 w-72"
            aria-label="Filter audit entries"
          />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Recent activity</span>
            <Badge variant="outline" data-testid="audit-count">{filtered.length} entries</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={8} columns={4} />
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No saved-view audit entries yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Action</TableHead>
                  <TableHead>View</TableHead>
                  <TableHead>Admin</TableHead>
                  <TableHead className="w-[200px] text-right">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => {
                  const meta = ACTION_META[r.action] ?? { label: r.action, icon: ScrollText, tone: "bg-muted" };
                  const Icon = meta.icon;
                  const name = (r.details as { name?: string } | null)?.name ?? "—";
                  return (
                    <TableRow key={r.id} data-testid={`audit-row-${r.action}`}>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium ${meta.tone}`}>
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium">{name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-testid="audit-actor">
                        {r.actor_email ?? "Unknown admin"}
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums" data-testid="audit-timestamp">
                        {formatTimestamp(r.created_at)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminAuditLog;
