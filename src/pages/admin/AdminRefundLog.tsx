import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, RotateCcw, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import TablePagination from "@/components/admin/TablePagination";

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

const AdminRefundLog = () => {
  const [refunds, setRefunds] = useState<RefundEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    const fetchRefunds = async () => {
      const { data } = await supabase
        .from("activity_logs")
        .select("*")
        .eq("action", "transaction_refunded")
        .order("created_at", { ascending: false });

      if (data) {
        // Fetch admin emails for each refund
        const userIds = [...new Set(data.map((r) => r.user_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, email")
          .in("user_id", userIds);

        const emailMap = new Map(profiles?.map((p) => [p.user_id, p.email]) || []);

        setRefunds(
          data.map((r) => ({
            ...r,
            details: r.details as RefundEntry["details"],
            admin_email: emailMap.get(r.user_id) || "Unknown",
          }))
        );
      }
      setLoading(false);
    };
    fetchRefunds();
  }, []);

  const filtered = refunds.filter((r) => {
    const s = search.toLowerCase();
    return (
      (r.details?.reason || "").toLowerCase().includes(s) ||
      (r.details?.reference || "").toLowerCase().includes(s) ||
      (r.admin_email || "").toLowerCase().includes(s) ||
      (r.target_id || "").toLowerCase().includes(s)
    );
  });

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => { setPage(1); }, [search, pageSize]);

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

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search refunds..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-muted/50 border-border"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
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
              {paginated.map((r) => (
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
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    No refunds processed yet
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {filtered.length > 0 && (
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={filtered.length}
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
