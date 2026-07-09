import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, XCircle, Search, Eye, Banknote } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";

type Row = any;

const statusStyles: Record<string, string> = {
  approved: "bg-[hsl(142,71%,45%)]/15 text-[hsl(142,71%,45%)] border-[hsl(142,71%,45%)]/30",
  paid: "bg-primary/20 text-primary border-primary/40",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  pending: "bg-amber-500/15 text-amber-500 border-amber-500/30",
};

const AdminWithdrawals = () => {
  const { user } = useAuth();
  const [withdrawals, setWithdrawals] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<Row | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ row: Row; next: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const fetchWithdrawals = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("withdrawal_requests")
      .select("*, profiles!withdrawal_requests_user_id_fkey(email, full_name)")
      .order("created_at", { ascending: false });
    if (error) toast({ title: "Failed to load", description: error.message, variant: "destructive" });
    setWithdrawals(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchWithdrawals(); }, []);

  const applyDecision = async () => {
    if (!confirmAction) return;
    const { row, next } = confirmAction;
    setBusy(true);
    try {
      const patch: any = { status: next, admin_note: note || row.admin_note || null };
      if (next !== "pending") patch.processed_at = new Date().toISOString();
      const { error } = await supabase.from("withdrawal_requests").update(patch).eq("id", row.id);
      if (error) throw error;

      // If rejected: refund pending_balance to the creator
      if (next === "rejected" && row.status !== "rejected") {
        const { data: earn } = await supabase.from("creator_earnings").select("pending_balance").eq("creator_id", row.user_id).maybeSingle();
        const current = Number(earn?.pending_balance ?? 0);
        await supabase.from("creator_earnings")
          .update({ pending_balance: current + Number(row.amount), updated_at: new Date().toISOString() })
          .eq("creator_id", row.user_id);
      }

      // If paid: subtract from total_earned to reflect withdrawal
      if (next === "paid" && row.status !== "paid") {
        const { data: earn } = await supabase.from("creator_earnings").select("total_earned").eq("creator_id", row.user_id).maybeSingle();
        const total = Number(earn?.total_earned ?? 0);
        await supabase.from("creator_earnings")
          .update({ total_earned: Math.max(0, total - Number(row.amount)), updated_at: new Date().toISOString() })
          .eq("creator_id", row.user_id);
      }

      // Audit log
      await supabase.from("activity_logs").insert({
        user_id: user?.id,
        action: `withdrawal_${next}`,
        target_type: "withdrawal_request",
        target_id: row.id,
        details: { amount: row.amount, target_user: row.user_id, note: note || null },
      });

      toast({ title: `Withdrawal marked ${next}` });
      setConfirmAction(null);
      setNote("");
      await fetchWithdrawals();
    } catch (e: any) {
      toast({ title: "Update failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const filtered = withdrawals.filter((w) => {
    const name = (w.profiles as any)?.full_name || (w.profiles as any)?.email || "";
    const matchesSearch = name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "all" || w.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const pendingCount = withdrawals.filter(w => w.status === "pending").length;
  const totalPending = withdrawals.filter(w => w.status === "pending").reduce((s, w) => s + Number(w.amount), 0);
  const totalPaid = withdrawals.filter(w => w.status === "paid").reduce((s, w) => s + Number(w.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Withdrawal Requests</h1>
          <p className="text-muted-foreground text-sm mt-1">Approve, pay out, or reject creator payout requests.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 px-3 py-1">{pendingCount} Pending</Badge>
          <Badge className="bg-muted text-foreground border-border px-3 py-1 font-mono">Pending ${totalPending.toFixed(2)}</Badge>
          <Badge className="bg-primary/15 text-primary border-primary/30 px-3 py-1 font-mono">Paid ${totalPaid.toFixed(2)}</Badge>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Search withdrawals" placeholder="Search by user..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 bg-muted/50 border-border" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 bg-muted/50 border-border" aria-label="Status filter">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl border border-border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-border bg-muted/30">
                <TableHead className="text-muted-foreground">User</TableHead>
                <TableHead className="text-muted-foreground">Amount</TableHead>
                <TableHead className="text-muted-foreground">Method</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
                <TableHead className="text-muted-foreground">Requested</TableHead>
                <TableHead className="text-muted-foreground text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((w) => (
                <TableRow key={w.id} className="border-border hover:bg-muted/20">
                  <TableCell className="font-medium text-foreground">
                    <div className="flex flex-col">
                      <span>{(w.profiles as any)?.full_name || "—"}</span>
                      <span className="text-xs text-muted-foreground">{(w.profiles as any)?.email}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono font-semibold text-primary">${Number(w.amount).toFixed(2)}</TableCell>
                  <TableCell className="text-sm capitalize text-muted-foreground">{w.bank_details?.method || "—"}</TableCell>
                  <TableCell>
                    <Badge className={statusStyles[w.status] || statusStyles.pending}>{w.status}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{new Date(w.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setDetail(w)} aria-label="View details">
                        <Eye className="h-4 w-4" />
                      </Button>
                      {w.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => { setNote(""); setConfirmAction({ row: w, next: "approved" }); }} className="bg-[hsl(142,71%,45%)] hover:bg-[hsl(142,71%,40%)] text-white">
                            <CheckCircle className="h-4 w-4 mr-1" /> Approve
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => { setNote(""); setConfirmAction({ row: w, next: "rejected" }); }}>
                            <XCircle className="h-4 w-4 mr-1" /> Reject
                          </Button>
                        </>
                      )}
                      {w.status === "approved" && (
                        <Button size="sm" onClick={() => { setNote(""); setConfirmAction({ row: w, next: "paid" }); }} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                          <Banknote className="h-4 w-4 mr-1" /> Mark Paid
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No withdrawal requests</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </motion.div>
      )}

      {/* Details slide-over */}
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Withdrawal details</SheetTitle>
            <SheetDescription>
              {detail && `Requested ${new Date(detail.created_at).toLocaleString()}`}
            </SheetDescription>
          </SheetHeader>
          {detail && (
            <div className="mt-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><div className="text-muted-foreground">User</div><div className="font-medium">{(detail.profiles as any)?.full_name || "—"}</div><div className="text-xs text-muted-foreground">{(detail.profiles as any)?.email}</div></div>
                <div><div className="text-muted-foreground">Amount</div><div className="font-mono text-lg text-primary">${Number(detail.amount).toFixed(2)}</div></div>
                <div><div className="text-muted-foreground">Status</div><Badge className={statusStyles[detail.status] || statusStyles.pending}>{detail.status}</Badge></div>
                <div><div className="text-muted-foreground">Processed</div><div>{detail.processed_at ? new Date(detail.processed_at).toLocaleString() : "—"}</div></div>
              </div>
              <div>
                <div className="text-muted-foreground mb-1">Payout method</div>
                <pre className="bg-muted/50 border border-border rounded-lg p-3 text-xs overflow-x-auto">{JSON.stringify(detail.bank_details ?? {}, null, 2)}</pre>
              </div>
              {detail.admin_note && (
                <div>
                  <div className="text-muted-foreground mb-1">Admin note</div>
                  <div className="rounded-lg bg-muted/50 border border-border p-3">{detail.admin_note}</div>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Confirm action dialog */}
      <AlertDialog open={!!confirmAction} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="capitalize">
              {confirmAction?.next === "paid" ? "Mark as paid" : `${confirmAction?.next} withdrawal`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.next === "rejected" && "The amount will be returned to the creator's pending balance."}
              {confirmAction?.next === "approved" && "The request will be queued for payout. Mark as paid once the transfer clears."}
              {confirmAction?.next === "paid" && "This subtracts the amount from the creator's lifetime earnings and closes the request."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label className="text-sm text-muted-foreground" htmlFor="admin-note">Admin note (optional)</label>
            <Textarea id="admin-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reference number, reason, etc." rows={3} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={applyDecision}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminWithdrawals;
