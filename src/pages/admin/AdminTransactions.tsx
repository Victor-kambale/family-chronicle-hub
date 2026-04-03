import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Search, CheckCircle, XCircle, FileText, Download, CalendarIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const AdminTransactions = () => {
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();

  const fetchTransactions = async () => {
    const { data } = await supabase
      .from("transactions")
      .select("*")
      .order("created_at", { ascending: false });
    setTransactions(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchTransactions(); }, []);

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
      await fetchTransactions();
    }
    setActionLoading(null);
  };

  const filtered = transactions.filter((t) => {
    const matchesSearch = (t.description || "").toLowerCase().includes(search.toLowerCase()) || t.type.toLowerCase().includes(search.toLowerCase()) || t.reference?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    const txDate = new Date(t.created_at);
    const matchesFrom = !dateFrom || txDate >= dateFrom;
    const matchesTo = !dateTo || txDate <= new Date(dateTo.getTime() + 86400000);
    return matchesSearch && matchesStatus && matchesFrom && matchesTo;
  });

  const exportCSV = () => {
    if (filtered.length === 0) { toast.error("No transactions to export"); return; }
    const headers = ["Reference", "Type", "Amount", "Currency", "Status", "Description", "Date", "Transaction ID"];
    const rows = filtered.map(t => [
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
    toast.success("CSV exported successfully");
  };

  const totalAmount = filtered.reduce((s, t) => s + Number(t.amount), 0);
  const pendingCount = transactions.filter(t => t.status === "pending_verification" || t.status === "pending").length;

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      completed: "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30",
      pending: "bg-primary/15 text-primary border-primary/30",
      pending_verification: "bg-[hsl(38,92%,50%)]/15 text-[hsl(38,92%,50%)] border-[hsl(38,92%,50%)]/30",
      failed: "bg-destructive/15 text-destructive border-destructive/30",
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
          <Input placeholder="Search transactions..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-muted/50 border-border" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 bg-muted/50 border-border">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="pending_verification">Pending Verification</SelectItem>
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
        <Button variant="outline" className="gap-2 bg-muted/50 border-border" onClick={exportCSV}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/30">
                <TableHead className="text-muted-foreground">Reference</TableHead>
                <TableHead className="text-muted-foreground">Type</TableHead>
                <TableHead className="text-muted-foreground">Amount</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
                <TableHead className="text-muted-foreground">Description</TableHead>
                <TableHead className="text-muted-foreground">Date</TableHead>
                <TableHead className="text-muted-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id} className="border-border hover:bg-muted/20">
                  <TableCell className="font-medium text-foreground">{t.reference || "—"}</TableCell>
                  <TableCell><Badge className="bg-muted text-muted-foreground border-border">{t.type}</Badge></TableCell>
                  <TableCell className="font-mono font-semibold text-primary">${Number(t.amount).toFixed(2)}</TableCell>
                  <TableCell>
                    <Badge className={statusBadge(t.status)}>{t.status === "pending_verification" ? "Awaiting Review" : t.status}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-48 truncate">{t.description || "—"}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    {(t.status === "pending_verification" || t.status === "pending") ? (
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
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2 text-primary hover:bg-primary/10"
                        onClick={() => window.open(`/receipt/${t.id}`, "_blank")}
                      >
                        <FileText className="h-4 w-4" />
                        <span className="ml-1 hidden sm:inline">Receipt</span>
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No transactions yet</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </motion.div>
      )}
    </div>
  );
};

export default AdminTransactions;
