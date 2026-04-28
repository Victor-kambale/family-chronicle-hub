import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Calendar } from "@/components/ui/calendar";
import TableSkeleton from "@/components/admin/TableSkeleton";
import JsonTreeViewer from "@/components/admin/JsonTreeViewer";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "@/hooks/use-toast";
import {
  Search, ScrollText, Pin, PinOff, Share2, Trash2, Play, Plus,
  Calendar as CalendarIcon, Download, X, Filter, MoreHorizontal,
  Copy, ArrowUp, ArrowDown, ArrowUpDown, Loader2,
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
  "saved_view_created", "saved_view_applied", "saved_view_pinned", "saved_view_unpinned",
  "saved_view_shared_team", "saved_view_unshared_team", "saved_view_shared_public",
  "saved_view_unshared_public", "saved_view_deleted",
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
  all: "All actions", apply: "Apply", pin: "Pin / Unpin",
  share: "Share", delete: "Delete", create: "Create",
};

const GROUP_TO_ACTIONS: Record<string, string[]> = {
  all: SAVED_VIEW_ACTIONS,
  apply: ["saved_view_applied"],
  pin: ["saved_view_pinned", "saved_view_unpinned"],
  share: ["saved_view_shared_team", "saved_view_unshared_team", "saved_view_shared_public", "saved_view_unshared_public"],
  delete: ["saved_view_deleted"],
  create: ["saved_view_created"],
};

const PAGE_SIZE = 50;

type SortColumn = "created_at" | "action" | "actor_email";
type SortDir = "asc" | "desc";

const formatTimestamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
};

const csvEscape = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const copyToClipboard = async (value: string, label: string) => {
  try {
    await navigator.clipboard.writeText(value);
    toast({ title: "Copied", description: `${label} copied to clipboard.` });
  } catch {
    toast({ title: "Copy failed", description: "Clipboard not available.", variant: "destructive" });
  }
};

const AdminAuditLog = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // ---- URL-backed filter state ----
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const debounced = useDebouncedValue(search, 300);
  const [actionGroup, setActionGroup] = useState<string>(searchParams.get("group") ?? "all");
  const [fromDate, setFromDate] = useState<Date | undefined>(() => {
    const f = searchParams.get("from"); return f ? new Date(f) : undefined;
  });
  const [toDate, setToDate] = useState<Date | undefined>(() => {
    const t = searchParams.get("to"); return t ? new Date(t) : undefined;
  });
  const [sortColumn, setSortColumn] = useState<SortColumn>(
    (searchParams.get("sort") as SortColumn) || "created_at",
  );
  const [sortDir, setSortDir] = useState<SortDir>(
    (searchParams.get("dir") as SortDir) || "desc",
  );

  // ---- Data state ----
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [emailMap, setEmailMap] = useState<Record<string, string>>({});
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [appending, setAppending] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  const [selected, setSelected] = useState<AuditRow | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // ---- Sync URL on filter changes (replace, not push, to avoid history spam while typing) ----
  useEffect(() => {
    const next = new URLSearchParams();
    if (debounced) next.set("q", debounced);
    if (actionGroup !== "all") next.set("group", actionGroup);
    if (fromDate) next.set("from", fromDate.toISOString().slice(0, 10));
    if (toDate) next.set("to", toDate.toISOString().slice(0, 10));
    if (sortColumn !== "created_at") next.set("sort", sortColumn);
    if (sortDir !== "desc") next.set("dir", sortDir);
    setSearchParams(next, { replace: true });
  }, [debounced, actionGroup, fromDate, toDate, sortColumn, sortDir, setSearchParams]);

  // ---- Server query (with pagination + sorting) ----
  const fetchPage = useCallback(
    async (targetPage: number, replace: boolean) => {
      if (replace) setLoading(true); else setAppending(true);

      const actions = GROUP_TO_ACTIONS[actionGroup] ?? SAVED_VIEW_ACTIONS;
      const fromIso = fromDate
        ? new Date(new Date(fromDate).setHours(0, 0, 0, 0)).toISOString()
        : null;
      const toIso = toDate
        ? new Date(new Date(toDate).setHours(23, 59, 59, 999)).toISOString()
        : null;

      // We sort by created_at or action server-side. actor_email lives on profiles, so for that
      // sort we fetch by created_at then sort client-side over the loaded set (still scales: server
      // pagination keeps the working set bounded to PAGE_SIZE * loaded pages).
      const serverSortColumn = sortColumn === "actor_email" ? "created_at" : sortColumn;

      let query = supabase
        .from("activity_logs")
        .select("id, user_id, action, target_type, target_id, details, created_at", { count: "exact" })
        .in("action", actions);

      if (fromIso) query = query.gte("created_at", fromIso);
      if (toIso) query = query.lte("created_at", toIso);

      if (debounced.trim()) {
        const q = debounced.trim();
        // Search action name OR view-name in details JSON
        query = query.or(`action.ilike.%${q}%,details->>name.ilike.%${q}%`);
      }

      const start = targetPage * PAGE_SIZE;
      const end = start + PAGE_SIZE - 1;

      const { data, error, count } = await query
        .order(serverSortColumn, { ascending: sortDir === "asc" })
        .range(start, end);

      if (error) {
        toast({ title: "Failed to load audit log", description: error.message, variant: "destructive" });
        if (replace) setLoading(false); else setAppending(false);
        return;
      }

      const base = (data as AuditRow[]) ?? [];
      setTotalCount(count ?? 0);
      setHasMore(base.length === PAGE_SIZE && (count ?? 0) > start + base.length);

      // Hydrate actor emails (incremental cache)
      const missingIds = Array.from(new Set(base.map((r) => r.user_id))).filter((id) => !(id in emailMap));
      let nextEmailMap = emailMap;
      if (missingIds.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, email")
          .in("user_id", missingIds);
        nextEmailMap = { ...emailMap };
        (profiles ?? []).forEach((p) => { nextEmailMap[p.user_id] = p.email; });
        setEmailMap(nextEmailMap);
      }

      const hydrated = base.map((r) => ({ ...r, actor_email: nextEmailMap[r.user_id] ?? null }));
      setRows((prev) => (replace ? hydrated : [...prev, ...hydrated]));
      if (replace) setLoading(false); else setAppending(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actionGroup, debounced, fromDate, toDate, sortColumn, sortDir],
  );

  // Reset & reload when filters/sort change
  useEffect(() => {
    setPage(0);
    fetchPage(0, true);
  }, [fetchPage]);

  // ---- Infinite scroll ----
  useEffect(() => {
    if (!sentinelRef.current || !hasMore || loading || appending) return;
    const el = sentinelRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          const next = page + 1;
          setPage(next);
          fetchPage(next, false);
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loading, appending, page, fetchPage]);

  // Client-side actor_email sort (server can't join across tables here)
  const displayRows = useMemo(() => {
    if (sortColumn !== "actor_email") return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = (a.actor_email ?? "").toLowerCase();
      const bv = (b.actor_email ?? "").toLowerCase();
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return copy;
  }, [rows, sortColumn, sortDir]);

  // ---- Export CSV (uses currently filtered/loaded rows) ----
  const exportCsv = () => {
    const header = [
      "action", "action_group", "view_name",
      "actor_id", "actor_email",
      "target_type", "target_id",
      "timestamp_iso",
    ];
    const lines = [header.join(",")];
    displayRows.forEach((r) => {
      const meta = ACTION_META[r.action];
      const name = (r.details as { name?: string } | null)?.name ?? "";
      lines.push([
        csvEscape(meta?.label ?? r.action),
        csvEscape(meta?.group ?? ""),
        csvEscape(name),
        csvEscape(r.user_id),
        csvEscape(r.actor_email ?? ""),
        csvEscape(r.target_type ?? ""),
        csvEscape(r.target_id ?? ""),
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
    setSearch(""); setActionGroup("all");
    setFromDate(undefined); setToDate(undefined);
    setSortColumn("created_at"); setSortDir("desc");
  };

  const hasFilters = !!search || actionGroup !== "all" || !!fromDate || !!toDate;
  const isSearching = search !== debounced;

  const openDetails = (row: AuditRow, btn: HTMLButtonElement) => {
    triggerRef.current = btn;
    setSelected(row);
  };

  const onSheetOpenChange = (open: boolean) => {
    if (!open) {
      setSelected(null);
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  const toggleSort = (col: SortColumn) => {
    if (sortColumn === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(col);
      setSortDir(col === "created_at" ? "desc" : "asc");
    }
  };

  const SortIcon = ({ col }: { col: SortColumn }) => {
    if (sortColumn !== col) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  };

  const SortableHead = ({ col, children, className }: { col: SortColumn; children: React.ReactNode; className?: string }) => (
    <TableHead className={className} aria-sort={sortColumn === col ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => toggleSort(col)}
        className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        aria-label={`Sort by ${typeof children === "string" ? children : col}`}
      >
        {children}
        <SortIcon col={col} />
      </button>
    </TableHead>
  );

  return (
    <div className="space-y-6" data-testid="admin-audit-log">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center ring-1 ring-primary/10 shadow-sm">
            <ScrollText className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight">Audit Log</h1>
            <p className="text-sm text-muted-foreground">Saved view activity across the admin team</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={displayRows.length === 0}
          aria-label="Export filtered audit entries as CSV"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="border-border/60 shadow-sm">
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

          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Active filters">
              {actionGroup !== "all" && (
                <Badge variant="secondary" className="gap-1 pl-2 pr-1">
                  {GROUP_LABEL[actionGroup]}
                  <button onClick={() => setActionGroup("all")} className="ml-1 rounded hover:bg-muted-foreground/20 p-0.5" aria-label={`Remove ${GROUP_LABEL[actionGroup]} filter`}>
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
                  "{search}"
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

      <Card className="border-border/60 shadow-sm overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Recent activity</span>
            <div className="flex items-center gap-2">
              <Badge variant="outline" data-testid="audit-count" className="tabular-nums">
                {displayRows.length} of {totalCount} entries
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <TableSkeleton rows={8} columns={5} />
          ) : displayRows.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No saved-view audit entries match your filters.
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHead col="action" className="w-[180px]">Action</SortableHead>
                    <TableHead>View</TableHead>
                    <SortableHead col="actor_email">Admin</SortableHead>
                    <SortableHead col="created_at" className="w-[200px] text-right">When</SortableHead>
                    <TableHead className="w-[60px]" aria-label="Row actions" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayRows.map((r) => {
                    const meta = ACTION_META[r.action] ?? { label: r.action, icon: ScrollText, tone: "bg-muted", group: "all" };
                    const Icon = meta.icon;
                    const name = (r.details as { name?: string } | null)?.name ?? "—";
                    return (
                      <TableRow
                        key={r.id}
                        data-testid={`audit-row-${r.action}`}
                        className="group transition-colors hover:bg-muted/40 focus-within:bg-muted/40"
                      >
                        <TableCell>
                          <button
                            type="button"
                            onClick={(e) => openDetails(r, e.currentTarget)}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-transform group-hover:scale-[1.02]"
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
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-60 group-hover:opacity-100"
                                aria-label="Row actions"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuLabel>Copy</DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() => copyToClipboard(r.actor_email ?? "", "Actor email")}
                                disabled={!r.actor_email}
                              >
                                <Copy className="h-4 w-4" /> Copy actor email
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => copyToClipboard(name, "View name")}
                                disabled={name === "—"}
                              >
                                <Copy className="h-4 w-4" /> Copy view name
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => copyToClipboard(r.created_at, "Timestamp")}
                              >
                                <Copy className="h-4 w-4" /> Copy timestamp
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => copyToClipboard(JSON.stringify(r, null, 2), "Raw JSON")}
                              >
                                <Copy className="h-4 w-4" /> Copy raw JSON
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Infinite-scroll sentinel */}
              <div ref={sentinelRef} className="flex items-center justify-center py-4 text-xs text-muted-foreground">
                {appending ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading more…
                  </span>
                ) : hasMore ? (
                  <span>Scroll to load more</span>
                ) : (
                  <span>End of results</span>
                )}
              </div>
            </>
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
                    <div className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Raw action JSON</div>
                    <JsonTreeViewer data={selected} defaultOpenDepth={1} />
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
