import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import TableSkeleton from "@/components/admin/TableSkeleton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Search, ScrollText, Pin, PinOff, Share2, Trash2, Play, Plus,
  Calendar as CalendarIcon, Download, X, Filter,
} from "lucide-react";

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

const ACTION_META: Record<string, { label: string; icon: typeof Pin; tone: string; group: string }> = {
  saved_view_created:          { label: "Created",           icon: Plus,    tone: "bg-primary/15 text-primary",                                   group: "create" },
  saved_view_applied:          { label: "Applied",           icon: Play,    tone: "bg-muted text-foreground",                                     group: "apply"  },
  saved_view_pinned:           { label: "Pinned",            icon: Pin,     tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400",           group: "pin"    },
  saved_view_unpinned:         { label: "Unpinned",          icon: PinOff,  tone: "bg-muted text-muted-foreground",                               group: "pin"    },
  saved_view_shared_team:      { label: "Shared (team)",     icon: Share2,  tone: "bg-blue-500/15 text-blue-600 dark:text-blue-400",              group: "share"  },
  saved_view_unshared_team:    { label: "Unshared (team)",   icon: Share2,  tone: "bg-muted text-muted-foreground",                               group: "share"  },
  saved_view_shared_public:    { label: "Shared (public)",   icon: Share2,  tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",     group: "share"  },
  saved_view_unshared_public:  { label: "Unshared (public)", icon: Share2,  tone: "bg-muted text-muted-foreground",                               group: "share"  },
  saved_view_deleted:          { label: "Deleted",           icon: Trash2,  tone: "bg-destructive/15 text-destructive",                           group: "delete" },
};

const GROUP_LABEL: Record<string, string> = {
  all: "All actions",
  apply: "Apply",
  pin: "Pin / Unpin",
  share: "Share",
  delete: "Delete",
  create: "Create",
};

const formatTimestamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
};

const csvEscape = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const AdminAuditLog = () => {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 300);

  const [actionGroup, setActionGroup] = useState<string>("all");
  const [fromDate, setFromDate] = useState<Date | undefined>();
  const [toDate, setToDate] = useState<Date | undefined>();

  const [selected, setSelected] = useState<AuditRow | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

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
    const fromTs = fromDate ? new Date(fromDate.setHours(0, 0, 0, 0)).getTime() : null;
    const toTs = toDate ? new Date(new Date(toDate).setHours(23, 59, 59, 999)).getTime() : null;
    return rows.filter((r) => {
      if (actionGroup !== "all") {
        const g = ACTION_META[r.action]?.group;
        if (g !== actionGroup) return false;
      }
      const ts = new Date(r.created_at).getTime();
      if (fromTs !== null && ts < fromTs) return false;
      if (toTs !== null && ts > toTs) return false;
      if (!q) return true;
      const name = (r.details as { name?: string } | null)?.name ?? "";
      return (
        name.toLowerCase().includes(q) ||
        (r.actor_email ?? "").toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q)
      );
    });
  }, [rows, debounced, actionGroup, fromDate, toDate]);

  const exportCsv = () => {
    const header = ["action", "view_name", "admin_email", "timestamp_iso"];
    const lines = [header.join(",")];
    filtered.forEach((r) => {
      const name = (r.details as { name?: string } | null)?.name ?? "";
      lines.push([
        csvEscape(ACTION_META[r.action]?.label ?? r.action),
        csvEscape(name),
        csvEscape(r.actor_email ?? "Unknown admin"),
        csvEscape(r.created_at),
      ].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearch("");
    setActionGroup("all");
    setFromDate(undefined);
    setToDate(undefined);
  };

  const hasFilters = !!search || actionGroup !== "all" || fromDate || toDate;
  const isSearching = search !== debounced;

  const openDetails = (row: AuditRow, btn: HTMLButtonElement) => {
    triggerRef.current = btn;
    setSelected(row);
  };

  const onSheetOpenChange = (open: boolean) => {
    if (!open) {
      setSelected(null);
      // restore focus to row trigger
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-audit-log">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
            <ScrollText className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold">Audit Log</h1>
            <p className="text-sm text-muted-foreground">Saved view activity across the admin team</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          aria-label="Export filtered audit entries as CSV"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by view name, admin email, or action…"
                className="pl-10 pr-24"
                aria-label="Search audit entries"
              />
              {isSearching && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" aria-live="polite">
                  searching…
                </span>
              )}
            </div>

            <Select value={actionGroup} onValueChange={setActionGroup}>
              <SelectTrigger className="w-[180px]" aria-label="Filter by action type">
                <Filter className="h-4 w-4 mr-1 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(GROUP_LABEL).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("min-w-[140px] justify-start", !fromDate && "text-muted-foreground")} aria-label="Filter from date">
                  <CalendarIcon className="h-4 w-4" />
                  {fromDate ? format(fromDate, "MMM d, yyyy") : "From date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={fromDate} onSelect={setFromDate} initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("min-w-[140px] justify-start", !toDate && "text-muted-foreground")} aria-label="Filter to date">
                  <CalendarIcon className="h-4 w-4" />
                  {toDate ? format(toDate, "MMM d, yyyy") : "To date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={toDate} onSelect={setToDate} initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>
          </div>

          {/* Active filter chips */}
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Active filters">
              {actionGroup !== "all" && (
                <Badge variant="secondary" className="gap-1 pl-2 pr-1">
                  {GROUP_LABEL[actionGroup]}
                  <button
                    onClick={() => setActionGroup("all")}
                    className="ml-1 rounded hover:bg-muted-foreground/20 p-0.5"
                    aria-label={`Remove ${GROUP_LABEL[actionGroup]} filter`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {fromDate && (
                <Badge variant="secondary" className="gap-1 pl-2 pr-1">
                  From {format(fromDate, "MMM d")}
                  <button onClick={() => setFromDate(undefined)} className="ml-1 rounded hover:bg-muted-foreground/20 p-0.5" aria-label="Remove from date filter">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {toDate && (
                <Badge variant="secondary" className="gap-1 pl-2 pr-1">
                  To {format(toDate, "MMM d")}
                  <button onClick={() => setToDate(undefined)} className="ml-1 rounded hover:bg-muted-foreground/20 p-0.5" aria-label="Remove to date filter">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {search && (
                <Badge variant="secondary" className="gap-1 pl-2 pr-1">
                  “{search}”
                  <button onClick={() => setSearch("")} className="ml-1 rounded hover:bg-muted-foreground/20 p-0.5" aria-label="Clear search">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7">Clear all</Button>
            </div>
          )}
        </CardContent>
      </Card>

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
              No saved-view audit entries match your filters.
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
                  const meta = ACTION_META[r.action] ?? { label: r.action, icon: ScrollText, tone: "bg-muted", group: "all" };
                  const Icon = meta.icon;
                  const name = (r.details as { name?: string } | null)?.name ?? "—";
                  return (
                    <TableRow
                      key={r.id}
                      data-testid={`audit-row-${r.action}`}
                      className="cursor-pointer focus-within:bg-muted/40"
                    >
                      <TableCell>
                        <button
                          type="button"
                          onClick={(e) => openDetails(r, e.currentTarget)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`View details for ${meta.label} on ${name}`}
                        >
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md ${meta.tone}`}>
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            {meta.label}
                          </span>
                        </button>
                      </TableCell>
                      <TableCell className="font-medium">
                        <button
                          type="button"
                          onClick={(e) => openDetails(r, e.currentTarget)}
                          className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                        >
                          {name}
                        </button>
                      </TableCell>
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

      {/* Slide-over details */}
      <Sheet open={!!selected} onOpenChange={onSheetOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
          {selected && (() => {
            const meta = ACTION_META[selected.action] ?? { label: selected.action, icon: ScrollText, tone: "bg-muted", group: "all" };
            const Icon = meta.icon;
            const details = (selected.details ?? {}) as Record<string, unknown>;
            const name = (details.name as string) ?? "—";
            return (
              <>
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs ${meta.tone}`}>
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {meta.label}
                    </span>
                  </SheetTitle>
                  <SheetDescription>Audit entry details</SheetDescription>
                </SheetHeader>

                <div className="mt-6 space-y-5 text-sm">
                  <div>
                    <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Saved view</div>
                    <div className="font-medium text-base">{name}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Admin</div>
                      <div>{selected.actor_email ?? "Unknown admin"}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">When</div>
                      <div className="tabular-nums">{formatTimestamp(selected.created_at)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Target type</div>
                      <div>{selected.target_type ?? "—"}</div>
                    </div>
                    <div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Target ID</div>
                      <div className="font-mono text-xs break-all">{selected.target_id ?? "—"}</div>
                    </div>
                  </div>

                  {/* Preset metadata */}
                  {Object.keys(details).length > 0 && (
                    <div>
                      <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Preset metadata</div>
                      <dl className="rounded-md border divide-y">
                        {Object.entries(details).map(([k, v]) => (
                          <div key={k} className="grid grid-cols-3 gap-2 px-3 py-2 text-xs">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="col-span-2 break-all font-mono">
                              {typeof v === "object" ? JSON.stringify(v) : String(v)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}

                  <div>
                    <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Raw action JSON</div>
                    <pre className="rounded-md border bg-muted/40 p-3 text-xs overflow-x-auto">
{JSON.stringify(selected, null, 2)}
                    </pre>
                  </div>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default AdminAuditLog;
