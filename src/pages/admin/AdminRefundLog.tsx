import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, RotateCcw, Search, CalendarIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import TablePagination from "@/components/admin/TablePagination";
import TableSkeleton from "@/components/admin/TableSkeleton";
import SavedViews from "@/components/admin/SavedViews";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

interface RefundEntry {
  id: string;
  created_at: string;
  user_id: string;
  target_id: string | null;
  details: {
    amount?: number;
    reason?: string;
    notes?: string;
    reference?: string;
  } | null;
  admin_email?: string;
}

const REFUND_REASONS = [
  "Customer request",
  "Duplicate payment",
  "Fraudulent transaction",
  "Service not delivered",
  "Incorrect amount",
  "Other",
];

const AdminRefundLog = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [refunds, setRefunds] = useState<RefundEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [reasonFilter, setReasonFilter] = useState(() => searchParams.get("reason") ?? "all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(() => {
    const v = searchParams.get("from"); return v ? new Date(v) : undefined;
  });
  const [dateTo, setDateTo] = useState<Date | undefined>(() => {
    const v = searchParams.get("to"); return v ? new Date(v) : undefined;
  });
  const [page, setPage] = useState(() => Number(searchParams.get("page")) || 1);
  const [pageSize, setPageSize] = useState(() => Number(searchParams.get("size")) || 25);
  const isSearching = search !== debouncedSearch || (loading && !!debouncedSearch);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync state -> URL
  useEffect(() => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (reasonFilter !== "all") next.set("reason", reasonFilter);
    if (dateFrom) next.set("from", dateFrom.toISOString().slice(0, 10));
    if (dateTo) next.set("to", dateTo.toISOString().slice(0, 10));
    if (page !== 1) next.set("page", String(page));
    if (pageSize !== 25) next.set("size", String(pageSize));
    setSearchParams(next, { replace: true });
  }, [search, reasonFilter, dateFrom, dateTo, page, pageSize, setSearchParams]);

  // '/' focuses the search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inField = t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.isContentEditable;
      if (e.key === "/" && !inField) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const fetchRefunds = async () => {
      setLoading(true);
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let q = supabase
        .from("activity_logs")
        .select("*", { count: "exact" })
        .eq("action", "transaction_refunded");

      // Server-side reason filter via JSON ->> operator
      if (reasonFilter !== "all") {
        q = q.eq("details->>reason", reasonFilter);
      }
      // Server-side text search across reason / reference / notes / target_id
      if (debouncedSearch) {
        q = q.or(
          `target_id.ilike.%${debouncedSearch}%,details->>reason.ilike.%${debouncedSearch}%,details->>reference.ilike.%${debouncedSearch}%,details->>notes.ilike.%${debouncedSearch}%`
        );
      }
      if (dateFrom) q = q.gte("created_at", dateFrom.toISOString());
      if (dateTo) {
        const end = new Date(dateTo.getTime() + 86400000);
        q = q.lt("created_at", end.toISOString());
      }

      const { data, count } = await q.order("created_at", { ascending: false }).range(from, to);

      if (data) {
        const userIds = [...new Set(data.map((r) => r.user_id))];
        const { data: profiles } = userIds.length
          ? await supabase.from("profiles").select("user_id, email").in("user_id", userIds)
          : { data: [] as { user_id: string; email: string }[] };

        const emailMap = new Map(profiles?.map((p) => [p.user_id, p.email]) || []);

        setRefunds(
          data.map((r) => ({
            ...r,
            details: r.details as RefundEntry["details"],
            admin_email: emailMap.get(r.user_id) || "Unknown",
          }))
        );
        setTotalCount(count ?? 0);
      }
      setLoading(false);
    };
    fetchRefunds();
  }, [page, pageSize, debouncedSearch, reasonFilter, dateFrom, dateTo]);

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [debouncedSearch, reasonFilter, dateFrom, dateTo, pageSize]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
          <RotateCcw className="h-6 w-6 text-[hsl(280,60%,50%)]" />
          Refund History
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Audit log of all processed refunds with reasons and admin details.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Search refunds… (press /)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 pr-24 bg-muted/50 border-border"
          />
          {isSearching && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              searching…
            </span>
          )}
        </div>
        <Badge variant="outline" className="self-center font-mono text-xs px-2.5 py-1 bg-muted/30 border-border">
          {loading ? "…" : totalCount.toLocaleString()} {totalCount === 1 ? "result" : "results"}
        </Badge>
        <Select value={reasonFilter} onValueChange={setReasonFilter}>
          <SelectTrigger className="w-52 bg-muted/50 border-border">
            <SelectValue placeholder="Reason" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All reasons</SelectItem>
            {REFUND_REASONS.map((r) => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn("w-40 justify-start text-left font-normal bg-muted/50 border-border", !dateFrom && "text-muted-foreground")}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateFrom ? format(dateFrom, "MMM d, yyyy") : "From"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} className="p-3 pointer-events-auto" />
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn("w-40 justify-start text-left font-normal bg-muted/50 border-border", !dateTo && "text-muted-foreground")}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateTo ? format(dateTo, "MMM d, yyyy") : "To"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateTo} onSelect={setDateTo} className="p-3 pointer-events-auto" />
          </PopoverContent>
        </Popover>
        {(dateFrom || dateTo || reasonFilter !== "all") && (
          <Button variant="ghost" size="sm" onClick={() => { setDateFrom(undefined); setDateTo(undefined); setReasonFilter("all"); }}>
            Clear filters
          </Button>
        )}
        <SavedViews
          pageKey="refunds"
          basePath="/admin/refunds"
          currentQuery={searchParams.toString()}
        />
      </div>

      {loading ? (
        <TableSkeleton columns={7} rows={Math.min(pageSize, 10)} />
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/30">
                <TableHead className="text-muted-foreground">Date</TableHead>
                <TableHead className="text-muted-foreground">Transaction ID</TableHead>
                <TableHead className="text-muted-foreground">Reference</TableHead>
                <TableHead className="text-muted-foreground">Amount</TableHead>
                <TableHead className="text-muted-foreground">Reason</TableHead>
                <TableHead className="text-muted-foreground">Notes</TableHead>
                <TableHead className="text-muted-foreground">Processed By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {refunds.map((r) => (
                <TableRow key={r.id} className="border-border hover:bg-muted/20">
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()} {new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground">{r.target_id?.slice(0, 8) || "—"}...</TableCell>
                  <TableCell className="text-sm text-foreground">{r.details?.reference || "—"}</TableCell>
                  <TableCell className="font-mono font-semibold text-destructive">
                    -${Number(r.details?.amount || 0).toFixed(2)}
                  </TableCell>
                  <TableCell>
                    <Badge className="bg-[hsl(280,60%,50%)]/15 text-[hsl(280,60%,50%)] border-[hsl(280,60%,50%)]/30">
                      {r.details?.reason || "Unknown"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-48 truncate">
                    {r.details?.notes || "—"}
                  </TableCell>
                  <TableCell className="text-sm text-foreground">{r.admin_email}</TableCell>
                </TableRow>
              ))}
              {refunds.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    No refunds match your filters
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {totalCount > 0 && (
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={totalCount}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </motion.div>
      )}
    </div>
  );
};

export default AdminRefundLog;
