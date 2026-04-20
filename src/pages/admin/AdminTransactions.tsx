import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Search, CheckCircle, XCircle, FileText, Download, CalendarIcon, RotateCcw } from "lucide-react";
import RefundDialog from "@/components/admin/RefundDialog";
import TablePagination from "@/components/admin/TablePagination";
import TableSkeleton from "@/components/admin/TableSkeleton";
import SavedViews from "@/components/admin/SavedViews";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";

type SortField = "created_at" | "amount" | "status";
type SortDir = "asc" | "desc";

const AdminTransactions = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Hydrate initial state from URL query string so refresh/share keeps the view
  const [transactions, setTransactions] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") ?? "all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState<Date | undefined>(() => {
    const v = searchParams.get("from");
    return v ? new Date(v) : undefined;
  });
  const [dateTo, setDateTo] = useState<Date | undefined>(() => {
    const v = searchParams.get("to");
    return v ? new Date(v) : undefined;
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [refundTx, setRefundTx] = useState<any | null>(null);
  const [page, setPage] = useState(() => Number(searchParams.get("page")) || 1);
  const [pageSize, setPageSize] = useState(() => Number(searchParams.get("size")) || 25);
  const [sortField, setSortField] = useState<SortField>(() => (searchParams.get("sort") as SortField) || "created_at");
  const [sortDir, setSortDir] = useState<SortDir>(() => (searchParams.get("dir") as SortDir) || "desc");
  const isSearching = search !== debouncedSearch || (loading && !!debouncedSearch);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [focusedRow, setFocusedRow] = useState(0);

  // Sync state -> URL (omit defaults to keep URLs clean)
  useEffect(() => {
    const next = new URLSearchParams();
    if (search) next.set("q", search);
    if (statusFilter !== "all") next.set("status", statusFilter);
    if (dateFrom) next.set("from", dateFrom.toISOString().slice(0, 10));
    if (dateTo) next.set("to", dateTo.toISOString().slice(0, 10));
    if (sortField !== "created_at") next.set("sort", sortField);
    if (sortDir !== "desc") next.set("dir", sortDir);
    if (page !== 1) next.set("page", String(page));
    if (pageSize !== 25) next.set("size", String(pageSize));
    setSearchParams(next, { replace: true });
  }, [search, statusFilter, dateFrom, dateTo, sortField, sortDir, page, pageSize, setSearchParams]);

  // Keyboard shortcuts: '/' focuses search, j/k moves row focus, Enter opens row's receipt
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        target?.getAttribute("role") === "combobox";

      if (e.key === "/" && !inField) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }
      if (inField) return;
      if (e.key === "j") { e.preventDefault(); setFocusedRow((i) => Math.min(i + 1, transactions.length - 1)); }
      if (e.key === "k") { e.preventDefault(); setFocusedRow((i) => Math.max(i - 1, 0)); }
      if (e.key === "Enter") {
        const t = transactions[focusedRow];
        if (t?.status === "completed") window.open(`/receipt/${t.id}`, "_blank");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transactions, focusedRow]);

  // Reset focused row whenever the page contents change
  useEffect(() => { setFocusedRow(0); }, [transactions]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "created_at" ? "desc" : "asc");
    }
  };

  const sortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 opacity-50" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />;
  };

  // Build a filtered query (without pagination/order) — reused for fetch + totals + export
  const buildFilteredQuery = () => {
    let q = supabase.from("transactions").select("*", { count: "exact" });
    if (statusFilter !== "all") q = q.eq("status", statusFilter);
    if (debouncedSearch) q = q.or(`description.ilike.%${debouncedSearch}%,type.ilike.%${debouncedSearch}%,reference.ilike.%${debouncedSearch}%`);
    if (dateFrom) q = q.gte("created_at", dateFrom.toISOString());
    if (dateTo) {
      const end = new Date(dateTo.getTime() + 86400000);
      q = q.lt("created_at", end.toISOString());
    }
    return q;
  };

  const fetchTransactions = async () => {
    setLoading(true);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, count } = await buildFilteredQuery()
      .order(sortField, { ascending: sortDir === "asc" })
      .range(from, to);

    setTransactions(data ?? []);
    setTotalCount(count ?? 0);
    setLoading(false);
  };

  // Aggregate stats (independent of pagination) — only refetch when filters change
  const fetchStats = async () => {
    // Pending count is global (not affected by filters)
    const { count: pCount } = await supabase
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "pending_verification"]);
    setPendingCount(pCount ?? 0);

    // Total amount for current filter — fetch only amounts
    let amtQ = supabase.from("transactions").select("amount");
    if (statusFilter !== "all") amtQ = amtQ.eq("status", statusFilter);
    if (debouncedSearch) amtQ = amtQ.or(`description.ilike.%${debouncedSearch}%,type.ilike.%${debouncedSearch}%,reference.ilike.%${debouncedSearch}%`);
    if (dateFrom) amtQ = amtQ.gte("created_at", dateFrom.toISOString());
    if (dateTo) {
      const end = new Date(dateTo.getTime() + 86400000);
      amtQ = amtQ.lt("created_at", end.toISOString());
    }
    const { data: amts } = await amtQ;
    setTotalAmount((amts ?? []).reduce((s, t: any) => s + Number(t.amount), 0));
  };

  useEffect(() => { fetchTransactions(); }, [page, pageSize, debouncedSearch, statusFilter, dateFrom, dateTo, sortField, sortDir]);
  useEffect(() => { fetchStats(); }, [debouncedSearch, statusFilter, dateFrom, dateTo]);
  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [debouncedSearch, statusFilter, dateFrom, dateTo, pageSize]);

  const handleUpdateStatus = async (id: string, newStatus: "completed" | "failed") => {
    setActionLoading(id);
    const { error } = await supabase
      .from("transactions")
      .update({ status: newStatus })
      .eq("id", id);
    if (error) {
      toast.error("Failed to update transaction");
    } else {
      toast.success(`Transaction ${newStatus === "completed" ? "approved" : "rejected"}`);
      await Promise.all([fetchTransactions(), fetchStats()]);
    }
    setActionLoading(null);
  };

  const handleBulkAction = async (newStatus: "completed" | "failed") => {
    if (selected.size === 0) return;
    setBulkLoading(true);
    const ids = Array.from(selected);
    const { error } = await supabase
      .from("transactions")
      .update({ status: newStatus })
      .in("id", ids);
    if (error) {
      toast.error("Bulk update failed");
    } else {
      toast.success(`${ids.length} transaction(s) ${newStatus === "completed" ? "approved" : "rejected"}`);
      setSelected(new Set());
      await Promise.all([fetchTransactions(), fetchStats()]);
    }
    setBulkLoading(false);
  };

  // Server returns the current page already filtered
  const pageRows = transactions;
  const pendingOnPage = pageRows.filter(t => t.status === "pending_verification" || t.status === "pending");

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === pendingOnPage.length && pendingOnPage.length > 0) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pendingOnPage.map(t => t.id)));
    }
  };

  const exportCSV = async () => {
    // Export the FULL filtered set, not just current page
    const { data } = await buildFilteredQuery().order(sortField, { ascending: sortDir === "asc" });
    const all = data ?? [];
    if (all.length === 0) { toast.error("No transactions to export"); return; }
    const headers = ["Reference", "Type", "Amount", "Currency", "Status", "Description", "Date", "Transaction ID"];
    const rows = all.map((t: any) => [
      t.reference || "", t.type, Number(t.amount).toFixed(2), t.currency || "USD",
      t.status, (t.description || "").replace(/,/g, ";"),
      new Date(t.created_at).toISOString(), t.id,
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FYATU-Transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${all.length} transactions`);
  };

  const handleRefund = async (reason: string, notes: string) => {
    if (!refundTx) return;
    const { error } = await supabase
      .from("transactions")
      .update({ status: "refunded", description: `[REFUNDED: ${reason}] ${notes ? notes + " | " : ""}${refundTx.description || ""}`.trim() })
      .eq("id", refundTx.id);
    if (error) {
      toast.error("Failed to process refund");
    } else {
      // Log refund to activity_logs
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("activity_logs").insert({
          user_id: user.id,
          action: "transaction_refunded",
          target_type: "transaction",
          target_id: refundTx.id,
          details: { amount: refundTx.amount, reason, notes, reference: refundTx.reference },
        });
      }

      // Send refund notification email to the user
      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("user_id", refundTx.user_id)
        .single();

      if (profile?.email) {
        await supabase.functions.invoke("send-notification-email", {
          body: {
            type: "transaction_refunded",
            email: profile.email,
            details: { amount: refundTx.amount, reason, title: refundTx.description || refundTx.reference || "Transaction" },
          },
        });
      }

      toast.success("Refund processed successfully");
      await fetchTransactions();
    }
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      completed: "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30",
      pending: "bg-primary/15 text-primary border-primary/30",
      pending_verification: "bg-[hsl(38,92%,50%)]/15 text-[hsl(38,92%,50%)] border-[hsl(38,92%,50%)]/30",
      failed: "bg-destructive/15 text-destructive border-destructive/30",
      refunded: "bg-[hsl(280,60%,50%)]/15 text-[hsl(280,60%,50%)] border-[hsl(280,60%,50%)]/30",
    };
    return styles[status] || styles.pending;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Transaction History</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Track all financial activities.
            {pendingCount > 0 && <span className="ml-2 text-[hsl(38,92%,50%)] font-medium">{pendingCount} awaiting review</span>}
          </p>
        </div>
        <Badge className="bg-muted text-foreground border-border px-3 py-1 font-mono">
          Total: ${totalAmount.toFixed(2)}
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            ref={searchInputRef}
            placeholder="Search transactions… (press /)"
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
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 bg-muted/50 border-border">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="pending_verification">Pending Verification</SelectItem>
            <SelectItem value="refunded">Refunded</SelectItem>
            <SelectItem value="failed">Failed / Rejected</SelectItem>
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
        {(dateFrom || dateTo) && (
          <Button variant="ghost" size="sm" onClick={() => { setDateFrom(undefined); setDateTo(undefined); }}>Clear dates</Button>
        )}
        <SavedViews
          pageKey="transactions"
          basePath="/admin/transactions"
          currentQuery={searchParams.toString()}
        />
        <Button variant="outline" className="gap-2 bg-muted/50 border-border" onClick={exportCSV}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20"
        >
          <span className="text-sm font-medium text-foreground">{selected.size} selected</span>
          <Button
            size="sm"
            className="gap-1 bg-[hsl(142,71%,45%)] hover:bg-[hsl(142,71%,40%)] text-white"
            disabled={bulkLoading}
            onClick={() => handleBulkAction("completed")}
          >
            {bulkLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle className="h-3 w-3" />}
            Approve All
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="gap-1"
            disabled={bulkLoading}
            onClick={() => handleBulkAction("failed")}
          >
            {bulkLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
            Reject All
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </motion.div>
      )}

      {loading ? (
        <TableSkeleton columns={8} rows={Math.min(pageSize, 10)} />
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/30">
                <TableHead className="w-10">
                  <Checkbox
                    checked={pendingOnPage.length > 0 && pendingOnPage.every(t => selected.has(t.id))}
                    onCheckedChange={toggleSelectAll}
                    aria-label="Select all pending"
                  />
                </TableHead>
                <TableHead className="text-muted-foreground">Reference</TableHead>
                <TableHead className="text-muted-foreground">Type</TableHead>
                <TableHead className="text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => toggleSort("amount")}
                    className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    Amount {sortIcon("amount")}
                  </button>
                </TableHead>
                <TableHead className="text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => toggleSort("status")}
                    className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    Status {sortIcon("status")}
                  </button>
                </TableHead>
                <TableHead className="text-muted-foreground">Description</TableHead>
                <TableHead className="text-muted-foreground">
                  <button
                    type="button"
                    onClick={() => toggleSort("created_at")}
                    className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
                  >
                    Date {sortIcon("created_at")}
                  </button>
                </TableHead>
                <TableHead className="text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((t, idx) => {
                const isPending = t.status === "pending_verification" || t.status === "pending";
                const isFocused = idx === focusedRow;
                return (
                  <TableRow
                    key={t.id}
                    className={cn(
                      "border-border hover:bg-muted/20 transition-colors",
                      selected.has(t.id) && "bg-primary/5",
                      isFocused && "bg-primary/10 ring-1 ring-inset ring-primary/30",
                    )}
                  >
                    <TableCell>
                      {isPending ? (
                        <Checkbox
                          checked={selected.has(t.id)}
                          onCheckedChange={() => toggleSelect(t.id)}
                          aria-label={`Select ${t.reference}`}
                        />
                      ) : <span />}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{t.reference || "—"}</TableCell>
                    <TableCell><Badge className="bg-muted text-muted-foreground border-border">{t.type}</Badge></TableCell>
                    <TableCell className="font-mono font-semibold text-primary">${Number(t.amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <Badge className={statusBadge(t.status)}>{t.status === "pending_verification" ? "Awaiting Review" : t.status}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-48 truncate">{t.description || "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {isPending ? (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-[hsl(142,71%,45%)] hover:bg-[hsl(142,71%,45%)]/10"
                            disabled={actionLoading === t.id}
                            onClick={() => handleUpdateStatus(t.id, "completed")}
                          >
                            {actionLoading === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                            <span className="ml-1 hidden sm:inline">Approve</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-destructive hover:bg-destructive/10"
                            disabled={actionLoading === t.id}
                            onClick={() => handleUpdateStatus(t.id, "failed")}
                          >
                            <XCircle className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Reject</span>
                          </Button>
                        </div>
                      ) : t.status === "completed" ? (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-primary hover:bg-primary/10"
                            onClick={() => window.open(`/receipt/${t.id}`, "_blank")}
                          >
                            <FileText className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Receipt</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-[hsl(280,60%,50%)] hover:bg-[hsl(280,60%,50%)]/10"
                            onClick={() => setRefundTx(t)}
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span className="ml-1 hidden sm:inline">Refund</span>
                          </Button>
                        </div>
                      ) : t.status === "refunded" ? (
                        <Badge className="bg-[hsl(280,60%,50%)]/15 text-[hsl(280,60%,50%)] border-[hsl(280,60%,50%)]/30 text-xs">Refunded</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {pageRows.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No transactions yet</TableCell></TableRow>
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
      <RefundDialog
        open={!!refundTx}
        onOpenChange={(open) => !open && setRefundTx(null)}
        transaction={refundTx}
        onConfirm={handleRefund}
      />
    </div>
  );
};

export default AdminTransactions;
